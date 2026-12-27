begin;
create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  workspace_id uuid,
  actor_id uuid,
  event_type text not null check (char_length(event_type) <= 100),
  entity_id uuid,
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 4096),
  created_at timestamptz not null default now(),
  foreign key (organization_id,workspace_id) references public.workspaces(organization_id,id) on delete cascade
);
alter table public.activity_events enable row level security;
revoke all on public.activity_events from public, anon, authenticated;
create index activity_org_time_idx on public.activity_events(organization_id,created_at desc);
commit;
