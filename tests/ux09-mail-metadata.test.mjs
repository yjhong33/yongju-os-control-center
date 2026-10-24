import test from 'node:test';
import assert from 'node:assert/strict';
import {messageMetadata,withMetadata,gmailOriginalUrl} from '../lib/gmail/message-metadata.mjs';
import {htmlToSafeText} from '../lib/gmail/content.mjs';
const mail=(from,to,labels=[])=>({labelIds:labels,payload:{headers:[{name:'From',value:from},{name:'To',value:to}]},snippet:'safe summary'});
test('mail directions require exact account headers or actual SENT evidence; aliases and titles are not inferred',()=>{
 assert.equal(messageMetadata(mail('Client <client@example.com>','Owner <owner@gmail.com>'),'owner@gmail.com').direction,'received');
 assert.equal(messageMetadata(mail('Owner <owner@gmail.com>','Client <client@example.com>',['SENT']),'owner@gmail.com').direction,'sent');
 assert.equal(messageMetadata(mail('Alias <alias@example.com>','client@example.com',['SENT']),'owner@gmail.com').direction,'sent');
 assert.equal(messageMetadata(mail('owner+alias@gmail.com','client@example.com'),'owner@gmail.com').direction,'other');
 assert.equal(messageMetadata({},'owner@gmail.com').direction,'unknown');assert.equal(messageMetadata(mail('owner@gmail.com','client@example.com'),'owner@gmail.com').direction,'other','From alone does not prove the mailbox sent the message');
 assert.equal(withMetadata({messageId:'message1',threadId:'thread1'},'owner@gmail.com').metadataState,'missing');
 const u=new URL(gmailOriginalUrl('thread1','owner@gmail.com'));assert.equal(u.searchParams.get('authuser'),'owner@gmail.com');assert.equal(u.hash,'#all/thread1');
});
test('HTML remains inert text, preserves table/quiz boundaries and never loads remote tracking images',()=>{
 const text=htmlToSafeText('<script>alert(1)</script><p onclick="evil()">Question</p><table><tr><td>A</td><td>B</td></tr></table><p>Answer</p><img src="https://tracker.invalid">');
 assert.doesNotMatch(text,/alert|onclick|tracker|<script/);assert.match(text,/Question\n/);assert.match(text,/A.*B\n/);assert.match(text,/Answer/);
});

test('account-aware Gmail links keep stored message identity across mail, lesson and library views',async()=>{
 const {gmailAccountLink}=await import('../lib/gmail/links.mjs');const {libraryDedupeKey}=await import('../lib/library/library-store.mjs');
 const raw='https://mail.google.com/mail/u/0/#all/message000001',shown=gmailAccountLink(raw,'owner@gmail.com');assert.match(shown,/authuser=owner%40gmail.com/);assert.match(shown,/#all\/message000001$/);assert.equal(raw,'https://mail.google.com/mail/u/0/#all/message000001');
 assert.equal(libraryDedupeKey({sourceRef:raw}),libraryDedupeKey({sourceRef:shown}));assert.notEqual(libraryDedupeKey({sourceRef:shown}),libraryDedupeKey({sourceRef:shown.replace('message000001','message000002')}));
 assert.equal(gmailAccountLink('https://evil.invalid/mail/u/0/#all/message000001','owner@gmail.com'),'https://evil.invalid/mail/u/0/#all/message000001');
});
