export interface AdminEvent {
  id: string
  partner_id: string
  organizer_id?: string
  location_id: string | null
  details_type: 'retreat' | 'workshop' | null
  title: string
  slug: string | null
  description: string | null
  start_date: string | null
  end_date: string | null
  is_public: boolean
  price: number | null
  currency: string | null
  language: string | null
  created_at: string
  updated_at: string
}

export interface AdminEventPayload {
  organizer_id?: string
  partner_id?: string
  location_id?: string | null
  title?: string
  slug?: string | null
  description?: string | null
  start_date?: string | null
  end_date?: string | null
  is_public?: boolean
  price?: number | null
  currency?: string | null
  language?: string | null
  instructor_ids?: string[]
}

export interface AdminInstructor {
  id: string
  partner_id: string
  organizer_id?: string
  name: string
  bio: string | null
  image_id: string | null
  created_at: string
  updated_at: string
}

export interface AdminInstructorPayload {
  organizer_id?: string
  partner_id?: string
  name?: string
  bio?: string | null
  image_id?: string | null
}

export interface AdminLocation {
  id: string
  partner_id: string
  organizer_id?: string
  title: string | null
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state_province: string | null
  postal_code: string | null
  country: string | null
  country_code: string | null
  latitude: number | null
  longitude: number | null
  google_place_id: string | null
  created_at: string
  updated_at: string
}

export interface AdminLocationPayload {
  organizer_id?: string
  partner_id?: string
  title?: string | null
  address_line1?: string | null
  address_line2?: string | null
  city?: string | null
  state_province?: string | null
  postal_code?: string | null
  country?: string | null
  country_code?: string | null
  latitude?: number | null
  longitude?: number | null
  google_place_id?: string | null
}

export interface AdminOrder {
  id: string
  event_id: string
  partner_id: string
  organizer_id?: string
  email: string
  customer_name: string | null
  preferred_contact: string | null
  customer_note: string | null
  type: string | null
  created_at: string
  updated_at: string
}

export interface AdminOrderPayload {
  event_id?: string
  email?: string
  customer_name?: string | null
  preferred_contact?: string | null
  customer_note?: string | null
}

export interface CRMMe {
  id: string
  email: string
  role: 'SUPERADMIN' | 'EDITOR' | 'SUPPORT'
  is_active: boolean
}
