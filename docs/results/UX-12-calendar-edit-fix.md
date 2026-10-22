# Codex Result Report — UX-12 Calendar edit fix

## Outcome
- 상태: Partial — demonstrated repeat-edit defect fixed and affected checks pass; final release checks/deployment recorded below. No arbitrary personal-calendar write.
- A single-save synthetic test did not cover another change in the same still-open editor. The old editor kept the original ETag and operation ID after a successful PATCH. The second distinct Save therefore hit idempotency_conflict before any new Google PATCH. Reproduced on the prior source, then verified fixed against built Worker + isolated D1 + synthetic Google.
- The user's exact current symptom has been requested once and is not assumed. Actual production connection metadata is connected, required Calendar events/CalendarList/email scopes present, failure null. Prior successful operations exist; these are not new verification writes by this task. The preserved old Calendar page had a stale missing-permission message; it does not establish the current live permission state. The preserved verification session is now authenticated: Settings Connections visibly reports Connected · can add and edit events. No user session was logged out and no new OAuth grant is requested on that evidence.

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
- [ ] Final mandatory checks and approved same Worker source/version/traffic evidence.
- [ ] Authenticated production UI/manual user event write verified — not claimed without the owner's session/approved test target.

## 가정
- Existing manual-update restrictions (organizer-self, no other guests, nonrecurring, writable target, no notifications) remain the approved scope.

## 잔여 위험
- Exact reported symptom not yet confirmed by user; a permissionless/recurring/guest event remains intentionally blocked with its reason.
- Real phone/PWA and actual personal-event writes unverified. Existing prior UX12 visual evidence reused for unaffected layout.

## 외부 영향과 승인
- Same private Worker release is approved. No main merge, migration/new resources/cost/public change, new permissions or secret changes. Read-only SQL queried only scopes/state/failure/aggregate operation/cache flags; returned rows_written0/changed_dbfalse. No token/body/title selected, no write SQL or backup/migration.
- New synthetic fixture creates/updates only an isolated mock calendar. User Google Calendar untouched.

## 후속 작업
Complete release checks and existing Actions deployment, record exact source/Worker/traffic. No repeat consent is needed merely because the old tab still displays its previous permission snapshot. Authenticated Settings capability is verified; final corrected-release Calendar form verification follows deployment.

## Deployment
Pending; previous live source1de3f54 / Workerf6b57714-2891-4d1a-b09d-c92d8ef2bdf0100%, successful Actions39718648558. No active run at investigation start.

Final data-boundary review caught an untouched-title whitespace normalization risk in the new comparison. A cancellation request was sent to the own Actions39724471403 while its earlier observation still showed tests. The request raced with upload: the run concluded cancelled, but its deployment step had completed successfully. It must not be reported as cancelled before deployment or as a fully successful pipeline. A targeted notes-only original-title preservation assertion was added, and the corrected source is verified/deployed below.

Corrected-source local checks: types/build pass (six private shells), affected backend10/10, targeted lint0 errors/warnings and Calendar browser pass including notes-only untouched-title whitespace preservation. Final exact-source full checks are required in the next Actions release.
