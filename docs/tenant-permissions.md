# Tenant permissions

All members can read all workspaces in their organization. There is no workspace-specific sharing in this version.

| Operation | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| Read organization and workspace data | Yes | Yes | Yes | Yes |
| Create/update/delete workspace | Yes | Yes | No | No |
| Create/update APIs, manage graph | Yes | Yes | Yes | No |
| Create versions, comparisons, plans | Yes | Yes | Yes | No |
| Manage member/viewer membership | Yes | Yes | No | No |
| Manage administrators | Yes | No | No | No |
| Transfer ownership or delete organization | Yes | No | No | No |
| Read activity | Yes | Yes | Yes | Yes |

Owners and admins manage invitations within the same role limits. Membership mutation is RPC-only. Users cannot change their own role through ordinary membership management. Ownership transfer requires an existing member and atomically promotes the target and demotes the caller.

## Policy inventory

- Profiles allow self SELECT, INSERT and UPDATE.
- Organizations allow member SELECT and owner UPDATE/DELETE. Creation uses an RPC.
- Memberships allow member SELECT. Invitations allow owner/admin SELECT without the token hash. Mutations use RPCs.
- Workspaces allow member SELECT, owner/admin INSERT/DELETE and revision-checked updates through an RPC.
- APIs allow member SELECT and owner/admin/member INSERT/UPDATE. Direct deletion is denied.
- Components and relationships allow member SELECT and writer INSERT/DELETE. Revision-checked RPCs handle updates.
- Field registrations allow member SELECT and writer INSERT/DELETE.
- Versions, comparisons, findings, plans and cases allow member SELECT and writer INSERT only.
- Activity allows member SELECT only. Triggers create events.

Here, a writer means owner, admin or member. RLS filters rows; SQL grants independently deny unsupported operations. Deleting an organization or workspace cascades historical records. Require explicit user confirmation before exposing those operations in the application.

The [live catalog inventory](database-inventory.md) lists the exact policy names and expressions. The local pgTAP suite verifies RLS and anonymous grants for all 15 tables. Auth and Data API checks also verify user-scoped access and revocation. Workspace boundaries are enforced through composite keys rather than separate workspace membership.
