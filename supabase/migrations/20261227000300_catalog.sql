begin;
create table public.apis (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),
  provider text not null check (char_length(provider) between 1 and 120),
  environment text not null check (environment in ('Development','Staging','Production')),
  base_url text check (char_length(base_url) <= 2048 and base_url ~ '^https?://[^/@?#]+(/[^?#]*)?$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, workspace_id, id),
  foreign key (organization_id, workspace_id) references public.workspaces(organization_id,id) on delete cascade
);
alter table public.apis enable row level security;
revoke all on public.apis from public, anon, authenticated;
create table public.api_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  api_id uuid not null,
  version text not null check (char_length(version) between 1 and 120),
  openapi_version text not null check (openapi_version ~ '^3\.[01]\.[0-9]+$'),
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  normalized_contract jsonb not null check (
    jsonb_typeof(normalized_contract) = 'object' and normalized_contract ? 'facts'
    and jsonb_typeof(normalized_contract->'facts') = 'array'
    and octet_length(normalized_contract::text) <= 16777216
  ),
  import_metadata jsonb not null default '{}' check (jsonb_typeof(import_metadata) = 'object' and octet_length(import_metadata::text) <= 16384),
  validation_status text not null check (validation_status = 'Valid'),
  private_object_path text check (char_length(private_object_path) <= 1024),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (organization_id, workspace_id, api_id, id),
  unique (organization_id, workspace_id, api_id, content_hash),
  foreign key (organization_id, workspace_id, api_id) references public.apis(organization_id,workspace_id,id) on delete cascade
);
alter table public.api_versions enable row level security;
revoke all on public.api_versions from public, anon, authenticated;
commit;
