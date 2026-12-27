# Local database inventory

Read from the native local Supabase PostgreSQL catalog. Regenerate with `pnpm inventory:db:local`.

Application tables: 15. All tables are in `public`.

## activity_events

RLS enabled.

- `activity_events_event_type_check` CHECK ((char_length(event_type) <= 100))
- `activity_events_metadata_check` CHECK (((jsonb_typeof(metadata) = 'object'::text) AND (octet_length((metadata)::text) <= 4096)))
- `activity_events_organization_id_fkey` FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
- `activity_events_organization_id_workspace_id_fkey` FOREIGN KEY (organization_id, workspace_id) REFERENCES workspaces(organization_id, id) ON DELETE CASCADE
- `activity_events_pkey` PRIMARY KEY (id)
- Indexes: `activity_events_pkey`, `activity_org_time_idx`
- Policy `activity_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: SELECT
- Triggers: `immutable`

## api_versions

RLS enabled.

- `api_versions_content_hash_check` CHECK ((content_hash ~ '^[0-9a-f]{64}$'::text))
- `api_versions_import_metadata_check` CHECK (((jsonb_typeof(import_metadata) = 'object'::text) AND (octet_length((import_metadata)::text) <= 16384)))
- `api_versions_normalized_contract_check` CHECK (((jsonb_typeof(normalized_contract) = 'object'::text) AND (normalized_contract ? 'facts'::text) AND (jsonb_typeof((normalized_contract -> 'facts'::text)) = 'array'::text) AND (octet_length((normalized_contract)::text) <= 16777216)))
- `api_versions_openapi_version_check` CHECK ((openapi_version ~ '^3\.[01]\.[0-9]+$'::text))
- `api_versions_private_object_path_check` CHECK ((char_length(private_object_path) <= 1024))
- `api_versions_validation_status_check` CHECK ((validation_status = 'Valid'::text))
- `api_versions_version_check` CHECK (((char_length(version) >= 1) AND (char_length(version) <= 120)))
- `api_versions_created_by_fkey` FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT
- `api_versions_organization_id_workspace_id_api_id_fkey` FOREIGN KEY (organization_id, workspace_id, api_id) REFERENCES apis(organization_id, workspace_id, id) ON DELETE CASCADE
- `api_versions_pkey` PRIMARY KEY (id)
- `api_versions_organization_id_workspace_id_api_id_content_ha_key` UNIQUE (organization_id, workspace_id, api_id, content_hash)
- `api_versions_organization_id_workspace_id_api_id_id_key` UNIQUE (organization_id, workspace_id, api_id, id)
- Indexes: `api_versions_organization_id_workspace_id_api_id_content_ha_key`, `api_versions_organization_id_workspace_id_api_id_id_key`, `api_versions_pkey`
- Policy `history_insert` INSERT to authenticated check `((created_by = auth.uid()) AND contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text]))`
- Policy `history_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: INSERT, SELECT
- Triggers: `audit_event`, `immutable`

## apis

RLS enabled.

- `apis_base_url_check` CHECK (((char_length(base_url) <= 2048) AND (base_url ~ '^https?://[^/@?#]+(/[^?#]*)?$'::text)))
- `apis_environment_check` CHECK ((environment = ANY (ARRAY['Development'::text, 'Staging'::text, 'Production'::text])))
- `apis_name_check` CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120)))
- `apis_provider_check` CHECK (((char_length(provider) >= 1) AND (char_length(provider) <= 120)))
- `apis_organization_id_workspace_id_fkey` FOREIGN KEY (organization_id, workspace_id) REFERENCES workspaces(organization_id, id) ON DELETE CASCADE
- `apis_pkey` PRIMARY KEY (id)
- `apis_organization_id_workspace_id_id_key` UNIQUE (organization_id, workspace_id, id)
- Indexes: `apis_organization_id_workspace_id_id_key`, `apis_pkey`
- Policy `api_insert` INSERT to authenticated check `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `api_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Policy `api_update` UPDATE to authenticated using `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])` check `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Grant `authenticated`: INSERT, SELECT, UPDATE
- Triggers: `audit_event`, `guard_identity`, `touch_updated`

## comparison_findings

RLS enabled.

- `comparison_findings_compatibility_check` CHECK ((compatibility = ANY (ARRAY['BREAKING'::text, 'REVIEW_REQUIRED'::text, 'NON_BREAKING'::text])))
- `comparison_findings_endpoint_path_check` CHECK (((char_length(endpoint_path) <= 2048) AND (endpoint_path ~~ '/%'::text)))
- `comparison_findings_explanation_check` CHECK ((char_length(explanation) <= 4000))
- `comparison_findings_location_check` CHECK ((((char_length(location) >= 1) AND (char_length(location) <= 4096)) AND (location ~~ '/%'::text)))
- `comparison_findings_method_check` CHECK ((method = ANY (ARRAY['get'::text, 'put'::text, 'post'::text, 'delete'::text, 'options'::text, 'head'::text, 'patch'::text, 'trace'::text])))
- `comparison_findings_rule_id_check` CHECK (((char_length(rule_id) >= 1) AND (char_length(rule_id) <= 100)))
- `comparison_findings_severity_check` CHECK ((severity = ANY (ARRAY['High'::text, 'Medium'::text, 'Low'::text])))
- `comparison_findings_organization_id_workspace_id_compariso_fkey` FOREIGN KEY (organization_id, workspace_id, comparison_id) REFERENCES comparisons(organization_id, workspace_id, id) ON DELETE CASCADE
- `comparison_findings_pkey` PRIMARY KEY (id)
- `comparison_findings_organization_id_workspace_id_compariso_key1` UNIQUE (organization_id, workspace_id, comparison_id, rule_id, location)
- `comparison_findings_organization_id_workspace_id_comparison_key` UNIQUE (organization_id, workspace_id, comparison_id, id)
- Indexes: `comparison_findings_organization_id_workspace_id_compariso_key1`, `comparison_findings_organization_id_workspace_id_comparison_key`, `comparison_findings_pkey`
- Policy `history_insert` INSERT to authenticated check `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `history_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: INSERT, SELECT
- Triggers: `audit_event`, `immutable`

## comparisons

RLS enabled.

- `comparisons_check` CHECK ((baseline_version_id <> candidate_version_id))
- `comparisons_configuration_check` CHECK (((jsonb_typeof(configuration) = 'object'::text) AND (octet_length((configuration)::text) <= 16384)))
- `comparisons_engine_version_check` CHECK (((char_length(engine_version) >= 1) AND (char_length(engine_version) <= 80)))
- `comparisons_created_by_fkey` FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT
- `comparisons_organization_id_workspace_id_api_id_baseline_v_fkey` FOREIGN KEY (organization_id, workspace_id, api_id, baseline_version_id) REFERENCES api_versions(organization_id, workspace_id, api_id, id) ON DELETE CASCADE
- `comparisons_organization_id_workspace_id_api_id_candidate__fkey` FOREIGN KEY (organization_id, workspace_id, api_id, candidate_version_id) REFERENCES api_versions(organization_id, workspace_id, api_id, id) ON DELETE CASCADE
- `comparisons_pkey` PRIMARY KEY (id)
- `comparisons_organization_id_workspace_id_id_key` UNIQUE (organization_id, workspace_id, id)
- Indexes: `comparisons_api_idx`, `comparisons_organization_id_workspace_id_id_key`, `comparisons_pkey`
- Policy `history_insert` INSERT to authenticated check `((created_by = auth.uid()) AND contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text]))`
- Policy `history_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: INSERT, SELECT
- Triggers: `audit_event`, `immutable`

## components

RLS enabled.

- `components_check` CHECK (((position_x IS NULL) = (position_y IS NULL)))
- `components_check1` CHECK ((((type = 'API'::text) AND (api_id IS NOT NULL) AND (method IS NULL) AND (endpoint_path IS NULL)) OR ((type = 'ENDPOINT'::text) AND (api_id IS NOT NULL) AND (method IS NOT NULL) AND (endpoint_path IS NOT NULL)) OR ((type = ANY (ARRAY['SERVICE'::text, 'INTEGRATION'::text, 'WORKFLOW'::text])) AND (api_id IS NULL) AND (method IS NULL) AND (endpoint_path IS NULL))))
- `components_criticality_check` CHECK ((criticality = ANY (ARRAY['CRITICAL'::text, 'HIGH'::text, 'MEDIUM'::text, 'LOW'::text, 'UNSPECIFIED'::text])))
- `components_description_check` CHECK ((char_length(description) <= 2000))
- `components_endpoint_path_check` CHECK (((char_length(endpoint_path) <= 2048) AND (endpoint_path ~~ '/%'::text)))
- `components_environment_check` CHECK ((char_length(environment) <= 80))
- `components_method_check` CHECK ((method = ANY (ARRAY['get'::text, 'put'::text, 'post'::text, 'delete'::text, 'options'::text, 'head'::text, 'patch'::text, 'trace'::text])))
- `components_name_check` CHECK (((char_length(name) >= 1) AND (char_length(name) <= 200)))
- `components_owner_label_check` CHECK ((char_length(owner_label) <= 120))
- `components_position_x_check` CHECK (((position_x >= ('-1000000'::integer)::double precision) AND (position_x <= (1000000)::double precision)))
- `components_position_y_check` CHECK (((position_y >= ('-1000000'::integer)::double precision) AND (position_y <= (1000000)::double precision)))
- `components_revision_check` CHECK ((revision > 0))
- `components_type_check` CHECK ((type = ANY (ARRAY['API'::text, 'ENDPOINT'::text, 'SERVICE'::text, 'INTEGRATION'::text, 'WORKFLOW'::text])))
- `components_organization_id_workspace_id_api_id_fkey` FOREIGN KEY (organization_id, workspace_id, api_id) REFERENCES apis(organization_id, workspace_id, id) ON DELETE CASCADE
- `components_organization_id_workspace_id_fkey` FOREIGN KEY (organization_id, workspace_id) REFERENCES workspaces(organization_id, id) ON DELETE CASCADE
- `components_pkey` PRIMARY KEY (id)
- `components_organization_id_workspace_id_id_key` UNIQUE (organization_id, workspace_id, id)
- Indexes: `components_api_node_unique`, `components_endpoint_unique`, `components_organization_id_workspace_id_id_key`, `components_pkey`
- Policy `member_delete` DELETE to authenticated using `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `member_insert` INSERT to authenticated check `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `member_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: DELETE, INSERT, SELECT
- Triggers: `audit_event`, `guard_identity`, `touch_updated`

## dependency_relationships

RLS enabled.

- `dependency_relationships_check` CHECK ((source_id <> target_id))
- `dependency_relationships_check1` CHECK (((NOT user_confirmed) OR (evidence_status = 'CONFIRMED'::text)))
- `dependency_relationships_check2` CHECK (((evidence_status <> 'CONFIRMED'::text) OR user_confirmed OR (char_length(evidence) > 0)))
- `dependency_relationships_confidence_check` CHECK ((confidence = ANY (ARRAY['LOW'::text, 'MEDIUM'::text, 'HIGH'::text])))
- `dependency_relationships_evidence_check` CHECK ((char_length(evidence) <= 2000))
- `dependency_relationships_evidence_status_check` CHECK ((evidence_status = ANY (ARRAY['CONFIRMED'::text, 'INFERRED'::text])))
- `dependency_relationships_relationship_check` CHECK ((relationship = ANY (ARRAY['PROVIDES_TO'::text, 'FEEDS'::text, 'SUPPORTS'::text])))
- `dependency_relationships_revision_check` CHECK ((revision > 0))
- `dependency_relationships_organization_id_workspace_id_sour_fkey` FOREIGN KEY (organization_id, workspace_id, source_id) REFERENCES components(organization_id, workspace_id, id) ON DELETE CASCADE
- `dependency_relationships_organization_id_workspace_id_targ_fkey` FOREIGN KEY (organization_id, workspace_id, target_id) REFERENCES components(organization_id, workspace_id, id) ON DELETE CASCADE
- `dependency_relationships_pkey` PRIMARY KEY (id)
- `dependency_relationships_organization_id_workspace_id_id_key` UNIQUE (organization_id, workspace_id, id)
- `dependency_relationships_organization_id_workspace_id_sourc_key` UNIQUE (organization_id, workspace_id, source_id, target_id, relationship)
- Indexes: `dependency_relationships_organization_id_workspace_id_id_key`, `dependency_relationships_organization_id_workspace_id_sourc_key`, `dependency_relationships_pkey`, `dependency_target_idx`
- Policy `member_delete` DELETE to authenticated using `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `member_insert` INSERT to authenticated check `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `member_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: DELETE, INSERT, SELECT
- Triggers: `audit_event`, `guard_identity`, `touch_updated`, `validate_relationship`

## field_dependencies

RLS enabled.

- `field_dependencies_check` CHECK ((((direction = 'response'::text) AND (response_status IS NOT NULL)) OR ((direction = 'request'::text) AND (response_status IS NULL))))
- `field_dependencies_direction_check` CHECK ((direction = ANY (ARRAY['request'::text, 'response'::text])))
- `field_dependencies_endpoint_path_check` CHECK (((char_length(endpoint_path) <= 2048) AND (endpoint_path ~~ '/%'::text)))
- `field_dependencies_media_type_check` CHECK ((char_length(media_type) <= 200))
- `field_dependencies_method_check` CHECK ((method = ANY (ARRAY['get'::text, 'put'::text, 'post'::text, 'delete'::text, 'options'::text, 'head'::text, 'patch'::text, 'trace'::text])))
- `field_dependencies_pointer_check` CHECK ((((char_length(pointer) >= 1) AND (char_length(pointer) <= 4096)) AND (pointer ~~ '/%'::text)))
- `field_dependencies_response_status_check` CHECK ((response_status ~ '^([1-5][0-9][0-9]|[1-5]XX|default)$'::text))
- `field_dependencies_organization_id_workspace_id_api_id_ver_fkey` FOREIGN KEY (organization_id, workspace_id, api_id, version_id) REFERENCES api_versions(organization_id, workspace_id, api_id, id) ON DELETE CASCADE
- `field_dependencies_organization_id_workspace_id_relationsh_fkey` FOREIGN KEY (organization_id, workspace_id, relationship_id) REFERENCES dependency_relationships(organization_id, workspace_id, id) ON DELETE CASCADE
- `field_dependencies_pkey` PRIMARY KEY (id)
- `field_dependencies_organization_id_workspace_id_relationshi_key` UNIQUE (organization_id, workspace_id, relationship_id, version_id, pointer)
- Indexes: `field_dependencies_organization_id_workspace_id_relationshi_key`, `field_dependencies_pkey`, `field_version_idx`
- Policy `member_delete` DELETE to authenticated using `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `member_insert` INSERT to authenticated check `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `member_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: DELETE, INSERT, SELECT
- Triggers: `audit_event`, `guard_identity`, `validate_field`

## invitations

RLS enabled.

- `invitations_check` CHECK ((expires_at > created_at))
- `invitations_check1` CHECK (((accepted_at IS NULL) = (accepted_by IS NULL)))
- `invitations_check2` CHECK (((accepted_at IS NULL) OR (revoked_at IS NULL)))
- `invitations_email_check` CHECK (((char_length(email) <= 254) AND (email = lower(email)) AND (email ~ '^[^ @]+@[^ @]+\.[^ @]+$'::text)))
- `invitations_role_check` CHECK ((role = ANY (ARRAY['admin'::text, 'member'::text, 'viewer'::text])))
- `invitations_token_hash_check` CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text))
- `invitations_accepted_by_fkey` FOREIGN KEY (accepted_by) REFERENCES auth.users(id) ON DELETE RESTRICT
- `invitations_invited_by_fkey` FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE RESTRICT
- `invitations_organization_id_fkey` FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
- `invitations_pkey` PRIMARY KEY (id)
- `invitations_token_hash_key` UNIQUE (token_hash)
- Indexes: `invitations_org_idx`, `invitations_pkey`, `invitations_token_hash_key`
- Policy `invitation_read` SELECT to authenticated using `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text])`
- Column grant `authenticated`: SELECT `id`
- Column grant `authenticated`: SELECT `organization_id`
- Column grant `authenticated`: SELECT `email`
- Column grant `authenticated`: SELECT `role`
- Column grant `authenticated`: SELECT `invited_by`
- Column grant `authenticated`: SELECT `expires_at`
- Column grant `authenticated`: SELECT `accepted_at`
- Column grant `authenticated`: SELECT `accepted_by`
- Column grant `authenticated`: SELECT `revoked_at`
- Column grant `authenticated`: SELECT `created_at`
- Triggers: `audit_event`, `guard_identity`

## organization_members

RLS enabled.

- `organization_members_role_check` CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'member'::text, 'viewer'::text])))
- `organization_members_organization_id_fkey` FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
- `organization_members_user_id_fkey` FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT
- `organization_members_pkey` PRIMARY KEY (organization_id, user_id)
- Indexes: `organization_members_pkey`, `organization_members_user_idx`
- Policy `membership_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: SELECT
- Triggers: `audit_event`, `guard_identity`, `guard_owner`

## organizations

RLS enabled.

- `organizations_name_check` CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120)))
- `organizations_slug_check` CHECK ((slug ~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$'::text))
- `organizations_created_by_fkey` FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT
- `organizations_pkey` PRIMARY KEY (id)
- `organizations_slug_key` UNIQUE (slug)
- Indexes: `organizations_pkey`, `organizations_slug_key`
- Policy `org_delete` DELETE to authenticated using `contractgraph_private.has_role(id, ARRAY['owner'::text])`
- Policy `org_read` SELECT to authenticated using `contractgraph_private.is_member(id)`
- Policy `org_update` UPDATE to authenticated using `contractgraph_private.has_role(id, ARRAY['owner'::text])` check `contractgraph_private.has_role(id, ARRAY['owner'::text])`
- Grant `authenticated`: DELETE, SELECT, UPDATE
- Triggers: `audit_event`, `guard_identity`, `touch_updated`

## profiles

RLS enabled.

- `profiles_avatar_url_check` CHECK (((char_length(avatar_url) <= 2048) AND (avatar_url ~ '^https://'::text)))
- `profiles_display_name_check` CHECK ((char_length(display_name) <= 120))
- `profiles_id_fkey` FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
- `profiles_pkey` PRIMARY KEY (id)
- Indexes: `profiles_pkey`
- Policy `profile_insert` INSERT to authenticated check `(id = auth.uid())`
- Policy `profile_read` SELECT to authenticated using `(id = auth.uid())`
- Policy `profile_update` UPDATE to authenticated using `(id = auth.uid())` check `(id = auth.uid())`
- Grant `authenticated`: INSERT, SELECT, UPDATE
- Triggers: `guard_identity`, `touch_updated`

## regression_test_cases

RLS enabled.

- `regression_test_cases_assertion_check` CHECK (((jsonb_typeof(assertion) = 'object'::text) AND (octet_length((assertion)::text) <= 1048576)))
- `regression_test_cases_check` CHECK ((((generation_status = 'GENERATED'::text) AND (assertion IS NOT NULL) AND (fixture IS NOT NULL)) OR ((generation_status = 'MANUAL_REVIEW_REQUIRED'::text) AND (assertion IS NULL) AND (fixture IS NULL) AND (jsonb_array_length(limitations) > 0))))
- `regression_test_cases_fixture_check` CHECK (((jsonb_typeof(fixture) = 'object'::text) AND (octet_length((fixture)::text) <= 1048576)))
- `regression_test_cases_generation_status_check` CHECK ((generation_status = ANY (ARRAY['GENERATED'::text, 'MANUAL_REVIEW_REQUIRED'::text])))
- `regression_test_cases_limitations_check` CHECK (((jsonb_typeof(limitations) = 'array'::text) AND (octet_length((limitations)::text) <= 16384)))
- `regression_test_cases_organization_id_workspace_id_compari_fkey` FOREIGN KEY (organization_id, workspace_id, comparison_id, finding_id) REFERENCES comparison_findings(organization_id, workspace_id, comparison_id, id) ON DELETE CASCADE
- `regression_test_cases_organization_id_workspace_id_plan_id_fkey` FOREIGN KEY (organization_id, workspace_id, plan_id, comparison_id) REFERENCES regression_test_plans(organization_id, workspace_id, id, comparison_id) ON DELETE CASCADE
- `regression_test_cases_pkey` PRIMARY KEY (id)
- Indexes: `regression_cases_plan_idx`, `regression_test_cases_pkey`
- Policy `history_insert` INSERT to authenticated check `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text])`
- Policy `history_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: INSERT, SELECT
- Triggers: `audit_event`, `immutable`

## regression_test_plans

RLS enabled.

- `regression_test_plans_generator_version_check` CHECK (((char_length(generator_version) >= 1) AND (char_length(generator_version) <= 80)))
- `regression_test_plans_metadata_check` CHECK (((jsonb_typeof(metadata) = 'object'::text) AND (octet_length((metadata)::text) <= 262144)))
- `regression_test_plans_source_snapshot_check` CHECK (((jsonb_typeof(source_snapshot) = 'object'::text) AND (octet_length((source_snapshot)::text) <= 1048576)))
- `regression_test_plans_created_by_fkey` FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT
- `regression_test_plans_organization_id_workspace_id_compari_fkey` FOREIGN KEY (organization_id, workspace_id, comparison_id) REFERENCES comparisons(organization_id, workspace_id, id) ON DELETE CASCADE
- `regression_test_plans_pkey` PRIMARY KEY (id)
- `regression_test_plans_organization_id_workspace_id_id_compa_key` UNIQUE (organization_id, workspace_id, id, comparison_id)
- Indexes: `regression_comparison_idx`, `regression_test_plans_organization_id_workspace_id_id_compa_key`, `regression_test_plans_pkey`
- Policy `history_insert` INSERT to authenticated check `((created_by = auth.uid()) AND contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text, 'member'::text]))`
- Policy `history_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: INSERT, SELECT
- Triggers: `audit_event`, `immutable`

## workspaces

RLS enabled.

- `workspaces_description_check` CHECK ((char_length(description) <= 2000))
- `workspaces_name_check` CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120)))
- `workspaces_revision_check` CHECK ((revision > 0))
- `workspaces_created_by_fkey` FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT
- `workspaces_organization_id_fkey` FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
- `workspaces_pkey` PRIMARY KEY (id)
- `workspaces_organization_id_id_key` UNIQUE (organization_id, id)
- Indexes: `workspaces_organization_id_id_key`, `workspaces_pkey`
- Policy `workspace_delete` DELETE to authenticated using `contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text])`
- Policy `workspace_insert` INSERT to authenticated check `((created_by = auth.uid()) AND contractgraph_private.has_role(organization_id, ARRAY['owner'::text, 'admin'::text]))`
- Policy `workspace_read` SELECT to authenticated using `contractgraph_private.is_member(organization_id)`
- Grant `authenticated`: DELETE, INSERT, SELECT
- Triggers: `audit_event`, `guard_identity`, `touch_updated`

## Security helpers and RPCs

- `contractgraph_private.audit_event()` SECURITY DEFINER
- `contractgraph_private.guard_identity()` SECURITY INVOKER
- `contractgraph_private.guard_owner()` SECURITY DEFINER
- `contractgraph_private.has_role(org uuid, roles text[])` SECURITY DEFINER
- `contractgraph_private.immutable()` SECURITY INVOKER
- `contractgraph_private.is_member(org uuid)` SECURITY DEFINER
- `contractgraph_private.touch_updated()` SECURITY INVOKER
- `contractgraph_private.validate_field()` SECURITY DEFINER
- `contractgraph_private.validate_relationship()` SECURITY DEFINER
- `public.accept_invitation(hash_value text)` SECURITY DEFINER
- `public.create_invitation(org uuid, invited_email text, invited_role text, hash_value text, expiry timestamp with time zone)` SECURITY DEFINER
- `public.create_organization(org_name text, org_slug text)` SECURITY DEFINER
- `public.revoke_invitation(inv_id uuid)` SECURITY DEFINER
- `public.set_organization_member(org uuid, target uuid, new_role text)` SECURITY DEFINER
- `public.transfer_organization_ownership(org uuid, target uuid)` SECURITY DEFINER
- `public.update_component(component uuid, expected_revision bigint, new_name text, new_description text, new_x double precision, new_y double precision)` SECURITY DEFINER
- `public.update_relationship(rel uuid, expected_revision bigint, new_status text, confirmed boolean, new_evidence text)` SECURITY DEFINER
- `public.update_workspace(ws uuid, expected_revision bigint, new_name text, new_description text)` SECURITY DEFINER
