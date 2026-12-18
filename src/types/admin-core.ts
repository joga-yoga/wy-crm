export interface AdminEvent {
  id: string
  partner_id: string | null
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
  partner_id: string | null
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
  partner_id: string | null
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

export type InquiryKind = 'reservation' | 'question'
export type InquiryStatus = 'open' | 'handled'

export interface InquiryAuthor {
  id: string
  email: string
}

export interface AdminInquiry {
  id: string
  kind: InquiryKind
  status: InquiryStatus
  message: string | null
  preferred_contact: string | null
  event_id: string | null
  event_title: string | null
  event_type: string | null
  event_start_date: string | null
  event_end_date: string | null
  instructor_id: string | null
  studio_id: string | null
  author: InquiryAuthor | null
  source_label: string | null
  is_read: boolean
  handled_at: string | null
  handled_by_label: string | null
  created_at: string
}

export interface AdminInquiryCreatePayload {
  event_id?: string | null
  instructor_id?: string | null
  studio_id?: string | null
  user_id?: string | null
  email?: string | null
  kind?: InquiryKind
  preferred_contact?: string | null
  message?: string | null
}

export interface AdminInquiryUpdatePayload {
  preferred_contact?: string | null
  message?: string | null
  status?: InquiryStatus
}

export interface CRMMe {
  id: string
  email: string
  role: 'SUPERADMIN' | 'EDITOR' | 'SUPPORT'
  is_active: boolean
}
