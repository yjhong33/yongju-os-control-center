import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {externalURL,reminderTime,exportName,ACCOUNT_URL,sameAppOrigin} from '../native/policy.mjs';
test('native navigation permits only the consumer app and legal documents',()=>{
 assert.equal(externalURL(ACCOUNT_URL),ACCOUNT_URL);
 assert.equal(externalURL(ACCOUNT_URL+'privacy'),ACCOUNT_URL+'privacy');
 for(const value of ['javascript:alert(1)','https://evil.test/','https://curlio.yongju5138.workers.dev.evil.test/','https://user:password@curlio.yongju5138.workers.dev/','https://yongju-os-private-trial.yongju5138.workers.dev/',ACCOUNT_URL+'?token=secret',ACCOUNT_URL+'auth/login',ACCOUNT_URL+'#token'])assert.equal(externalURL(value),null,value);
});
test('reminders validate local clock time and filenames cannot escape export cache',()=>{
 assert.deepEqual(reminderTime('23:59'),{hour:23,minute:59});assert.deepEqual(reminderTime('00:00'),{hour:0,minute:0});
 for(const value of ['24:00','12:60','-1:00','9:00','12:00Z',null])assert.throws(()=>reminderTime(value));
 assert.equal(exportName('culio-2026-12-16.json'),'culio-2026-12-16.json');
 for(const value of ['../records.json','/private/key','culio-2026-12-16.json.exe','culio-2026-12-16.json/../../x'])assert.throws(()=>exportName(value));
});
test('native project is bundled and carries no arbitrary navigation permission',async()=>{
 const config=await readFile('native/capacitor.config.ts','utf8');
 assert.match(config,/webDir: 'www'/);assert.doesNotMatch(config,/server\s*:|allowNavigation\s*:|cleartext\s*:\s*true/);
 const build=(await readFile('scripts/native/build.mjs','utf8'))+(await readFile('scripts/native/package.mjs','utf8'));assert.match(build,/APP_EDITION:'friends'/);assert.match(build,/data-free public guest shell/);assert.match(build,/connect-src 'self'/);
});

test('opaque iOS scheme origins never grant navigation to another app host',()=>{
 assert.equal(sameAppOrigin("/guest?tab=home","capacitor://localhost/guest"),true);
 assert.equal(sameAppOrigin("capacitor://evil/guest","capacitor://localhost/guest"),false);
 assert.equal(sameAppOrigin("other://localhost/guest","capacitor://localhost/guest"),false);
 assert.equal(sameAppOrigin("capacitor://user:pass@localhost/guest","capacitor://localhost/guest"),false);
});
