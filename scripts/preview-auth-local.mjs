import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { localStatus, root } from "./local-supabase.mjs";

try {
  const { sandbox, api, key } = localStatus();
  const secretFile = join(sandbox, "auth-flow-secret");
  if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(48).toString("base64url"), { mode: 0o600, flag: "wx" });
  const child = spawn(join(root,"node_modules/.bin/next"), ["dev","--webpack","--hostname","127.0.0.1","--port","3000"], {
    cwd: root, stdio: "inherit",
    env: { ...process.env, CG_LOCAL_AUTH_TEST: "1", NEXT_PUBLIC_SUPABASE_URL: api,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, APP_URL: "http://localhost:3000",
      AUTH_FLOW_SECRET: readFileSync(secretFile,"utf8"), NEXT_TELEMETRY_DISABLED: "1" },
  });
  for (const signal of ["SIGINT","SIGTERM"]) process.on(signal,()=>child.kill(signal));
  child.on("exit", code=>{ process.exitCode = code ?? 0; });
} catch {
  console.error("Start the isolated local Supabase stack and set CG_SUPABASE_SANDBOX first.");
  process.exitCode = 1;
}
