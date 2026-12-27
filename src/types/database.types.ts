
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            "activity_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"entity_id": string | null,"event_type": string,"id": string,"metadata": NonNullable<Json>,"organization_id": string,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"event_type": string,"id"?: string,"metadata"?: NonNullable<Json>,"organization_id": string,"workspace_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"event_type"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"organization_id"?: string,"workspace_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_organization_id_workspace_id_fkey"
      columns: ["organization_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"api_versions": {
                  Row: {
                    "api_id": string,"content_hash": string,"created_at": string,"created_by": string,"id": string,"import_metadata": NonNullable<Json>,"normalized_contract": NonNullable<Json>,"openapi_version": string,"organization_id": string,"private_object_path": string | null,"validation_status": string,"version": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "api_id": string,"content_hash": string,"created_at"?: string,"created_by": string,"id"?: string,"import_metadata"?: NonNullable<Json>,"normalized_contract": NonNullable<Json>,"openapi_version": string,"organization_id": string,"private_object_path"?: string | null,"validation_status": string,"version": string,"workspace_id": string
                  }
                  Update: {
                    "api_id"?: string,"content_hash"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"import_metadata"?: NonNullable<Json>,"normalized_contract"?: NonNullable<Json>,"openapi_version"?: string,"organization_id"?: string,"private_object_path"?: string | null,"validation_status"?: string,"version"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "api_versions_organization_id_workspace_id_api_id_fkey"
      columns: ["organization_id","workspace_id","api_id"]
isOneToOne: false
      referencedRelation: "apis"
      referencedColumns: ["organization_id","workspace_id","id"]
    }
                  ]
                },"apis": {
                  Row: {
                    "base_url": string | null,"created_at": string,"environment": string,"id": string,"name": string,"organization_id": string,"provider": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_url"?: string | null,"created_at"?: string,"environment": string,"id"?: string,"name": string,"organization_id": string,"provider": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "base_url"?: string | null,"created_at"?: string,"environment"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"provider"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "apis_organization_id_workspace_id_fkey"
      columns: ["organization_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"comparison_findings": {
                  Row: {
                    "comparison_id": string,"compatibility": string,"endpoint_path": string | null,"explanation": string,"id": string,"location": string,"method": string | null,"new_value": Json | null,"old_value": Json | null,"organization_id": string,"rule_id": string,"severity": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comparison_id": string,"compatibility": string,"endpoint_path"?: string | null,"explanation": string,"id"?: string,"location": string,"method"?: string | null,"new_value"?: Json | null,"old_value"?: Json | null,"organization_id": string,"rule_id": string,"severity": string,"workspace_id": string
                  }
                  Update: {
                    "comparison_id"?: string,"compatibility"?: string,"endpoint_path"?: string | null,"explanation"?: string,"id"?: string,"location"?: string,"method"?: string | null,"new_value"?: Json | null,"old_value"?: Json | null,"organization_id"?: string,"rule_id"?: string,"severity"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comparison_findings_organization_id_workspace_id_compariso_fkey"
      columns: ["organization_id","workspace_id","comparison_id"]
isOneToOne: false
      referencedRelation: "comparisons"
      referencedColumns: ["organization_id","workspace_id","id"]
    }
                  ]
                },"comparisons": {
                  Row: {
                    "api_id": string,"baseline_version_id": string,"candidate_version_id": string,"configuration": NonNullable<Json>,"created_at": string,"created_by": string,"engine_version": string,"id": string,"organization_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "api_id": string,"baseline_version_id": string,"candidate_version_id": string,"configuration"?: NonNullable<Json>,"created_at"?: string,"created_by": string,"engine_version": string,"id"?: string,"organization_id": string,"workspace_id": string
                  }
                  Update: {
                    "api_id"?: string,"baseline_version_id"?: string,"candidate_version_id"?: string,"configuration"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string,"engine_version"?: string,"id"?: string,"organization_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comparisons_organization_id_workspace_id_api_id_baseline_v_fkey"
      columns: ["organization_id","workspace_id","api_id","baseline_version_id"]
isOneToOne: false
      referencedRelation: "api_versions"
      referencedColumns: ["organization_id","workspace_id","api_id","id"]
    },{
      foreignKeyName: "comparisons_organization_id_workspace_id_api_id_candidate__fkey"
      columns: ["organization_id","workspace_id","api_id","candidate_version_id"]
isOneToOne: false
      referencedRelation: "api_versions"
      referencedColumns: ["organization_id","workspace_id","api_id","id"]
    }
                  ]
                },"components": {
                  Row: {
                    "api_id": string | null,"created_at": string,"criticality": string,"description": string,"endpoint_path": string | null,"environment": string | null,"id": string,"method": string | null,"name": string,"organization_id": string,"owner_label": string | null,"position_x": number | null,"position_y": number | null,"revision": number,"type": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "api_id"?: string | null,"created_at"?: string,"criticality"?: string,"description"?: string,"endpoint_path"?: string | null,"environment"?: string | null,"id"?: string,"method"?: string | null,"name": string,"organization_id": string,"owner_label"?: string | null,"position_x"?: number | null,"position_y"?: number | null,"revision"?: number,"type": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "api_id"?: string | null,"created_at"?: string,"criticality"?: string,"description"?: string,"endpoint_path"?: string | null,"environment"?: string | null,"id"?: string,"method"?: string | null,"name"?: string,"organization_id"?: string,"owner_label"?: string | null,"position_x"?: number | null,"position_y"?: number | null,"revision"?: number,"type"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "components_organization_id_workspace_id_api_id_fkey"
      columns: ["organization_id","workspace_id","api_id"]
isOneToOne: false
      referencedRelation: "apis"
      referencedColumns: ["organization_id","workspace_id","id"]
    },{
      foreignKeyName: "components_organization_id_workspace_id_fkey"
      columns: ["organization_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"dependency_relationships": {
                  Row: {
                    "confidence": string | null,"created_at": string,"evidence": string,"evidence_status": string,"id": string,"organization_id": string,"relationship": string,"revision": number,"source_id": string,"target_id": string,"updated_at": string,"user_confirmed": boolean,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence"?: string | null,"created_at"?: string,"evidence"?: string,"evidence_status": string,"id"?: string,"organization_id": string,"relationship": string,"revision"?: number,"source_id": string,"target_id": string,"updated_at"?: string,"user_confirmed"?: boolean,"workspace_id": string
                  }
                  Update: {
                    "confidence"?: string | null,"created_at"?: string,"evidence"?: string,"evidence_status"?: string,"id"?: string,"organization_id"?: string,"relationship"?: string,"revision"?: number,"source_id"?: string,"target_id"?: string,"updated_at"?: string,"user_confirmed"?: boolean,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dependency_relationships_organization_id_workspace_id_sour_fkey"
      columns: ["organization_id","workspace_id","source_id"]
isOneToOne: false
      referencedRelation: "components"
      referencedColumns: ["organization_id","workspace_id","id"]
    },{
      foreignKeyName: "dependency_relationships_organization_id_workspace_id_targ_fkey"
      columns: ["organization_id","workspace_id","target_id"]
isOneToOne: false
      referencedRelation: "components"
      referencedColumns: ["organization_id","workspace_id","id"]
    }
                  ]
                },"field_dependencies": {
                  Row: {
                    "api_id": string,"created_at": string,"direction": string,"endpoint_path": string,"id": string,"media_type": string | null,"method": string,"organization_id": string,"pointer": string,"relationship_id": string,"response_status": string | null,"version_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "api_id": string,"created_at"?: string,"direction": string,"endpoint_path": string,"id"?: string,"media_type"?: string | null,"method": string,"organization_id": string,"pointer": string,"relationship_id": string,"response_status"?: string | null,"version_id": string,"workspace_id": string
                  }
                  Update: {
                    "api_id"?: string,"created_at"?: string,"direction"?: string,"endpoint_path"?: string,"id"?: string,"media_type"?: string | null,"method"?: string,"organization_id"?: string,"pointer"?: string,"relationship_id"?: string,"response_status"?: string | null,"version_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "field_dependencies_organization_id_workspace_id_api_id_ver_fkey"
      columns: ["organization_id","workspace_id","api_id","version_id"]
isOneToOne: false
      referencedRelation: "api_versions"
      referencedColumns: ["organization_id","workspace_id","api_id","id"]
    },{
      foreignKeyName: "field_dependencies_organization_id_workspace_id_relationsh_fkey"
      columns: ["organization_id","workspace_id","relationship_id"]
isOneToOne: false
      referencedRelation: "dependency_relationships"
      referencedColumns: ["organization_id","workspace_id","id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string,"organization_id": string,"revoked_at": string | null,"role": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at": string,"id"?: string,"invited_by": string,"organization_id": string,"revoked_at"?: string | null,"role": string,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string,"organization_id"?: string,"revoked_at"?: string | null,"role"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_members": {
                  Row: {
                    "created_at": string,"organization_id": string,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"organization_id": string,"role": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"organization_id"?: string,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_members_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"name": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"name": string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"name"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"display_name": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"regression_test_cases": {
                  Row: {
                    "assertion": Json | null,"comparison_id": string,"created_at": string,"finding_id": string,"fixture": Json | null,"generation_status": string,"id": string,"limitations": NonNullable<Json>,"organization_id": string,"plan_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assertion"?: Json | null,"comparison_id": string,"created_at"?: string,"finding_id": string,"fixture"?: Json | null,"generation_status": string,"id"?: string,"limitations"?: NonNullable<Json>,"organization_id": string,"plan_id": string,"workspace_id": string
                  }
                  Update: {
                    "assertion"?: Json | null,"comparison_id"?: string,"created_at"?: string,"finding_id"?: string,"fixture"?: Json | null,"generation_status"?: string,"id"?: string,"limitations"?: NonNullable<Json>,"organization_id"?: string,"plan_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "regression_test_cases_organization_id_workspace_id_compari_fkey"
      columns: ["organization_id","workspace_id","comparison_id","finding_id"]
isOneToOne: false
      referencedRelation: "comparison_findings"
      referencedColumns: ["organization_id","workspace_id","comparison_id","id"]
    },{
      foreignKeyName: "regression_test_cases_organization_id_workspace_id_plan_id_fkey"
      columns: ["organization_id","workspace_id","plan_id","comparison_id"]
isOneToOne: false
      referencedRelation: "regression_test_plans"
      referencedColumns: ["organization_id","workspace_id","id","comparison_id"]
    }
                  ]
                },"regression_test_plans": {
                  Row: {
                    "comparison_id": string,"created_at": string,"created_by": string,"generator_version": string,"id": string,"metadata": NonNullable<Json>,"organization_id": string,"source_snapshot": NonNullable<Json>,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comparison_id": string,"created_at"?: string,"created_by": string,"generator_version": string,"id"?: string,"metadata"?: NonNullable<Json>,"organization_id": string,"source_snapshot"?: NonNullable<Json>,"workspace_id": string
                  }
                  Update: {
                    "comparison_id"?: string,"created_at"?: string,"created_by"?: string,"generator_version"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"organization_id"?: string,"source_snapshot"?: NonNullable<Json>,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "regression_test_plans_organization_id_workspace_id_compari_fkey"
      columns: ["organization_id","workspace_id","comparison_id"]
isOneToOne: false
      referencedRelation: "comparisons"
      referencedColumns: ["organization_id","workspace_id","id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"created_by": string,"description": string,"id": string,"name": string,"organization_id": string,"revision": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"description"?: string,"id"?: string,"name": string,"organization_id": string,"revision"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"description"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"revision"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspaces_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "hash_value": string }; Returns: string
                           },
"create_invitation":
{ Args: { "expiry": string,"hash_value": string,"invited_email": string,"invited_role": string,"org": string }; Returns: string
                           },
"create_organization":
{ Args: { "org_name": string,"org_slug": string }; Returns: string
                           },
"revoke_invitation":
{ Args: { "inv_id": string }; Returns: undefined
                           },
"set_organization_member":
{ Args: { "new_role": string,"org": string,"target": string }; Returns: undefined
                           },
"transfer_organization_ownership":
{ Args: { "org": string,"target": string }; Returns: undefined
                           },
"update_component":
{ Args: { "component": string,"expected_revision": number,"new_description": string,"new_name": string,"new_x": number,"new_y": number }; Returns: number
                           },
"update_relationship":
{ Args: { "confirmed": boolean,"expected_revision": number,"new_evidence": string,"new_status": string,"rel": string }; Returns: number
                           },
"update_workspace":
{ Args: { "expected_revision": number,"new_description": string,"new_name": string,"ws": string }; Returns: number
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {

          }
        }
} as const
