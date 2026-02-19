export function hasSuperadminRole(roles: string[] | undefined | null) {
  return Boolean(roles?.includes('SUPERADMIN'))
}
