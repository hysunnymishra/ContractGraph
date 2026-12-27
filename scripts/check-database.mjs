import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";

// An isolated PostgreSQL runtime with a minimal Supabase Auth shim. This is
// supplementary to the real Supabase pgTAP suite, not a replacement for it.
const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    create schema extensions;
    grant usage on schema extensions to anon, authenticated;
    create function extensions.no_plan() returns text language sql as $$ select ''::text $$;
    create function extensions.finish() returns setof text language sql as $$ select ''::text where false $$;
    create function extensions.ok(value boolean, description text) returns text language sql as $$
      select case when value is true then 'ok ' else 'not ok ' end || description $$;
    create function extensions.throws_ok(statement text, expected_state text, expected_message text, description text)
    returns text language plpgsql as $$
    declare actual_state text; actual_message text;
    begin
      begin execute statement; exception when others then
        get stacked diagnostics actual_state = returned_sqlstate, actual_message = message_text;
      end;
      return extensions.ok(actual_state = expected_state and (expected_message is null or actual_message = expected_message), description);
    end $$;
    create function extensions.lives_ok(statement text, description text) returns text language plpgsql as $$
    begin
      begin execute statement; exception when others then return 'not ok ' || description || ' [' || sqlstate || ']'; end;
      return 'ok ' || description;
    end $$;
  `);
  for (const file of (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    console.log("Applied " + file);
  }
  const test = (await readFile("supabase/tests/001_tenant_security.test.sql", "utf8"))
    .replace("create extension if not exists pgtap with schema extensions;", "");
  const results = await db.exec(test);
  const assertions = results.flatMap((result) => result.rows).flatMap((row) => Object.values(row))
    .filter((value) => typeof value === "string" && /^(?:not )?ok /.test(value));
  for (const assertion of assertions) console.log(assertion);
  if (!assertions.length || assertions.some((a) => a.startsWith("not ok"))) process.exitCode = 1;
  console.log("PostgreSQL shim assertions: " + assertions.length + ". This shim does not verify real pgTAP or Supabase Auth.");
} catch (error) {
  console.error("Database check failed: " + (error instanceof Error ? error.message : "unknown error"));
  process.exitCode = 1;
} finally {
  await db.close();
}
