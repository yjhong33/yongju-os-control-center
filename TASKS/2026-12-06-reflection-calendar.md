# Reflection calendar
Status: Completed

User explicitly requests calendar in today's reflection and deployment. Reuse the app's native date chip beside composer title. Date selection reads the corresponding full-history entry independent of list filter, retains per-day drafts while switching, allows existing server-authorized today/yesterday edits only, and shows older dates read-only. Restrict date to project period and today, never create writes on calendar navigation, keep date-scoped idempotent retries, cache/log acknowledgement guards, and local updates without graph refresh. Preserve upstream87d4237 onboarding and ended-period changes; do not restore removed global audit editors. Test actual date input min/max, keyboard/value changes, yesterday write, old read-only, draft switching, retry/log/scope and mobile/Large/English layouts; build/types/docs and UI gates. Deploy both authorized existing Workers with isolated accounts/data. No schema, migrations, new resources, provider changes or real-record test writes.

Completed source/Worker/UI proof: `TASKS/2026-12-06-reflection-calendar-result.md`. Both runtime refs remain8335552; proof-only successor stays on the task branch.
