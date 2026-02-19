export enum UserRole {
  SUPERADMIN = 'SUPERADMIN',
  EDITOR = 'EDITOR',
  SUPPORT = 'SUPPORT',
}

export interface CRMUser {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  created_at?: string
}
