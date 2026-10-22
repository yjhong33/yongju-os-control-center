import {inflateRawSync} from 'node:zlib';
import {header,diaryLessonCandidates,safeMessageText} from './content.mjs';
import {parseLessonTitle} from '../lam/lesson-parse.mjs';

const LIMIT=524288;
const entities=s=>s.replace(/&(?:lt|gt|amp|quot|apos);/g,m=>({'&lt;':'<','&gt;':'>','&amp;':'&','&quot;':'"','&apos;':"'"}[m]));
/** Read bounded slide XML directly. No archive paths are written to disk. */
export function pptxLessonSlides(input){
 const bytes=Buffer.from(input);if(bytes.length>LIMIT||bytes.length<22)throw new Error('unsupported_attachment');
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes.readUInt32LE(i)===0x06054b50){end=i;break;}
 if(end<0||bytes.readUInt16LE(end+4)!==0||bytes.readUInt16LE(end+6)!==0)throw new Error('unsupported_attachment');
 const count=bytes.readUInt16LE(end+10),size=bytes.readUInt32LE(end+12),offset=bytes.readUInt32LE(end+16);
 if(count>500||offset+size>end)throw new Error('unsupported_attachment');
 let cursor=offset,total=0;const slides=[];
 for(let i=0;i<count;i++){
  if(cursor+46>offset+size||bytes.readUInt32LE(cursor)!==0x02014b50)throw new Error('unsupported_attachment');
  const flags=bytes.readUInt16LE(cursor+8),method=bytes.readUInt16LE(cursor+10),compressed=bytes.readUInt32LE(cursor+20),uncompressed=bytes.readUInt32LE(cursor+24),nameLength=bytes.readUInt16LE(cursor+28),extra=bytes.readUInt16LE(cursor+30),comment=bytes.readUInt16LE(cursor+32),local=bytes.readUInt32LE(cursor+42);
  const next=cursor+46+nameLength+extra+comment;if(next>offset+size)throw new Error('unsupported_attachment');
  const name=bytes.subarray(cursor+46,cursor+46+nameLength).toString('utf8');cursor=next;
  const match=/^ppt\/slides\/slide(\d{1,3})\.xml$/.exec(name);if(!match)continue;
  if(flags&1||![0,8].includes(method)||uncompressed>262144||(total+=uncompressed)>2097152||local+30>offset||bytes.readUInt32LE(local)!==0x04034b50)throw new Error('unsupported_attachment');
  const start=local+30+bytes.readUInt16LE(local+26)+bytes.readUInt16LE(local+28);if(start+compressed>offset)throw new Error('unsupported_attachment');
  const xml=(method===8?inflateRawSync(bytes.subarray(start,start+compressed),{maxOutputLength:262144}):bytes.subarray(start,start+compressed)).toString('utf8');if(Buffer.byteLength(xml)!==uncompressed||/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('unsupported_attachment');
  const paragraphs=[...xml.matchAll(/<a:p(?:\s[^>]*)?>([\s\S]*?)<\/a:p>/g)].map(p=>[...p[1].matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map(t=>entities(t[1])).join('')).filter(Boolean);
  const heading=paragraphs[0]??'',day=/^(?:오늘의\s+)?Lam\s+(?:(?:FPE\s+)?스터디\s*[—–:|-]?\s*)?Day\s*(\d{1,3})\b/i.exec(heading);
  if(day&&paragraphs.length>1&&!/복습|회고|review/i.test(heading))slides.push({slide:Number(match[1]),dayNumber:Number(day[1]),heading,body:paragraphs.slice(1).join('\n'),topic:paragraphs[1]});
 }
 return slides.sort((a,b)=>a.slide-b.slide);
}
function attachments(payload,out=[]){if(payload?.filename&&payload?.body?.attachmentId&&(/\.pptx$/i.test(payload.filename)||payload.mimeType==='application/vnd.openxmlformats-officedocument.presentationml.presentation'))out.push(payload);for(const part of payload?.parts??[])attachments(part,out);return out;}
export async function diaryAttachmentCandidates({message,transport,token}){
 if(!/\[용주\s+아침\s+다이어리\]/.test(header(message,'subject')))return [];
 const date=/\d{4}-\d{2}-\d{2}/.exec(header(message,'subject'))?.[0]??null,receivedAt=Number(message.internalDate);if(!Number.isSafeInteger(receivedAt)||receivedAt<1)return [];
 const inline=diaryLessonCandidates(message),expectedDays=new Set(inline.map(x=>x.dayNumber));
 const summaryDay=Number(/Lam[^\n]{0,80}?Day\s*(\d{1,3})/i.exec(safeMessageText(message.payload))?.[1]);if(summaryDay)expectedDays.add(summaryDay);
 const result=[];
 for(const part of attachments(message.payload).slice(0,2)){
  const expected=Number(part.body.size);if(!Number.isSafeInteger(expected)||expected<1||expected>LIMIT)continue;
  const attachment=await transport.attachment(token,message.id,part.body.attachmentId);if(!attachment||typeof attachment.data!=='string'||Number(attachment.size)!==expected||attachment.data.length>Math.ceil(LIMIT*4/3)+4)throw new Error('gmail_attachment_too_large');
  const bytes=Buffer.from(attachment.data,'base64url');if(bytes.length!==expected)throw new Error('gmail_attachment_too_large');
  for(const slide of pptxLessonSlides(bytes)){
   if(inline.some(item=>item.dayNumber===slide.dayNumber&&item.completeness==='inline_section'))continue;
   const slideDate=/\d{4}-\d{2}-\d{2}/.exec(slide.heading)?.[0]??null;
   const lessonDate=parseLessonTitle(`${slideDate??(expectedDays.has(slide.dayNumber)?date:null)??''} | Day ${slide.dayNumber}`).lessonDate;
   result.push({messageId:message.id,threadId:message.threadId,receivedAt,receivedOn:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(receivedAt)),lessonDate,dayNumber:slide.dayNumber,topic:slide.topic,body:slide.body,sectionKey:`attachment-${part.body.attachmentId}-slide-${slide.slide}`,sourceHeading:slide.heading,sourceAttachmentId:part.body.attachmentId,sourceSlide:slide.slide,completeness:'attachment_excerpt',title:`${lessonDate??'날짜 확인 필요'} | Day ${slide.dayNumber} | ${slide.topic}`.slice(0,200),sourceRef:`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(message.id)}`});
  }
 }
 return [...inline.filter(item=>item.completeness!=='partial_reference'||!result.some(other=>other.dayNumber===item.dayNumber)),...result];
}
