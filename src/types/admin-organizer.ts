export interface AdminOrganizer {
  id: string
  user_id: string
  name: string | null
  description: string | null
  image_id: string | null
  phone_number: string | null
  phone_verified: boolean
  google_place_id: string | null
  created_at: string
  updated_at: string
}

export interface AdminOrganizerPayload {
  user_id: string
  name?: string | null
  description?: string | null
  image_id?: string | null
  phone_number?: string | null
  phone_verified?: boolean
  google_place_id?: string | null
}

export interface AdminOrganizerCreateAsAdminPayload {
  email: string
  password: string
  phone_number: string
  name: string
  description?: string | null
}
