import assert from "node:assert/strict";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { localStatus } from "./local-supabase.mjs";

let stage = "local isolation";
const users = [], organizations = [];
let checks = 0;
function check(condition) { assert.ok(condition); checks++; }
function value(result) {
  if (result.error) throw new Error("Operation failed");
  return result.data;
}
try {
  const { api, key, adminKey } = localStatus();
  const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
  const client = () => createClient(api, key, options);
  // Privileged client is restricted to fixture confirmation and cleanup.
  const fixture = createClient(api, adminKey, options);
  const password = randomBytes(32).toString("base64url");
  const suffix = randomUUID();
  async function register(label) {
    const email = label + "-" + suffix + "@example.test";
    const c = client();
    const data = value(await c.auth.signUp({ email, password }));
    check(!!data.user);
    users.push(data.user.id);
    if (!data.session) value(await fixture.auth.admin.updateUserById(data.user.id, { email_confirm: true }));
    value(await c.auth.signInWithPassword({ email, password }));
    return { c, id: data.user.id, email };
  }
  stage = "registration and sign-in";
  const owner = await register("owner"), admin = await register("admin"), member = await register("member");
  const viewer = await register("viewer"), revoked = await register("revoked"), other = await register("other");
  stage = "organization setup";
  const atlas = value(await owner.c.rpc("create_organization", { org_name: "Atlas Engineering", org_slug: "atlas-" + suffix }));
  organizations.push({ id: atlas, c: owner.c });
  const nimbus = value(await other.c.rpc("create_organization", { org_name: "Nimbus Software", org_slug: "nimbus-" + suffix }));
  organizations.push({ id: nimbus, c: other.c });
  for (const [person, role] of [[admin,"admin"],[member,"member"],[viewer,"viewer"],[revoked,"member"]]) {
    const hash = createHash("sha256").update(randomBytes(32)).digest("hex");
    value(await owner.c.rpc("create_invitation", { org: atlas, invited_email: person.email, invited_role: role,
      hash_value: hash, expiry: new Date(Date.now()+3600000).toISOString() }));
    check(value(await person.c.rpc("accept_invitation", { hash_value: hash })) === atlas);
  }
  stage = "authenticated data access";
  const ws = value(await owner.c.from("workspaces").insert({ organization_id: atlas, name: "Atlas workspace", created_by: owner.id }).select("id").single()).id;
  const apiRow = { organization_id: atlas, workspace_id: ws, name: "Example API", provider: "Fictional", environment: "Development" };
  const inserted = value(await member.c.from("apis").insert(apiRow).select("id").single());
  check(!!inserted.id);
  check(value(await viewer.c.from("apis").select("id").eq("id", inserted.id)).length === 1);
  check(!!(await viewer.c.from("apis").insert(apiRow)).error);
  check(value(await other.c.from("apis").select("id").eq("id", inserted.id)).length === 0);
  check(!!(await other.c.from("apis").insert(apiRow)).error);
  check(!!(await admin.c.rpc("transfer_organization_ownership", { org: atlas, target: admin.id })).error);
  check(!!(await client().from("apis").select("id")).error);
  stage = "revocation";
  check(value(await revoked.c.from("apis").select("id").eq("id", inserted.id)).length === 1);
  value(await owner.c.rpc("set_organization_member", { org: atlas, target: revoked.id, new_role: null }));
  check(value(await revoked.c.from("apis").select("id").eq("id", inserted.id)).length === 0);
  check(!!(await revoked.c.from("apis").insert(apiRow)).error);
  stage = "session restoration and invalid session";
  const session = value(await owner.c.auth.getSession()).session;
  check(!!session);
  const restored = client();
  value(await restored.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token }));
  check(value(await restored.from("organizations").select("id").eq("id", atlas)).length === 1);
  value(await restored.auth.signOut({ scope: "local" }));
  check(value(await restored.auth.getSession()).session === null);
  const invalid = client();
  check(!!(await invalid.auth.setSession({ access_token: "invalid", refresh_token: "invalid" })).error);
  check(!!(await invalid.from("apis").select("id")).error);
} catch {
  console.error("Local Auth/Data API check failed at:", stage);
  process.exitCode = 1;
} finally {
  if (users.length) {
    try {
      const { api, adminKey } = localStatus();
      const fixture = createClient(api, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
      for (const org of organizations) {
        const result = await org.c.from("organizations").delete().eq("id", org.id);
        if (result.error) throw new Error();
      }
      for (const id of users) if ((await fixture.auth.admin.deleteUser(id)).error) throw new Error();
    } catch { console.error("Synthetic Auth fixture cleanup failed; stop the disposable sandbox."); process.exitCode = 1; }
  }
}
if (!process.exitCode) console.log("Local Auth/Data API checks passed:", checks);
