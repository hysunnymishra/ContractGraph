import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { root } from "./local-supabase.mjs";

const base = process.platform === "darwin" ? "/private/tmp" : tmpdir();
const sandbox = mkdtempSync(join(base, "contractgraph-local-"));
const project = join(sandbox, "project");
mkdirSync(join(project, "supabase"), { recursive: true });
mkdirSync(join(sandbox, "home"), { recursive: true });
writeFileSync(join(sandbox, ".contractgraph-local"), "contractgraph-local-v1\n", { mode: 0o600 });
for (const name of ["config.jsonc", "migrations", "tests", "templates"])
  cpSync(join(root, "supabase", name), join(project, "supabase", name), { recursive: true });
if (process.env.CG_SHORT_AUTH_SESSIONS === "1" || process.env.CG_DEFAULT_AUTH_EMAILS === "1") {
  const file = join(project, "supabase/config.jsonc");
  const config = JSON.parse(readFileSync(file, "utf8"));
  if (process.env.CG_SHORT_AUTH_SESSIONS === "1") config.auth.jwt_expiry = 120;
  if (process.env.CG_DEFAULT_AUTH_EMAILS === "1") delete config.auth.email.template;
  writeFileSync(file, JSON.stringify(config, null, 2));
}
const env = { PATH: process.env.PATH, HOME: join(sandbox, "home"),
  SUPABASE_HOME: join(sandbox, "home/.supabase"), SUPABASE_TELEMETRY_DISABLED: "1" };
const result = spawnSync(join(root, "node_modules/.bin/supabase"),
  ["--workdir", project, "start", "--runtime", "native", "--preparation", "on-demand"],
  { cwd: project, env, encoding: "utf8", maxBuffer: 16 * 1024 * 1024, timeout: 600000 });
console.log("Local sandbox:", sandbox);
if (result.status !== 0) {
  console.error("Local startup failed. Inspect runtime availability with the official CLI in the sandbox.");
  process.exitCode = 1;
} else console.log("Set CG_SUPABASE_SANDBOX to the sandbox path above before running local checks.");
