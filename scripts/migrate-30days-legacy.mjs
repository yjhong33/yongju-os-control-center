#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export const selectSql = `SELECT l.user_id AS userId, l.project_id AS projectId, count(*) AS completedChecksToCopy
FROM personal_os_habit_logs l
JOIN personal_os_day_items i ON i.user_id = l.user_id AND i.id = l.habit_id
WHERE l.state = 'success'
AND NOT EXISTS (SELECT 1 FROM personal_os_day_checks c WHERE c.user_id = l.user_id AND c.item_id = l.habit_id AND c.date = l.log_date)
GROUP BY l.user_id, l.project_id ORDER BY l.user_id, l.project_id`;
export const applySql = `INSERT INTO personal_os_day_checks (user_id, item_id, date, checked_at)
SELECT l.user_id, l.habit_id, l.log_date, COALESCE(l.updated_at, l.created_at, CURRENT_TIMESTAMP)
FROM personal_os_habit_logs l
JOIN personal_os_day_items i ON i.user_id = l.user_id AND i.id = l.habit_id
WHERE l.state = 'success'
AND NOT EXISTS (SELECT 1 FROM personal_os_day_checks c WHERE c.user_id = l.user_id AND c.item_id = l.habit_id AND c.date = l.log_date)`;

export function migrationCommand(args) {
  const help = args.includes("--help") || args.includes("-h");
  const apply = args.includes("--apply");
  const index = args.indexOf("--database");
  const database = index >= 0 ? args[index + 1] : "yongju-os-private-trial";
  if (help) return { help: true };
  if (apply && args.includes("--dry-run")) throw new Error("Choose either --dry-run or --apply.");
  if (!database || !/^[a-zA-Z0-9_-]{1,64}$/.test(database)) throw new Error("Use --database with a valid D1 database name.");
  if (args.includes("--remote")) throw new Error("Remote D1 access is intentionally disabled. This script only supports --local.");
  return { database, apply, sql: apply ? applySql : selectSql };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = migrationCommand(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: pnpm migrate:30days:legacy [--database NAME] [--dry-run | --apply]\nDefault mode is a read-only dry run. D1 access is always local; --remote is rejected.");
  } else {
    const wrangler = new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url);
    const result = spawnSync(process.execPath, [fileURLToPath(wrangler), "d1", "execute", options.database, "--local", "--json", "--command", options.sql], { stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
    console.log(options.apply ? "Legacy completed checks copied additively to local D1." : "Dry run only; no data was changed. Pass --apply to copy into local D1.");
  }
}
