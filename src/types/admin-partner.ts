export interface AdminPartner {
  id: string
  user_id: string
  user_name: string | null
  user_image_id: string | null
  phone_number: string | null
  phone_verified: boolean
  created_at: string
  updated_at: string
}

export interface AdminPartnerPayload {
  user_id: string
  name?: string | null
  image_id?: string | null
}

export interface AdminPartnerCreateAsAdminPayload {
  email: string
  password: string
  phone_number: string
  name: string
}
