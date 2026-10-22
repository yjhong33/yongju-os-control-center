# Codex Result Report — UX-12 Calendar edit fix

## Outcome
- 상태: Completed — demonstrated repeat-edit defect fixed, corrected source integrated, verified and deployed to the same private Worker. Real personal-event mutation remains intentionally untested. No arbitrary personal-calendar write.
- A single-save synthetic test did not cover another change in the same still-open editor. The old editor kept the original ETag and operation ID after a successful PATCH. The second distinct Save therefore hit idempotency_conflict before any new Google PATCH. Reproduced on the prior source, then verified fixed against built Worker + isolated D1 + synthetic Google.
- The user's exact current symptom has been requested once and is not assumed. Actual production connection metadata is connected, required Calendar events/CalendarList/email scopes present, failure null. Prior successful operations exist; these are not new verification writes by this task. The preserved verification session is now authenticated: Settings Connections visibly reports Connected · can add and edit events. No user session was logged out and no new OAuth grant is requested on that evidence.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| `app/components/v2/calendar/event-editor.tsx` | preserve untouched title whitespace and seconds/timezone on notes/title-only edits; advance baseline from server-verified event/ETag and allocate next distinct edit operation ID only after confirmed success; unknown retains ID and remains verify-only |
| `lib/calendar/api.mjs` | repeat verify of an already completed operation returns the retained result event with dispatched0; owner/generation guards unchanged |
| Calendar live/view | show existing consent/reconnect action for genuinely permission-blocked eligible edits; no grant invented and unsafe event restrictions unchanged |
| browser/unit tests, TASK/contract/evidence | before/after repeated-edit proof, verify→next-edit, no-change dispatch0, permission CTA and390/1440 layout |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| prior-source repeated Edit | Reproduced | first PATCH succeeded; second distinct Save reused request ID and failed without a second PATCH |
| `calendar-edit.browser` | Pass | two successive edits, fresh ETags/op IDs; no-change save0 dispatch; simulated unknown after successful PATCH verifies stored result without redispatch, then another edit succeeds; title-only UTC→KST boundary keeps exact original timestamps/seconds; missing-grant CTA;390/1440 no overflow |
| affected unit | Pass |35 tests initially, plus amended repeated-verify result/target/ETag assertions10/10 |
| final docs/types/lint/unit/build | Pass | integrated a4a4191 source:13 docs, typecheck, lint0 errors/29 warnings,470/470 unit tests (concurrency4), six private shells |
| UX12 integration + UX13 navigation browsers | Pass | manual create/update, old records/canonical learning, source race/unknown/pinch; integrated mobile viewport/title checks360/390/430, no stored-title mutation |

## Integration

During pre-deploy checks, origin/codex/mobile-deploy advanced from1de3f54 to deafff7 (UX13 visible navigation/title). Its in-progress Actions39723708429 was observed, not duplicated. It completed successfully. Calendar core35cb086 was merged with that exact committed source in a4a4191; no competing worktree was modified. Final470-unit and Calendar/UX12/UX13 browser checks are on the combined source, not only the pre-merge468 proof.

## 완료조건 판정
- [x] Reproducible defect investigated and fixed without weakening owner/role/ETag/grant guards.
- [x] Actual connection metadata inspected without reading credentials/tokens/private event titles or changing production DB rows.
- [x] Final mandatory checks and approved same Worker source/version/traffic evidence.
- [x] Authenticated production Edit form and Save capability verified after reload.
- [ ] Real personal-event write and physical mobile/PWA behaviour — not performed or claimed.

## 가정
- Existing manual-update restrictions (organizer-self, no other guests, nonrecurring, writable target, no notifications) remain the approved scope.

## 잔여 위험
- Exact reported symptom not yet confirmed by user; a permissionless/recurring/guest event remains intentionally blocked with its reason.
- Real phone/PWA and actual personal-event writes unverified. Existing prior UX12 visual evidence reused for unaffected layout.

## 외부 영향과 승인
- Same private Worker release is approved. No main merge, migration/new resources/cost/public change, new permissions or secret changes. Read-only SQL queried only scopes/state/failure/aggregate operation/cache flags; returned rows_written0/changed_dbfalse. No token/body/title selected, no write SQL or backup/migration.
- New synthetic fixture creates/updates only an isolated mock calendar. User Google Calendar untouched.

## 후속 작업
No mandatory login/consent/deployment action remains. Authenticated Settings capability is verified; final corrected-release Calendar form verification follows deployment.

## Deployment
Historical baseline source1de3f54 / Workerf6b57714-2891-4d1a-b09d-c92d8ef2bdf0100%, successful Actions39718648558. No active run at investigation start.

Final data-boundary review caught an untouched-title whitespace normalization risk in the new comparison. A cancellation request was sent to the own Actions39724471403 while its earlier observation still showed tests. The request raced with upload: the run concluded cancelled, but its deployment step had completed successfully. It must not be reported as cancelled before deployment or as a fully successful pipeline. A targeted notes-only original-title preservation assertion was added, and the corrected source is verified/deployed below.

Corrected-source local checks: types/build pass (six private shells), affected backend10/10, targeted lint0 errors/warnings and Calendar browser pass including notes-only untouched-title whitespace preservation. Final exact-source full checks are required in the next Actions release.

Corrected release7dfa43c9ade652bc959f93fa0c8f133105dceaf2: Actions39725596657 success,470/470 tests, docs/types/build/migration-history gate/private gates all passed; uploaded Workera66cf298-0b7b-4a77-8537-6068dadf816a. While this was running, the separate committed UX14 mobile source8718209 merged this exact fix in d220b328da3a8812e39795b2885b93596fdd67ca and queued Actions39725846636. Its TASK/report were inspected; local branch fast-forwarded without changing other worktrees. Local combined build and Calendar browser passed again, preserving the new title assertion. No new dispatch was requested for the existing queued integration run.

Final source d220b328da3a8812e39795b2885b93596fdd67ca: Actions39725846636 success,471/471 unit tests, docs/types/build/migration-history/private gates passed. Worker3c418f77-3181-4262-8aba-9a082b462f61 at100% verified by deployment CLI, matching Actions upload. Main e6a7ef0 remains historical and distinct; no main merge claimed. Fresh anonymous check HTML303→/auth/login, API401. Final authenticated Calendar reload and existing synthetic event Edit opens with Save enabled after permission resolution; no form values changed or submitted. Exact proof docs/evidence/calendar-edit/deployment-proof.json. Final proof-only docs stay on feature branch and do not trigger another deployment.
