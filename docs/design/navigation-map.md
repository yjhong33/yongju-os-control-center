# Navigation map (wireframe) — top-left back review

2026-11-23. User: "most screens need a back button at the top left; draw the app's wireframe and review it all."
Rule: the five tabs (Home · Calendar · Attention · Projects · Settings) are roots and show the brand at the top left.
Every screen or view below a root shows **‹ Parent** at the top left (phone: top bar; desktop: above the content).
Sheets and dialogs keep their own close (×) and are not listed as levels.

```
┌──────────────────────── Tab bar (roots) ───────────────────────────────────────────────┐
│ Home            Calendar           Attention          Projects            Settings     │
└────────────────────────────────────────────────────────────────────────────────────────┘

Home  /
├─ Edit Home (inline editor, Cancel/Save)
├─ This week's theme  /weekly ........................ ‹ Home
├─ 30 Days  /projects/30days ......................... ‹ Home (or the screen it came from)
├─ Search  /search (top bar 🔍) ...................... ‹ Home
│   └─ Library item  /library/:id .................... ‹ Search
└─ "+" menu → Event (/calendar?new=event, editor sheet ×), Daily reflection (30 Days), This week's theme

Calendar  /calendar  (Month)
├─ Week / Day  (tap a date, or ?view=) ............... ‹ November   (back to the month)  ← was missing
├─ Event detail / editor (sheet) ..................... ×
└─ Month chooser (title menu)

Attention  /attention
├─ Mail reader  ?m= .................................. ‹ Attention   (was a text link in the reader bar)
├─ Triage reader ..................................... ‹ Done
└─ Triage finished ................................... ‹ Attention   ← was missing (body button only)

Projects  /projects
├─ Project  ?id= ..................................... ‹ Projects
│   ├─ Tabs (할 일 · 일정 · 메일 자료함 · 메모 …)        (tabs, same level)
│   └─ Mail thread  ?mail= ........................... ‹ Mail list    (was a text link)
├─ Module screen  ?module=lam ........................ ‹ <linked project> / ‹ Projects
│   └─ Lesson / study record ......................... ‹ Lessons (or ‹ Calendar)   (was a text link)
├─ 30 Days  /projects/30days ......................... ‹ Projects (or the screen it came from)  (was an ← icon)
│   └─ 기록 / 인사이트 tabs; 달성률 추이 날짜별 · 요일별 · 날씨별 (swipe)
├─ 30-day experiment  ?view=experiment ............... ‹ Projects   (was a text link)
└─ Reorder projects (inline editor, bottom) ........... Cancel/Save

Settings  /settings
├─ Calendar · Mail · Areas and goals · Advanced  (#page) ‹ Settings
│   └─ Advanced → Test data /test-data, Past AI requests /workroom ... ‹ Settings
└─ Preserved records (old note links, dialog) ........ ×
```

How back decides where to go (app/components/v2/top-back.tsx):
1. A view inside a screen (reader, lesson, thread, Calendar day/week) registers `useTopBack({ label, onBack })` and
   takes over the button while it is shown.
2. A screen passes `back={{ label?, href, onBack? }}` to AppShell. Without `label` the button is named after the
   previous app screen (Home, Projects, …).
3. Without `onBack`: history back when the screen was opened from another app screen, else `href`.
