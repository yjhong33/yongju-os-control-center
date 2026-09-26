import { access, readFile } from "node:fs/promises";

const requiredFiles = [
  "AGENTS.md",
  "PRODUCT.md",
  "ARCHITECTURE.md",
  "PROJECT_STATE.md",
  "DECISIONS.md",
  "RUNBOOK.md",
  "DEVELOPMENT_POLICY.md",
  "DESIGN_REVIEW_CHECKLIST.md",
  "QUALITY_GATES.md",
  "CODEX_SETUP.md",
  "CODEX_RESULT_TEMPLATE.md",
  "TASKS/TASK_TEMPLATE.md",
  "TASKS/READY-001-codex-roundtrip-status-card.md",
];

const requiredText = new Map([
  ["AGENTS.md", ["## 새 세션 시작 순서", "## 금지", "첫 Ready 작업"]],
  ["PROJECT_STATE.md", ["## 현재", "## 다음 행동", "실제 연결"]],
  ["CODEX_SETUP.md", ["## 2. Codex Cloud 연결", "## 4. 첫 왕복 실행"]],
  ["TASKS/TASK_TEMPLATE.md", ["## 12. 완료조건", "## 15. 중단·에스컬레이션 조건"]],
  ["TASKS/READY-001-codex-roundtrip-status-card.md", ["- 상태:", "## 설계 검토"]],
]);

const failures = [];

for (const file of requiredFiles) {
  try {
    await access(file);
  } catch {
    failures.push(`missing file: ${file}`);
  }
}

for (const [file, sections] of requiredText) {
  try {
    const content = await readFile(file, "utf8");
    for (const section of sections) {
      if (!content.includes(section)) failures.push(`missing text in ${file}: ${section}`);
    }
  } catch {
    // Missing files are reported above.
  }
}

try {
  const ready001 = await readFile("TASKS/READY-001-codex-roundtrip-status-card.md", "utf8");
  if (!/- 상태: (Ready|Completed)/.test(ready001)) {
    failures.push("READY-001 status must be Ready or Completed");
  }
} catch {
  // Missing files are reported above.
}

if (failures.length > 0) {
  console.error("Project documentation validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Project documentation validation passed (${requiredFiles.length} files).`);
