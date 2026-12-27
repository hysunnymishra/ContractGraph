begin;
create table public.regression_test_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  comparison_id uuid not null,
  generator_version text not null check (char_length(generator_version) between 1 and 80),
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 262144),
  source_snapshot jsonb not null default '{}' check (jsonb_typeof(source_snapshot) = 'object' and octet_length(source_snapshot::text) <= 1048576),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (organization_id,workspace_id,id,comparison_id),
  foreign key (organization_id,workspace_id,comparison_id) references public.comparisons(organization_id,workspace_id,id) on delete cascade
);
alter table public.regression_test_plans enable row level security;
revoke all on public.regression_test_plans from public, anon, authenticated;
create index regression_comparison_idx on public.regression_test_plans(organization_id,workspace_id,comparison_id);
create table public.regression_test_cases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  workspace_id uuid not null,
  plan_id uuid not null,
  comparison_id uuid not null,
  finding_id uuid not null,
  generation_status text not null check (generation_status in ('GENERATED','MANUAL_REVIEW_REQUIRED')),
  assertion jsonb check (jsonb_typeof(assertion) = 'object' and octet_length(assertion::text) <= 1048576),
  fixture jsonb check (jsonb_typeof(fixture) = 'object' and octet_length(fixture::text) <= 1048576),
  limitations jsonb not null default '[]' check (jsonb_typeof(limitations) = 'array' and octet_length(limitations::text) <= 16384),
  created_at timestamptz not null default now(),
  check ((generation_status = 'GENERATED' and assertion is not null and fixture is not null)
    or (generation_status = 'MANUAL_REVIEW_REQUIRED' and assertion is null and fixture is null and jsonb_array_length(limitations) > 0)),
  foreign key (organization_id,workspace_id,plan_id,comparison_id) references public.regression_test_plans(organization_id,workspace_id,id,comparison_id) on delete cascade,
  foreign key (organization_id,workspace_id,comparison_id,finding_id) references public.comparison_findings(organization_id,workspace_id,comparison_id,id) on delete cascade
);
alter table public.regression_test_cases enable row level security;
revoke all on public.regression_test_cases from public, anon, authenticated;
create index regression_cases_plan_idx on public.regression_test_cases(organization_id,workspace_id,plan_id);
commit;
