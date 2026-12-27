begin;
create table public.components (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  type text not null check (type in ('API','ENDPOINT','SERVICE','INTEGRATION','WORKFLOW')),
  name text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  environment text check (char_length(environment) <= 80),
  owner_label text check (char_length(owner_label) <= 120),
  criticality text not null default 'UNSPECIFIED' check (criticality in ('CRITICAL','HIGH','MEDIUM','LOW','UNSPECIFIED')),
  api_id uuid,
  method text check (method in ('get','put','post','delete','options','head','patch','trace')),
  endpoint_path text check (char_length(endpoint_path) <= 2048 and endpoint_path like '/%'),
  position_x double precision check (position_x between -1000000 and 1000000),
  position_y double precision check (position_y between -1000000 and 1000000),
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((position_x is null) = (position_y is null)),
  check ((type = 'API' and api_id is not null and method is null and endpoint_path is null)
    or (type = 'ENDPOINT' and api_id is not null and method is not null and endpoint_path is not null)
    or (type in ('SERVICE','INTEGRATION','WORKFLOW') and api_id is null and method is null and endpoint_path is null)),
  unique (organization_id,workspace_id,id),
  foreign key (organization_id,workspace_id) references public.workspaces(organization_id,id) on delete cascade,
  foreign key (organization_id,workspace_id,api_id) references public.apis(organization_id,workspace_id,id) on delete cascade
);
alter table public.components enable row level security;
revoke all on public.components from public, anon, authenticated;
create unique index components_api_node_unique on public.components(organization_id,workspace_id,api_id) where type = 'API';
create unique index components_endpoint_unique on public.components(organization_id,workspace_id,api_id,method,endpoint_path) where type = 'ENDPOINT';
create table public.dependency_relationships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  source_id uuid not null,
  target_id uuid not null,
  relationship text not null check (relationship in ('PROVIDES_TO','FEEDS','SUPPORTS')),
  evidence_status text not null check (evidence_status in ('CONFIRMED','INFERRED')),
  user_confirmed boolean not null default false,
  evidence text not null default '' check (char_length(evidence) <= 2000),
  confidence text check (confidence in ('LOW','MEDIUM','HIGH')),
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source_id <> target_id),
  check (not user_confirmed or evidence_status = 'CONFIRMED'),
  check (evidence_status <> 'CONFIRMED' or user_confirmed or char_length(evidence) > 0),
  unique (organization_id,workspace_id,id),
  unique (organization_id,workspace_id,source_id,target_id,relationship),
  foreign key (organization_id,workspace_id,source_id) references public.components(organization_id,workspace_id,id) on delete cascade,
  foreign key (organization_id,workspace_id,target_id) references public.components(organization_id,workspace_id,id) on delete cascade
);
alter table public.dependency_relationships enable row level security;
revoke all on public.dependency_relationships from public, anon, authenticated;
create index dependency_target_idx on public.dependency_relationships(organization_id,workspace_id,target_id);
create table public.field_dependencies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  relationship_id uuid not null,
  api_id uuid not null,
  version_id uuid not null,
  method text not null check (method in ('get','put','post','delete','options','head','patch','trace')),
  endpoint_path text not null check (char_length(endpoint_path) <= 2048 and endpoint_path like '/%'),
  direction text not null check (direction in ('request','response')),
  response_status text check (response_status ~ '^([1-5][0-9][0-9]|[1-5]XX|default)$'),
  media_type text check (char_length(media_type) <= 200),
  pointer text not null check (char_length(pointer) between 1 and 4096 and pointer like '/%'),
  created_at timestamptz not null default now(),
  check ((direction = 'response' and response_status is not null) or (direction = 'request' and response_status is null)),
  unique (organization_id,workspace_id,relationship_id,version_id,pointer),
  foreign key (organization_id,workspace_id,relationship_id) references public.dependency_relationships(organization_id,workspace_id,id) on delete cascade,
  foreign key (organization_id,workspace_id,api_id,version_id) references public.api_versions(organization_id,workspace_id,api_id,id) on delete cascade
);
alter table public.field_dependencies enable row level security;
revoke all on public.field_dependencies from public, anon, authenticated;
create index field_version_idx on public.field_dependencies(organization_id,workspace_id,api_id,version_id);
commit;
