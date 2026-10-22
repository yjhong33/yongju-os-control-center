import { parseLessonTitle } from "../lam/lesson-parse.mjs";
import { provenanceStatement } from "../records/provenance.mjs";
import { lamLessonCandidate } from "./content.mjs";

export function createGmailImportStore(db) {
  return {
    async importMessage({ userId, message, now = Date.now() }) {
      const item=lamLessonCandidate(message);
      if(!item || !/^[A-Za-z0-9_-]{8,200}$/.test(item.messageId) || !/^[A-Za-z0-9_-]{8,200}$/.test(item.threadId)) return { skipped:true };
      const existing=await db.prepare("SELECT library_id AS libraryId FROM gmail_imports WHERE user_id=? AND message_id=?").bind(userId,item.messageId).first();
      if(existing) return { duplicate:true, libraryId:existing.libraryId };
      const prior=await db.prepare("SELECT g.message_id AS messageId,i.body FROM gmail_imports g JOIN library_items i ON i.user_id=g.user_id AND i.id=g.library_id WHERE g.user_id=? AND g.thread_id=? AND g.day_number=? ORDER BY g.received_at DESC LIMIT 1").bind(userId,item.threadId,item.dayNumber).first();
      const lesson=parseLessonTitle(item.title);
      const id=crypto.randomUUID();
      const moduleLink=await db.prepare("SELECT project_id AS projectId FROM project_module_links WHERE user_id=? AND module_id='lam'").bind(userId).first();
      const dedupeKey=`gmail:${item.messageId}`;
      const createdAt=new Date(now).toISOString();
      const insert=db.prepare(`INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,topic,summary,body,goal_id,project_id,read_at,archived_at,created_at,updated_at)
        VALUES(?,?, 'learning_sheet', ?, 'gmail', ?, ?, ?, ?, NULL, ?, NULL, ?, NULL, NULL, ?, ?)`)
        .bind(id,userId,item.title,item.sourceRef,dedupeKey,item.receivedOn,lesson.topic,item.body,moduleLink?.projectId??null,createdAt,createdAt);
      const importRow=db.prepare(`INSERT INTO gmail_imports(user_id,message_id,thread_id,library_id,received_at,lesson_date,day_number,relation_kind,related_message_id)
        VALUES(?,?,?,?,?,?,?,?,?)`).bind(userId,item.messageId,item.threadId,id,item.receivedAt,item.lessonDate,item.dayNumber,item.relationKind,prior?.messageId??null);
      try {
        await db.batch([insert,provenanceStatement(db,{userId,recordType:"library",recordId:id,createdAt,evidence:"gmail_readonly_user_authorized_import"}),importRow]);
      } catch(error) {
        const winner=await db.prepare("SELECT library_id AS libraryId FROM gmail_imports WHERE user_id=? AND message_id=?").bind(userId,item.messageId).first();
        if(winner) return { duplicate:true, libraryId:winner.libraryId };
        if(/UNIQUE/i.test(String(error?.message))) {
          const duplicate=await db.prepare("SELECT id AS libraryId FROM library_items WHERE user_id=? AND dedupe_key=?").bind(userId,dedupeKey).first();
          if(duplicate) return { duplicate:true, libraryId:duplicate.libraryId };
        }
        throw error;
      }
      return { imported:true, libraryId:id, messageId:item.messageId, receivedOn:item.receivedOn, lessonDate:item.lessonDate, dayNumber:item.dayNumber };
    },
    async list(userId) {
      const result=await db.prepare(`SELECT g.message_id AS messageId,g.thread_id AS threadId,g.received_at AS receivedAt,g.lesson_date AS lessonDate,g.day_number AS dayNumber,g.relation_kind AS relationKind,g.related_message_id AS relatedMessageId,
        i.id AS libraryId,i.title,i.topic,i.received_on AS receivedOn,i.project_id AS projectId,
        EXISTS(SELECT 1 FROM gmail_imports old JOIN library_items original ON original.user_id=old.user_id AND original.id=old.library_id WHERE old.user_id=g.user_id AND old.message_id=g.related_message_id AND old.day_number=g.day_number AND original.body=i.body) AS sameBody
        FROM gmail_imports g JOIN library_items i ON i.user_id=g.user_id AND i.id=g.library_id WHERE g.user_id=? ORDER BY coalesce(g.lesson_date,i.received_on) DESC,g.received_at DESC LIMIT 300`).bind(userId).all();
      return (result.results??[]).map(item=>({...item,deliveryKind:/^\s*(?:fw|fwd|전달)\s*:/i.test(item.title)?"forward":item.relationKind==="update"?"revision":item.relationKind==="supplement"?"supplement":item.sameBody?"resend":"original",lessonId:item.libraryId,lessonHref:item.projectId?`/projects?id=${encodeURIComponent(item.projectId)}&pt=learning&lesson=${encodeURIComponent(item.libraryId)}`:`/library/${encodeURIComponent(item.libraryId)}`}));
    },
  };
}
