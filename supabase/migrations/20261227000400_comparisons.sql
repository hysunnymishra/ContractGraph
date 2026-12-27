begin;
create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  api_id uuid not null,
  baseline_version_id uuid not null,
  candidate_version_id uuid not null,
  engine_version text not null check (char_length(engine_version) between 1 and 80),
  configuration jsonb not null default '{}' check (jsonb_typeof(configuration) = 'object' and octet_length(configuration::text) <= 16384),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (baseline_version_id <> candidate_version_id),
  unique (organization_id, workspace_id, id),
  foreign key (organization_id,workspace_id,api_id,baseline_version_id) references public.api_versions(organization_id,workspace_id,api_id,id) on delete cascade,
  foreign key (organization_id,workspace_id,api_id,candidate_version_id) references public.api_versions(organization_id,workspace_id,api_id,id) on delete cascade
);
alter table public.comparisons enable row level security;
revoke all on public.comparisons from public, anon, authenticated;
create index comparisons_api_idx on public.comparisons(organization_id,workspace_id,api_id);
create table public.comparison_findings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  comparison_id uuid not null,
  rule_id text not null check (char_length(rule_id) between 1 and 100),
  severity text not null check (severity in ('High','Medium','Low')),
  compatibility text not null check (compatibility in ('BREAKING','REVIEW_REQUIRED','NON_BREAKING')),
  method text check (method in ('get','put','post','delete','options','head','patch','trace')),
  endpoint_path text check (char_length(endpoint_path) <= 2048 and endpoint_path like '/%'),
  location text not null check (char_length(location) between 1 and 4096 and location like '/%'),
  old_value jsonb,
  new_value jsonb,
  explanation text not null check (char_length(explanation) <= 4000),
  unique (organization_id,workspace_id,comparison_id,id),
  unique (organization_id,workspace_id,comparison_id,rule_id,location),
  foreign key (organization_id,workspace_id,comparison_id) references public.comparisons(organization_id,workspace_id,id) on delete cascade
);
alter table public.comparison_findings enable row level security;
revoke all on public.comparison_findings from public, anon, authenticated;
commit;
