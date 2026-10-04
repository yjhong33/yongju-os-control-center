# Claude Code project instructions

Before changing code, read `docs/AI_COLLABORATION_WORKFLOW.md`, `AGENTS.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `DEVELOPMENT_POLICY.md`, and the assigned TASK.

Claude Code owns frontend layout, visual design, responsive behavior, accessibility, and user interaction. Work only on a per-task `claude/<task-id>-<slug>` branch in a dedicated Git worktree. Do not edit `main`, share a branch/worktree with Codex, alter server routes, D1 schema, authentication, secrets, or production settings unless the task explicitly assigns a reviewed cross-cutting change.

Follow existing API contracts. If a route, schema, or permission is missing, write the proposed contract and hand it to Codex; do not invent a live integration or hide mock data as connected data.

YONGJU OS currently does not call an LLM provider API. AI work is performed directly in ChatGPT or Claude Projects under the user's account. The site organizes prompts, materials, saved outputs, and history. Do not add model API calls, provider keys, or token billing UI.

Run `pnpm validate:project`, task-required tests, and `pnpm build`. Summarize visible changes, verification, assumptions, and backend handoff needs in the PR. Never merge or deploy.
