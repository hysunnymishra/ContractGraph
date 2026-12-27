begin;
create function contractgraph_private.has_role(org uuid, roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = auth.uid() and m.role = any(roles))
$$;
create function contractgraph_private.is_member(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select contractgraph_private.has_role(org, array['owner','admin','member','viewer'])
$$;

create function contractgraph_private.guard_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    perform 1 from public.organizations where id = old.organization_id for update;
    if found and not exists(select 1 from public.organization_members
      where organization_id = old.organization_id and role = 'owner' and user_id <> old.user_id) then
      raise exception 'An organization must retain an owner' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger guard_owner before update or delete on public.organization_members
  for each row execute function contractgraph_private.guard_owner();

create function contractgraph_private.guard_identity()
returns trigger language plpgsql set search_path = '' as $$
declare k text;
begin
  foreach k in array array['id','organization_id','workspace_id','api_id','user_id','created_by','created_at'] loop
    if (to_jsonb(old) ? k) and (to_jsonb(old)->k is distinct from to_jsonb(new)->k) then
      raise exception 'Record identity cannot change' using errcode = '23514';
    end if;
  end loop;
  return new;
end $$;
create function contractgraph_private.touch_updated()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
do $$
declare t text;
begin
  foreach t in array array['profiles','organizations','workspaces','apis','components','dependency_relationships'] loop
    execute format('create trigger touch_updated before update on public.%I for each row execute function contractgraph_private.touch_updated()', t);
  end loop;
end $$;
create function contractgraph_private.immutable()
returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Historical records are immutable' using errcode = '23514'; end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','organizations','workspaces','apis','components','dependency_relationships','field_dependencies','invitations','organization_members'] loop
    execute format('create trigger guard_identity before update on public.%I for each row execute function contractgraph_private.guard_identity()', t);
  end loop;
  foreach t in array array['api_versions','comparisons','comparison_findings','regression_test_plans','regression_test_cases','activity_events'] loop
    execute format('create trigger immutable before update on public.%I for each row execute function contractgraph_private.immutable()', t);
  end loop;
end $$;

create function contractgraph_private.validate_relationship()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.components c where c.organization_id = new.organization_id
    and c.workspace_id = new.workspace_id and c.id = new.target_id and c.type in ('SERVICE','INTEGRATION','WORKFLOW')) then
    raise exception 'Target must be a downstream component in this workspace' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and (new.source_id, new.target_id, new.relationship) is distinct from (old.source_id, old.target_id, old.relationship) then
    raise exception 'Relationship endpoints and type are immutable' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger validate_relationship before insert or update on public.dependency_relationships
  for each row execute function contractgraph_private.validate_relationship();

create function contractgraph_private.validate_field()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.dependency_relationships r
    join public.components c on (c.organization_id,c.workspace_id,c.id) = (r.organization_id,r.workspace_id,r.source_id)
    join public.api_versions v on (v.organization_id,v.workspace_id,v.api_id,v.id) =
      (new.organization_id,new.workspace_id,new.api_id,new.version_id)
    cross join lateral jsonb_array_elements(v.normalized_contract->'facts') f
    where (r.organization_id,r.workspace_id,r.id) = (new.organization_id,new.workspace_id,new.relationship_id)
      and c.type = 'ENDPOINT' and c.api_id = new.api_id and c.method = new.method and c.endpoint_path = new.endpoint_path
      and f->>'location' = new.pointer and f->>'path' = new.endpoint_path and f->>'method' = new.method
      and f->>'direction' = new.direction and f->>'kind' in ('schema','property')
      and coalesce(f->>'uncertain','false') = 'false'
  ) then raise exception 'Field must match a supported fact on the source endpoint version' using errcode = '23514'; end if;
  if new.direction = 'response' and position('/responses/' || new.response_status || '/' in new.pointer) = 0 then
    raise exception 'Response status does not match pointer' using errcode = '23514';
  end if;
  if new.direction = 'request' and position('/responses/' in new.pointer) > 0 then
    raise exception 'Request pointer cannot reference a response' using errcode = '23514';
  end if;
  if new.media_type is not null and position('/content/' || replace(replace(new.media_type,'~','~0'),'/','~1') || '/' in new.pointer) = 0 then
    raise exception 'Media type does not match pointer' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger validate_field before insert or update on public.field_dependencies
  for each row execute function contractgraph_private.validate_field();

create function contractgraph_private.audit_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare row_data jsonb; org uuid; ws uuid; entity uuid;
begin
  if tg_op = 'DELETE' then row_data := to_jsonb(old); else row_data := to_jsonb(new); end if;
  org := (row_data->>'organization_id')::uuid;
  if tg_table_name = 'organizations' then org := (row_data->>'id')::uuid; end if;
  ws := (row_data->>'workspace_id')::uuid;
  entity := coalesce((row_data->>'id')::uuid, (row_data->>'user_id')::uuid);
  if org is not null and exists(select 1 from public.organizations where id = org) then
    if ws is not null and not exists(select 1 from public.workspaces where organization_id = org and id = ws) then
      return coalesce(new, old);
    end if;
    insert into public.activity_events(organization_id,workspace_id,actor_id,event_type,entity_id)
      values(org,ws,auth.uid(),tg_table_name || '.' || lower(tg_op),entity);
  end if;
  return coalesce(new, old);
end $$;
do $$
declare t text;
begin
  foreach t in array array['organizations','organization_members','invitations','workspaces','apis','api_versions',
    'comparisons','comparison_findings','components','dependency_relationships','field_dependencies',
    'regression_test_plans','regression_test_cases'] loop
    execute format('create trigger audit_event after insert or update or delete on public.%I for each row execute function contractgraph_private.audit_event()', t);
  end loop;
end $$;

-- Membership changes are RPC-only. Organization row locks serialize role changes.
create function public.create_organization(org_name text, org_slug text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); result uuid;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  insert into public.organizations(name,slug,created_by) values (org_name,org_slug,actor) returning id into result;
  insert into public.organization_members(organization_id,user_id,role) values(result,actor,'owner');
  return result;
end $$;
create function public.set_organization_member(org uuid, target uuid, new_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); actor_role text; target_role text;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.organizations where id = org for update;
  if not found then raise exception 'Organization unavailable' using errcode = '42501'; end if;
  select role into actor_role from public.organization_members where organization_id = org and user_id = actor;
  select role into target_role from public.organization_members where organization_id = org and user_id = target;
  if target = actor or target_role is null or target_role = 'owner' or
    new_role is not null and new_role not in ('admin','member','viewer') or
    actor_role is null or actor_role not in ('owner','admin') or
    actor_role = 'admin' and (target_role = 'admin' or new_role = 'admin') then
    raise exception 'Membership change not permitted' using errcode = '42501';
  end if;
  if new_role is null then delete from public.organization_members where organization_id = org and user_id = target;
  else update public.organization_members set role = new_role, updated_at = now() where organization_id = org and user_id = target;
  end if;
end $$;
create function public.transfer_organization_ownership(org uuid, target uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  perform 1 from public.organizations where id = org for update;
  if not found or actor is null or actor = target or not contractgraph_private.has_role(org,array['owner']) or
    not exists(select 1 from public.organization_members where organization_id = org and user_id = target) then
    raise exception 'Ownership transfer not permitted' using errcode = '42501';
  end if;
  update public.organization_members set role = 'owner', updated_at = now() where organization_id = org and user_id = target;
  update public.organization_members set role = 'admin', updated_at = now() where organization_id = org and user_id = actor;
end $$;
create function public.create_invitation(org uuid, invited_email text, invited_role text, hash_value text, expiry timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); result uuid;
begin
  perform 1 from public.organizations where id = org for update;
  if actor is null or not contractgraph_private.has_role(org,array['owner','admin']) or
    invited_role is null or invited_role not in ('admin','member','viewer') or
    invited_role = 'admin' and not contractgraph_private.has_role(org,array['owner']) or
    expiry <= now() or expiry > now() + interval '7 days' then
    raise exception 'Invitation not permitted' using errcode = '42501';
  end if;
  insert into public.invitations(organization_id,email,role,invited_by,token_hash,expires_at)
    values(org,lower(trim(invited_email)),invited_role,actor,hash_value,expiry) returning id into result;
  return result;
end $$;
create function public.accept_invitation(hash_value text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); inv public.invitations; verified_email text;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select lower(email) into verified_email from auth.users where id = actor and email_confirmed_at is not null;
  select * into inv from public.invitations where token_hash = hash_value;
  if not found then raise exception 'Invitation unavailable' using errcode = '42501'; end if;
  perform 1 from public.organizations where id = inv.organization_id for update;
  select * into inv from public.invitations where id = inv.id for update;
  if not found or verified_email is null or verified_email <> inv.email or inv.expires_at <= now()
    or inv.accepted_at is not null or inv.revoked_at is not null then
    raise exception 'Invitation unavailable' using errcode = '42501';
  end if;
  insert into public.organization_members(organization_id,user_id,role) values(inv.organization_id,actor,inv.role);
  update public.invitations set accepted_at = now(), accepted_by = actor where id = inv.id;
  return inv.organization_id;
end $$;
create function public.revoke_invitation(inv_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare inv public.invitations;
begin
  select * into inv from public.invitations where id = inv_id;
  if not found then raise exception 'Invitation unavailable' using errcode = '42501'; end if;
  perform 1 from public.organizations where id = inv.organization_id for update;
  if not contractgraph_private.has_role(inv.organization_id,array['owner','admin']) or
    inv.role = 'admin' and not contractgraph_private.has_role(inv.organization_id,array['owner']) then
    raise exception 'Invitation change not permitted' using errcode = '42501';
  end if;
  update public.invitations set revoked_at = now() where id = inv_id and accepted_at is null and revoked_at is null;
end $$;

create function public.update_workspace(ws uuid, expected_revision bigint, new_name text, new_description text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare result bigint;
begin
  update public.workspaces set name = new_name, description = new_description, revision = revision + 1, updated_at = now()
    where id = ws and contractgraph_private.has_role(organization_id,array['owner','admin'])
      and revision = expected_revision returning revision into result;
  if not found then raise exception 'Workspace unavailable or revision conflict' using errcode = '40001'; end if;
  return result;
end $$;
create function public.update_component(component uuid, expected_revision bigint, new_name text, new_description text,
  new_x double precision, new_y double precision)
returns bigint language plpgsql security definer set search_path = '' as $$
declare result bigint;
begin
  update public.components set name = new_name, description = new_description, position_x = new_x, position_y = new_y,
    revision = revision + 1, updated_at = now() where id = component
    and contractgraph_private.has_role(organization_id,array['owner','admin','member'])
    and revision = expected_revision returning revision into result;
  if not found then raise exception 'Component unavailable or revision conflict' using errcode = '40001'; end if;
  return result;
end $$;
create function public.update_relationship(rel uuid, expected_revision bigint, new_status text, confirmed boolean, new_evidence text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare result bigint;
begin
  update public.dependency_relationships set evidence_status = new_status, user_confirmed = confirmed, evidence = new_evidence,
    revision = revision + 1, updated_at = now() where id = rel
    and contractgraph_private.has_role(organization_id,array['owner','admin','member'])
    and revision = expected_revision returning revision into result;
  if not found then raise exception 'Relationship unavailable or revision conflict' using errcode = '40001'; end if;
  return result;
end $$;

revoke all on all functions in schema contractgraph_private from public, anon, authenticated;
grant usage on schema contractgraph_private to authenticated;
grant execute on function contractgraph_private.has_role(uuid,text[]), contractgraph_private.is_member(uuid) to authenticated;
revoke all on function public.create_organization(text,text), public.set_organization_member(uuid,uuid,text),
  public.transfer_organization_ownership(uuid,uuid), public.create_invitation(uuid,text,text,text,timestamptz),
  public.accept_invitation(text), public.revoke_invitation(uuid), public.update_workspace(uuid,bigint,text,text),
  public.update_component(uuid,bigint,text,text,double precision,double precision),
  public.update_relationship(uuid,bigint,text,boolean,text) from public, anon, authenticated;
grant execute on function public.create_organization(text,text), public.set_organization_member(uuid,uuid,text),
  public.transfer_organization_ownership(uuid,uuid), public.create_invitation(uuid,text,text,text,timestamptz),
  public.accept_invitation(text), public.revoke_invitation(uuid), public.update_workspace(uuid,bigint,text,text),
  public.update_component(uuid,bigint,text,text,double precision,double precision),
  public.update_relationship(uuid,bigint,text,boolean,text) to authenticated;

-- Profile and organization administration.
grant select, insert, update on public.profiles to authenticated;
create policy profile_read on public.profiles for select to authenticated using (id = auth.uid());
create policy profile_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profile_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant select, update, delete on public.organizations to authenticated;
create policy org_read on public.organizations for select to authenticated using (contractgraph_private.is_member(id));
create policy org_update on public.organizations for update to authenticated
  using (contractgraph_private.has_role(id,array['owner'])) with check (contractgraph_private.has_role(id,array['owner']));
create policy org_delete on public.organizations for delete to authenticated using (contractgraph_private.has_role(id,array['owner']));
grant select on public.organization_members to authenticated;
create policy membership_read on public.organization_members for select to authenticated using (contractgraph_private.is_member(organization_id));
grant select (id,organization_id,email,role,invited_by,expires_at,accepted_at,accepted_by,revoked_at,created_at) on public.invitations to authenticated;
create policy invitation_read on public.invitations for select to authenticated using (contractgraph_private.has_role(organization_id,array['owner','admin']));
grant select, insert, delete on public.workspaces to authenticated;
create policy workspace_read on public.workspaces for select to authenticated using (contractgraph_private.is_member(organization_id));
create policy workspace_insert on public.workspaces for insert to authenticated with check
  (created_by = auth.uid() and contractgraph_private.has_role(organization_id,array['owner','admin']));
create policy workspace_delete on public.workspaces for delete to authenticated using (contractgraph_private.has_role(organization_id,array['owner','admin']));

-- Mutable application records. Ownership is protected by composite keys and identity triggers.
do $$
declare t text;
begin
  foreach t in array array['components','dependency_relationships','field_dependencies'] loop
    execute format('grant select, insert, delete on public.%I to authenticated', t);
    execute format('create policy member_read on public.%I for select to authenticated using (contractgraph_private.is_member(organization_id))', t);
    execute format('create policy member_insert on public.%I for insert to authenticated with check (contractgraph_private.has_role(organization_id,array[''owner'',''admin'',''member'']))', t);
    execute format('create policy member_delete on public.%I for delete to authenticated using (contractgraph_private.has_role(organization_id,array[''owner'',''admin'',''member'']))', t);
  end loop;
end $$;
grant select, insert on public.apis to authenticated;
create policy api_read on public.apis for select to authenticated using (contractgraph_private.is_member(organization_id));
create policy api_insert on public.apis for insert to authenticated
  with check (contractgraph_private.has_role(organization_id,array['owner','admin','member']));
grant update on public.apis to authenticated;
create policy api_update on public.apis for update to authenticated
  using (contractgraph_private.has_role(organization_id,array['owner','admin','member']))
  with check (contractgraph_private.has_role(organization_id,array['owner','admin','member']));

-- Append-only history. No direct client writes to activity_events.
do $$
declare t text;
begin
  foreach t in array array['api_versions','comparisons','comparison_findings','regression_test_plans','regression_test_cases'] loop
    execute format('grant select, insert on public.%I to authenticated', t);
    execute format('create policy history_read on public.%I for select to authenticated using (contractgraph_private.is_member(organization_id))', t);
    if t in ('api_versions','comparisons','regression_test_plans') then
      execute format('create policy history_insert on public.%I for insert to authenticated with check (created_by = auth.uid() and contractgraph_private.has_role(organization_id,array[''owner'',''admin'',''member'']))', t);
    else
      execute format('create policy history_insert on public.%I for insert to authenticated with check (contractgraph_private.has_role(organization_id,array[''owner'',''admin'',''member'']))', t);
    end if;
  end loop;
end $$;
grant select on public.activity_events to authenticated;
create policy activity_read on public.activity_events for select to authenticated using (contractgraph_private.is_member(organization_id));
commit;
