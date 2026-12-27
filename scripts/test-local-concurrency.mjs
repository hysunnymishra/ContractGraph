import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { localStatus } from "./local-supabase.mjs";

let stage = "local isolation", checks = 0, pool, org;
const users = Array.from({ length: 4 }, () => randomUUID());
const [owner, second, member, other] = users;
const ws = randomUUID(), source = randomUUID(), target = randomUUID(), component = randomUUID();
function check(condition) { assert.ok(condition); checks++; }
async function transaction(user, sql, args, privileged = false) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local statement_timeout = '8s'");
    await c.query("set local lock_timeout = '6s'");
    if (!privileged) {
      await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claim.sub', $1, true)", [user]);
    }
    const result = await c.query(sql, args);
    await c.query("commit");
    return { ok: true, rows: result.rows };
  } catch (error) {
    await c.query("rollback");
    return { ok: false, code: error.code || "unknown" };
  } finally { c.release(); }
}
function oneConflict(results, code) {
  check(results.filter(r => r.ok).length === 1);
  check(results.filter(r => !r.ok && r.code === code).length === 1);
}
try {
  const { db } = localStatus();
  pool = new pg.Pool({ connectionString: db, max: 4, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
  stage = "synthetic fixture setup";
  const c = await pool.connect();
  try {
    await c.query("begin");
    for (const id of users) await c.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [id, id+"@example.test"]);
    org = randomUUID();
    await c.query("insert into public.organizations(id,name,slug,created_by) values($1,'Atlas Engineering',$2,$3)", [org, "atlas-"+org, owner]);
    for (const [id, role] of [[owner,"owner"],[second,"admin"],[member,"member"],[other,"viewer"]])
      await c.query("insert into public.organization_members(organization_id,user_id,role) values($1,$2,$3)", [org,id,role]);
    await c.query("insert into public.workspaces(id,organization_id,name,created_by) values($1,$2,'Workspace',$3)", [ws,org,owner]);
    for (const [id, type] of [[source,"SERVICE"],[target,"WORKFLOW"],[component,"SERVICE"]])
      await c.query("insert into public.components(id,organization_id,workspace_id,type,name) values($1,$2,$3,$4,'Component')", [id,org,ws,type]);
    await c.query("commit");
  } catch (e) { await c.query("rollback"); throw e; } finally { c.release(); }
  stage = "component revision conflict";
  oneConflict(await Promise.all([owner,member].map(u => transaction(u,
    "select public.update_component($1,1,'Edited','',0,0)", [component]))), "40001");
  stage = "workspace revision conflict";
  oneConflict(await Promise.all([owner,second].map(u => transaction(u,
    "select public.update_workspace($1,1,'Edited','')", [ws]))), "40001");
  stage = "concurrent membership changes";
  const membership = await Promise.all([owner,second].map(u => transaction(u,
    "select public.set_organization_member($1,$2,null)", [org,member])));
  oneConflict(membership, "42501");
  stage = "duplicate relationship";
  oneConflict(await Promise.all([owner,second].map(u => transaction(u,
    "insert into public.dependency_relationships(organization_id,workspace_id,source_id,target_id,relationship,evidence_status) values($1,$2,$3,$4,'FEEDS','INFERRED')",
    [org,ws,source,target]))), "23505");
  stage = "ownership transfer";
  const transfers = await Promise.all([second,other].map(id => transaction(owner,
    "select public.transfer_organization_ownership($1,$2)", [org,id])));
  oneConflict(transfers, "42501");
  stage = "last owner removal";
  // Privileged sessions deliberately exercise the database trigger itself.
  const last = await pool.query("select user_id from public.organization_members where organization_id=$1 and role='owner'", [org]);
  check(last.rows.length === 1);
  const removal = await transaction(null, "delete from public.organization_members where organization_id=$1 and user_id=$2",
    [org,last.rows[0].user_id], true);
  check(!removal.ok && removal.code === "23514");
  // With two owners, simultaneous removals must still retain one.
  const extra = last.rows[0].user_id === owner ? second : owner;
  await pool.query("update public.organization_members set role='owner' where organization_id=$1 and user_id=$2", [org,extra]);
  const removals = await Promise.all([last.rows[0].user_id,extra].map(id => transaction(null,
    "delete from public.organization_members where organization_id=$1 and user_id=$2", [org,id], true)));
  oneConflict(removals, "23514");
  stage = "final integrity";
  const integrity = await pool.query("select count(*)::int as n from public.organization_members where organization_id=$1 and role='owner'", [org]);
  check(integrity.rows[0].n === 1);
  const revisions = await pool.query("select revision from public.workspaces where id=$1 union all select revision from public.components where id=$2", [ws,component]);
  check(revisions.rows.every(r => Number(r.revision) === 2));
} catch {
  console.error("Local concurrency check failed at:", stage);
  process.exitCode = 1;
} finally {
  if (pool) {
    try {
      if (org) await pool.query("delete from public.organizations where id=$1", [org]);
      await pool.query("delete from auth.users where id=any($1::uuid[])", [users]);
    } catch { console.error("Synthetic concurrency fixture cleanup failed."); process.exitCode = 1; }
    await pool.end();
  }
}
if (!process.exitCode) console.log("Local concurrency checks passed:", checks);
