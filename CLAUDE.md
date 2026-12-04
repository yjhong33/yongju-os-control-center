# Claude Code project instructions

**Current mobile app:** Read [docs/CURRENT_APP_HANDOFF.md](docs/CURRENT_APP_HANDOFF.md) first. Explicitly fetch with `git fetch origin refs/heads/codex/mobile-deploy:refs/remotes/origin/codex/mobile-deploy` (some clones fetch only main), then use `origin/codex/mobile-deploy` as the current mobile source, not legacy `main`. Check active TASKs and use an independent worktree; do not overwrite Codex work. The mobile exception and latest user UI rules supersede older general guidance below.

Before changing code, read `docs/AI_COLLABORATION_WORKFLOW.md`, `AGENTS.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `DEVELOPMENT_POLICY.md`, and the assigned TASK.

Claude Code owns frontend layout, visual design, responsive behavior, accessibility, and user interaction. For any UI work, follow the `ui-review` skill (`.claude/skills/ui-review/SKILL.md`) and its `rules.md` — the polish rules the user has asked for, by ID: no explanatory helper copy, no control alone on a row, Korean everywhere in the Korean edition, one meaning per colour in the palette in `app/components/v2/theme-ios.css`, no layout shift. UI work is done only when it was looked at in Light/Dark at 390/430 px with dense data and `tests/ui-polish-audit.browser.mjs` passes; fix a found slip everywhere it occurs. Work only on a per-task `claude/<task-id>-<slug>` branch in a dedicated Git worktree. Do not edit `main`, share a branch/worktree with Codex, alter server routes, D1 schema, authentication, secrets, or production settings unless the task explicitly assigns a reviewed cross-cutting change.

Follow existing API contracts. If a route, schema, or permission is missing, write the proposed contract and hand it to Codex; do not invent a live integration or hide mock data as connected data.

YONGJU OS currently does not call an LLM provider API. AI work is performed directly in ChatGPT or Claude Projects under the user's account. The site organizes prompts, materials, saved outputs, and history. Do not add model API calls, provider keys, or token billing UI.

Run `pnpm validate:project`, task-required tests, and `pnpm build`. Summarize visible changes, verification, assumptions, and backend handoff needs in the PR. Never merge or deploy.

## Mobile deployment exception approved 2026-10-20

The user authorized Mac-independent deployment to the existing private trial Worker through the dedicated `codex/mobile-deploy` branch. For assigned work, follow `docs/MOBILE_DEPLOY.md`: start from the latest deployment branch, implement in a task branch, verify, and fast-forward push to the deployment branch so hosted Actions deploys. This narrowly supersedes the previous blanket deployment prohibition. Do not merge main, create resources, change billing, run remote migrations, or expand external business writes. Do not access deployment secrets from the development session; GitHub Actions supplies the token only to its deployment step. Reconcile a rejected non-fast-forward update with current source instead of force pushing.
