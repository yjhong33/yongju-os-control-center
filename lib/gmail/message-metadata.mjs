import {header} from './content.mjs';
// Exact addresses only. No plus/dot/alias inference without evidence from Gmail.
export const addresses=value=>[...new Set((String(value).match(/[A-Z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)??[]).map(x=>x.toLowerCase()))];
export function messageMetadata(message,account){
 const from=header(message,'from').slice(0,2000),to=header(message,'to').slice(0,4000),cc=header(message,'cc').slice(0,4000),self=String(account??'').toLowerCase();
 const outbound=message.labelIds?.includes('SENT')||self&&addresses(from).includes(self);
 const inbound=self&&[...addresses(to),...addresses(cc),...addresses(header(message,'delivered-to'))].includes(self);
 const direction=outbound?'sent':inbound?'received':from?'other':'unknown';
 const person=value=>{const email=addresses(value)[0];return email?{email,name:value.includes('<')?value.slice(0,value.indexOf('<')).replace(/^\"|\"$/g,'').trim().slice(0,200)||null:null}:null;};
 return {from:person(from),to:addresses(to).map(email=>({email,name:null})),cc:addresses(cc).map(email=>({email,name:null})),fromHeader:from,toHeader:to,ccHeader:cc,direction,counterparty:(outbound?to:from).slice(0,2000),snippet:String(message.snippet??'').slice(0,240),metadataState:'available'};
}
export function gmailOriginalUrl(id,account){const u=new URL('https://mail.google.com/mail/');if(account)u.searchParams.set('authuser',account);u.hash='all/'+encodeURIComponent(id);return u.href;}
export function metadataStatement(db,owner,id,message,account,stamp){return db.prepare('INSERT INTO gmail_message_metadata(user_id,message_id,metadata_json,checked_at) VALUES(?,?,?,?) ON CONFLICT(user_id,message_id) DO UPDATE SET metadata_json=excluded.metadata_json,checked_at=excluded.checked_at').bind(owner,id,JSON.stringify(messageMetadata(message,account)),stamp);}
export function withMetadata(row,account){let meta={from:null,to:null,cc:null,direction:'unknown',counterparty:null,snippet:null,metadataState:'missing'};try{if(row.metadataJson)meta=JSON.parse(row.metadataJson);}catch{/* Keep older records unclassified. */}const record={...row};delete record.metadataJson;return {...record,...meta,originalUrl:gmailOriginalUrl(row.threadId||row.messageId,account)};}
