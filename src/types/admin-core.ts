export interface AdminEvent {
  id: string
  partner_id: string
  organizer_id?: string
  location_id: string | null
  details_type: 'retreat' | 'workshop' | 'class' | 'course' | null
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

export interface YogaStyle {
  id: string
  name: string
  slug: string
  icon_id: string | null
}

export interface InstructorYogaStyle {
  id: string
  yoga_style_id: string | null
  custom_name: string | null
  custom_icon_id: string | null
  description: string | null
  yoga_style: YogaStyle | null
}

export interface InstructorYogaStyleIn {
  yoga_style_id?: string | null
  custom_name?: string | null
  custom_icon_id?: string | null
  description?: string | null
}

export interface CityItem {
  place_id: string
  name: string
  country: string
}

export interface CertificateItem {
  name: string
  image_id: string | null
}

export interface AdminInstructor {
  id: string
  partner_id: string
  organizer_id?: string
  name: string
  email: string | null
  description: string | null
  short_bio: string | null
  slug: string | null
  image_id: string | null
  languages: string[] | null
  cities: CityItem[] | null
  photo_ids: string[] | null
  certificates: CertificateItem[] | null
  yoga_styles: InstructorYogaStyle[]
  created_by_partner_id: string | null
  claimed_at: string | null
  is_claimed: boolean
  claim_status: 'claimed' | 'invited' | 'invitable' | 'legacy' | null
  created_at: string
  updated_at: string
}

export interface AdminInstructorPayload {
  organizer_id?: string
  partner_id?: string
  name?: string
  email?: string | null
  description?: string | null
  short_bio?: string | null
  slug?: string | null
  image_id?: string | null
  languages?: string[] | null
  cities?: CityItem[] | null
  photo_ids?: string[] | null
  certificates?: CertificateItem[] | null
  yoga_styles?: InstructorYogaStyleIn[] | null
}

export interface AdminInstructorResolveResponse {
  instructor_id: string
  claim_status: 'claimed' | 'invited' | 'invitable' | 'legacy'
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
