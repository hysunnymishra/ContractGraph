begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, pg_catalog;
select no_plan();

-- Fictional identities and isolated tenant fixtures.
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001','owner-a@example.test',now()),
 ('00000000-0000-4000-8000-000000000002','admin-a@example.test',now()),
 ('00000000-0000-4000-8000-000000000003','member-a@example.test',now()),
 ('00000000-0000-4000-8000-000000000004','viewer-a@example.test',now()),
 ('00000000-0000-4000-8000-000000000005','owner-b@example.test',now());
insert into public.organizations(id,name,slug,created_by) values
 ('10000000-0000-4000-8000-000000000001','Fictional A','fictional-a','00000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000002','Fictional B','fictional-b','00000000-0000-4000-8000-000000000005');
insert into public.organization_members(organization_id,user_id,role) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','owner'),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','admin'),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','member'),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004','viewer'),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000005','owner');
insert into public.workspaces(id,organization_id,name,created_by) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','A workspace','00000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','B workspace','00000000-0000-4000-8000-000000000005'),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','A second workspace','00000000-0000-4000-8000-000000000001');
insert into public.apis(id,organization_id,workspace_id,name,provider,environment) values
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Example API','Example','Development'),
 ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Other API','Example','Development'),
 ('30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Second API','Example','Development');
insert into public.api_versions(id,organization_id,workspace_id,api_id,version,openapi_version,content_hash,normalized_contract,validation_status,created_by) values
 ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','1','3.1.0',repeat('a',64),'{"facts":[{"location":"/paths/~1example/get/responses/200/content/application~1json/schema/properties/status","path":"/example","method":"get","direction":"response","kind":"property","value":{"type":["string"]}}]}','Valid','00000000-0000-4000-8000-000000000001'),
 ('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','2','3.1.0',repeat('b',64),'{"facts":[]}','Valid','00000000-0000-4000-8000-000000000001'),
 ('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000003','1','3.1.0',repeat('c',64),'{"facts":[]}','Valid','00000000-0000-4000-8000-000000000001');
insert into public.components(id,organization_id,workspace_id,type,name) values
 ('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','SERVICE','Service A'),
 ('50000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','SERVICE','Other workspace');
insert into public.components(id,organization_id,workspace_id,type,name,api_id,method,endpoint_path) values
 ('50000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','ENDPOINT','Example endpoint','30000000-0000-4000-8000-000000000001','get','/example');
insert into public.dependency_relationships(id,organization_id,workspace_id,source_id,target_id,relationship,evidence_status) values
 ('51000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000003','50000000-0000-4000-8000-000000000001','FEEDS','INFERRED');
insert into public.comparisons(id,organization_id,workspace_id,api_id,baseline_version_id,candidate_version_id,engine_version,created_by) values
 ('60000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','1','00000000-0000-4000-8000-000000000001');
insert into public.comparison_findings(id,organization_id,workspace_id,comparison_id,rule_id,severity,compatibility,location,explanation) values
 ('70000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','surface.remove','High','BREAKING','/paths/~1example','Fictional finding');
insert into public.regression_test_plans(id,organization_id,workspace_id,comparison_id,generator_version,created_by) values
 ('80000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','1','00000000-0000-4000-8000-000000000001');

insert into public.profiles(id,display_name) values
 ('00000000-0000-4000-8000-000000000003','Fictional member'),
 ('00000000-0000-4000-8000-000000000004','Fictional viewer');
insert into public.invitations(organization_id,email,role,invited_by,token_hash,expires_at)
 values ('10000000-0000-4000-8000-000000000001','invite@example.test','viewer',
 '00000000-0000-4000-8000-000000000001',repeat('d',64),now()+interval '1 hour');
insert into public.regression_test_cases(organization_id,workspace_id,plan_id,comparison_id,finding_id,generation_status,limitations)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
 '80000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
 '70000000-0000-4000-8000-000000000001','MANUAL_REVIEW_REQUIRED','["Fictional review"]');

-- Inspect actual ACLs before switching roles.
select ok(c.relrowsecurity, c.relname || ' has RLS')
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r' order by c.relname;
select ok(not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE'), c.relname || ' denies anonymous table access')
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r' order by c.relname;

-- Queries run as the active caller, with RLS applied.
create function pg_temp.visible_count(tab text) returns bigint language plpgsql as $$
declare n bigint;
begin execute format('select count(*) from public.%I',tab) into n; return n; end $$;

set local role anon;
select throws_ok('select * from public.apis','42501',null,'anonymous cannot read APIs');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
select ok((select count(*) from public.apis) = 2,'member reads only organization A APIs');
select ok((select count(*) from public.regression_test_plans) = 1,'member reads own plan');
select lives_ok($$insert into public.apis(organization_id,workspace_id,name,provider,environment)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Allowed','Example','Development')$$,'member can create an API');
select ok((select count(*) from public.organizations) = 1,'other organization hidden');
with changed as (update public.organizations set name = 'Forbidden' where id = '10000000-0000-4000-8000-000000000002' returning id)
 select ok((select count(*) from changed) = 0,'cross-tenant update affects no rows');
with removed as (delete from public.organizations where id = '10000000-0000-4000-8000-000000000002' returning id)
 select ok((select count(*) from removed) = 0,'cross-tenant delete affects no rows');
select throws_ok($$insert into public.apis(organization_id,workspace_id,name,provider,environment)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','Bad','Example','Development')$$,'23503',null,'cross-tenant workspace reference rejected');
select throws_ok($$insert into public.dependency_relationships(organization_id,workspace_id,source_id,target_id,relationship,evidence_status)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002','FEEDS','INFERRED')$$,'23514',null,'cross-workspace target rejected');
select throws_ok($$insert into public.dependency_relationships(organization_id,workspace_id,source_id,target_id,relationship,evidence_status)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000003','50000000-0000-4000-8000-000000000001','FEEDS','INFERRED')$$,'23505',null,'duplicate relationship rejected');
select lives_ok($$insert into public.field_dependencies(organization_id,workspace_id,relationship_id,api_id,version_id,method,endpoint_path,direction,response_status,media_type,pointer)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','get','/example','response','200','application/json','/paths/~1example/get/responses/200/content/application~1json/schema/properties/status')$$,'matching field registration allowed');
-- Every protected table has an explicit member visibility expectation.
select ok(pg_temp.visible_count(t) > 0, t || ' member can read scoped rows')
 from unnest(array['profiles','organizations','organization_members','workspaces','apis','api_versions',
 'comparisons','comparison_findings','components','dependency_relationships','field_dependencies',
 'regression_test_plans','regression_test_cases','activity_events']) t;
select ok(pg_temp.visible_count('invitations') = 0,'member cannot read invitations');
select throws_ok($$insert into public.field_dependencies(organization_id,workspace_id,relationship_id,api_id,version_id,method,endpoint_path,direction,response_status,pointer)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','get','/example','response','201','/paths/~1example/get/responses/200/content/application~1json/schema/properties/status')$$,'23514',null,'field status mismatch rejected');
select throws_ok($$update public.organization_members set role = 'owner' where user_id = '00000000-0000-4000-8000-000000000003'$$,'42501',null,'member cannot promote self');
select throws_ok($$insert into public.organization_members values ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','owner',now(),now())$$,'42501',null,'arbitrary membership insertion denied');
select throws_ok($$update public.api_versions set version = 'edited' where id = '40000000-0000-4000-8000-000000000001'$$,'42501',null,'version updates not granted');
select throws_ok($$insert into public.comparisons(organization_id,workspace_id,api_id,baseline_version_id,candidate_version_id,engine_version,created_by)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003','1',auth.uid())$$,'23503',null,'comparison versions must belong to same API');
select throws_ok($$insert into public.activity_events(organization_id,actor_id,event_type)
 values ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','forged')$$,'42501',null,'activity forgery denied');
select throws_ok($$insert into public.regression_test_plans(organization_id,workspace_id,comparison_id,generator_version,created_by)
 values ('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000001','1',auth.uid())$$,'42501',null,'cross-tenant plan denied');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000004';
select ok((select count(*) from public.apis) = 3,'viewer can read authorized APIs');
-- Direct inserts are denied for viewers on every non-profile table.
select throws_ok(format('insert into public.%I select * from public.%I limit 1',t,t),
 '42501',null,t || ' viewer cannot insert')
 from unnest(array['organizations','organization_members','invitations','workspaces','apis','api_versions',
 'comparisons','comparison_findings','components','dependency_relationships','field_dependencies',
 'regression_test_plans','regression_test_cases','activity_events']) t;
select throws_ok($$insert into public.profiles(id) values ('00000000-0000-4000-8000-000000000001')$$,
 '42501',null,'viewer cannot create another profile');
select throws_ok($$insert into public.apis(organization_id,workspace_id,name,provider,environment)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Forbidden','Example','Development')$$,'42501',null,'viewer cannot insert');
with changed as (update public.apis set name = 'Forbidden' returning id)
 select ok((select count(*) from changed) = 0,'viewer cannot update');
select throws_ok('delete from public.apis','42501',null,'viewer cannot delete');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select throws_ok($$select public.transfer_organization_ownership('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002')$$,'42501',null,'admin cannot transfer ownership');
select lives_ok($$select public.update_workspace('20000000-0000-4000-8000-000000000001',1,'Updated','')$$,'admin updates workspace with current revision');
select throws_ok($$select public.update_workspace('20000000-0000-4000-8000-000000000001',1,'Stale','')$$,'40001',null,'stale revision rejected');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select lives_ok($$select public.set_organization_member('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004',null)$$,'owner revokes viewer');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000004';
select ok((select count(*) from public.apis) = 0,'revoked member loses access');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select lives_ok($$select public.create_organization('Fictional new','fictional-new')$$,'organization creation is atomic');
select ok((select count(*) from public.organization_members m join public.organizations o on o.id = m.organization_id
 where o.slug = 'fictional-new' and m.user_id = auth.uid() and m.role = 'owner') = 1,'initial owner created');
select lives_ok($$delete from public.organizations where slug = 'fictional-new'$$,'owner can delete organization');
select lives_ok($$select public.transfer_organization_ownership('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003')$$,'owner can transfer ownership');
select ok((select role from public.organization_members where organization_id = '10000000-0000-4000-8000-000000000001' and user_id = '00000000-0000-4000-8000-000000000003') = 'owner','target becomes owner');
reset role;
select throws_ok($$delete from public.organization_members where organization_id = '10000000-0000-4000-8000-000000000001' and role = 'owner'$$,'23514',null,'last owner protected even from direct deletion');
select throws_ok($$update public.api_versions set version = 'edited' where id = '40000000-0000-4000-8000-000000000001'$$,'23514',null,'version immutability trigger enforced');
select throws_ok($$insert into public.dependency_relationships(organization_id,workspace_id,source_id,target_id,relationship,evidence_status)
 values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002','FEEDS','INFERRED')$$,'23514',null,'workspace integrity independent of RLS');
select * from finish();
rollback;
