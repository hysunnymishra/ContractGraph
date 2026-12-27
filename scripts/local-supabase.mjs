import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export function localContext() {
  const requested = process.env.CG_SUPABASE_SANDBOX;
  if (!requested) throw new Error("Set CG_SUPABASE_SANDBOX using the local start script.");
  const sandbox = realpathSync(requested);
  const tempRoots = ["/private/tmp", "/tmp", tmpdir()].filter(existsSync).map(p => realpathSync(p));
  if (!tempRoots.includes(dirname(sandbox)) || !sandbox.split("/").at(-1).startsWith("contractgraph-local-") ||
      readFileSync(join(sandbox, ".contractgraph-local"), "utf8").trim() !== "contractgraph-local-v1")
    throw new Error("Invalid disposable local sandbox.");
  const project = join(sandbox, "project");
  const config = JSON.parse(readFileSync(join(project, "supabase/config.jsonc"), "utf8"));
  if (config.project_id !== "contractgraph-local" || !config.experimental?.stack?.enabled ||
      [".git", ".env", ".env.local", "supabase/.env", "supabase/.temp/project-ref"].some(p => existsSync(join(project, p))))
    throw new Error("Sandbox configuration is not isolated.");
  const env = { PATH: process.env.PATH, HOME: join(sandbox, "home"),
    SUPABASE_HOME: join(sandbox, "home/.supabase"), SUPABASE_TELEMETRY_DISABLED: "1" };
  function cli(args) {
    const result = spawnSync(join(root, "node_modules/.bin/supabase"), ["--workdir", project, ...args],
      { cwd: project, env, encoding: "utf8", maxBuffer: 16 * 1024 * 1024, timeout: 600000 });
    if (result.status !== 0) throw new Error("Local Supabase CLI command failed. Check local runtime status.");
    return result.stdout;
  }
  return { sandbox, project, cli };
}
export function localStatus() {
  const context = localContext();
  const status = JSON.parse(context.cli(["status", "--output-format", "json"]));
  const env = status.env;
  const loopback = (value, protocols) => {
    try {
      const url = new URL(value);
      return protocols.includes(url.protocol) && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    } catch { return false; }
  };
  if (status.runtime !== "native" || status.linked_project || !env ||
      !loopback(env.API_URL, ["http:"]) || !loopback(env.DB_URL, ["postgres:", "postgresql:"]) ||
      !env.PUBLISHABLE_KEY || !env.SERVICE_ROLE_KEY)
    throw new Error("Local native runtime and loopback endpoints are required.");
  return { ...context, api: env.API_URL, db: env.DB_URL, key: env.PUBLISHABLE_KEY, adminKey: env.SERVICE_ROLE_KEY };
}
