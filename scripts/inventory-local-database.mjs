import pg from "pg";
import { localStatus } from "./local-supabase.mjs";

let pool;
try {
  const { db } = localStatus();
  pool = new pg.Pool({ connectionString: db, max: 1, connectionTimeoutMillis: 5000 });
  const { rows: tables } = await pool.query(`select c.oid, c.relname name, c.relrowsecurity rls
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r' order by c.relname`);
  console.log("# Local database inventory\n\nRead from the native local Supabase PostgreSQL catalog. Regenerate with `pnpm inventory:db:local`.\n");
  console.log("Application tables: " + tables.length + ". All tables are in `public`.\n");
  for (const t of tables) {
    console.log("## " + t.name + "\n\nRLS " + (t.rls ? "enabled" : "disabled") + ".\n");
    const { rows: constraints } = await pool.query(`select conname name, pg_get_constraintdef(oid) definition
      from pg_constraint where conrelid=$1 order by contype,conname`, [t.oid]);
    for (const c of constraints) console.log("- `" + c.name + "` " + c.definition);
    const { rows: indexes } = await pool.query(`select indexname from pg_indexes where schemaname='public' and tablename=$1 order by indexname`, [t.name]);
    console.log("- Indexes: " + indexes.map(i => "`"+i.indexname+"`").join(", "));
    const { rows: policies } = await pool.query(`select policyname,cmd,roles::text[] as roles,qual,with_check from pg_policies
      where schemaname='public' and tablename=$1 order by policyname`, [t.name]);
    for (const p of policies) console.log("- Policy `"+p.policyname+"` "+p.cmd+" to "+p.roles.join(", ") +
      (p.qual ? " using `"+p.qual+"`" : "") + (p.with_check ? " check `"+p.with_check+"`" : ""));
    const { rows: grants } = await pool.query(`select grantee, string_agg(privilege_type, ', ' order by privilege_type) privileges
      from information_schema.role_table_grants where table_schema='public' and table_name=$1
      and grantee in ('anon','authenticated') group by grantee order by grantee`, [t.name]);
    for (const g of grants) console.log("- Grant `"+g.grantee+"`: "+g.privileges);
    const { rows: columns } = await pool.query(`select a.attname name, p.privilege
      from pg_attribute a cross join (values ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(privilege)
      where a.attrelid=$1 and a.attnum>0 and not a.attisdropped
      and has_column_privilege('authenticated',a.attrelid,a.attnum,p.privilege)
      and not has_table_privilege('authenticated',a.attrelid,p.privilege)
      order by p.privilege,a.attnum`, [t.oid]);
    for (const c of columns) console.log("- Column grant `authenticated`: " + c.privilege + " `" + c.name + "`");
    const { rows: triggers } = await pool.query(`select tgname from pg_trigger where tgrelid=$1 and not tgisinternal order by tgname`, [t.oid]);
    if (triggers.length) console.log("- Triggers: " + triggers.map(t => "`"+t.tgname+"`").join(", "));
    console.log();
  }
  const { rows: functions } = await pool.query(`select n.nspname schema, p.proname name,
    pg_get_function_identity_arguments(p.oid) args, p.prosecdef definer
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='contractgraph_private' or (n.nspname='public' and p.proname in
    ('create_organization','set_organization_member','transfer_organization_ownership','create_invitation',
    'accept_invitation','revoke_invitation','update_workspace','update_component','update_relationship'))
    order by n.nspname,p.proname`);
  console.log("## Security helpers and RPCs\n");
  for (const f of functions) console.log("- `"+f.schema+"."+f.name+"("+f.args+")` "+(f.definer ? "SECURITY DEFINER" : "SECURITY INVOKER"));
} catch {
  console.error("Local catalog inventory failed.");
  process.exitCode = 1;
} finally { if (pool) await pool.end(); }
