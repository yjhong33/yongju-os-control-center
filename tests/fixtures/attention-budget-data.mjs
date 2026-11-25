export const instant = Date.parse('2026-11-25T03:00:00Z');
export async function seedMailbox(db, count = 20000) {
  await db.prepare("INSERT INTO gmail_connection(user_id,state,token_enc,scopes,generation) VALUES('u','connected','synthetic','https://www.googleapis.com/auth/gmail.readonly',1)").run();
  const insert = db.prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at,acknowledged_at,hidden_at,pinned_at,snoozed_until) VALUES('u',?,?, 'Synthetic','synthetic@example.test','Synthetic fixture','Synthetic fixture',?,?,?,50,80,'fixture',?,1,?,?,?,?)`);
  const cats=['action_required','important_information','research_insights','daily_briefing','general','promotions','low_priority'];
  for(let start=0;start<count;start+=100) {
    const batch=[];
    for(let i=start;i<Math.min(start+100,count);i++) {
      const labels=[...(i%11===0?[]:['INBOX']),...(i%7===0?['Label_1','Label_2']:['Label_2']),...(i%23===0?['TRASH']:[]),...(i%29===0?['SPAM']:[]),...(i%19===0?['CATEGORY_PROMOTIONS']:[])];
      batch.push(insert.bind(`message${String(i).padStart(8,'0')}`,`thread${String(Math.floor(i/2)).padStart(8,'0')}`, instant-i*3600000,JSON.stringify(labels),cats[i%7],i%7===6?0:1,i%5===0?instant:null,i%31===0?instant:null,i%997===0?instant:null,i%37===0?instant+10000:null));
    }
    await db.batch(batch);
  }
}
