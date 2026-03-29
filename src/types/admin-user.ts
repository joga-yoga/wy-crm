export interface AdminUser {
  id: string
  email: string
  is_active: boolean
  is_verified: boolean
  created_by_admin: boolean
  created_at: string
  updated_at: string
}

export interface AdminUserPayload {
  email: string
  password?: string
  is_active?: boolean
  is_verified?: boolean
}
