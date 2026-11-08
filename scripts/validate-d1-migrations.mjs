import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const migrationsDirectory = join(root, "drizzle");
const wrangler = fileURLToPath(
  new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url),
);
const config = join(root, "dist/server/wrangler.json");
const databaseName = "site-creator-d1";
const temporaryDirectory = await mkdtemp(join(tmpdir(), "personal-os-d1-"));

try {
  const migrations = (await readdir(migrationsDirectory))
    .filter((name) => /^\d{4}_.+\.sql$/.test(name))
    .sort();
  if (migrations.length === 0) {
    throw new Error("No numbered D1 migration files were found.");
  }

  for (const migration of migrations) {
    const result = spawnSync(
      process.execPath,
      [
        wrangler,
        "d1",
        "execute",
        databaseName,
        "--local",
        "--config",
        config,
        "--persist-to",
        join(temporaryDirectory, "state"),
        "--file",
        join(migrationsDirectory, migration),
      ],
      { cwd: root, encoding: "utf8", stdio: "inherit" },
    );
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`Local D1 migration failed: ${migration}`);
    }
    process.stdout.write(`Validated ${migration}\n`);
  }
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
