export function authorizedOrganizations(
  members: { organization_id: string; role: string }[],
  orgs: { id: string; name: string }[],
  workspaces: { id: string; name: string; description: string; organization_id: string }[],
) {
  const roles = new Map(members.map(m=>[m.organization_id,m.role]));
  return orgs.filter(o=>roles.has(o.id)).map(o=>({
    ...o, role: roles.get(o.id) || "member",
    workspaces: workspaces.filter(w=>w.organization_id === o.id),
  }));
}
