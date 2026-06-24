export interface AdminStudioRoom {
  id: string
  studio_id: string
  name: string
}

export interface AdminStudioPass {
  id: string
  studio_id: string
  name: string
  price: number
  currency: string | null
  description: string | null
  photo: string | null
  duration_days: number | null
  session_count: number | null
}

export interface AdminSportCard {
  id: string
  name: string
  slug: string
  photo: string | null
  description: string | null
}

export interface AdminStudioSportCard {
  id: string
  studio_id: string
  sport_card_id: string | null
  name: string | null
  photo: string | null
  description: string | null
  fee: number | null
  sport_card: AdminSportCard | null
}

export interface AdminAmenity {
  id: string
  name: string
  slug: string
  icon_id: string | null
}

export interface AdminStudioPartnerLink {
  partner_id: string
  is_owner: boolean
  created_at: string
}

export interface AdminStudioInstructorLink {
  instructor_id: string
  created_at: string
}

export interface AdminStudio {
  id: string
  name: string
  slug: string | null
  description: string | null
  address: string | null
  image_id: string | null
  image_ids: string[] | null
  drop_in_price: number | null
  currency: string | null
  accepts_sport_cards: boolean | null
  status: 'stub' | 'claimed' | 'archived' | string
  created_by_partner_id: string | null
  claimed_at: string | null
  owner_partner_id: string | null
  pending_claim_invitation_count: number
  rooms: AdminStudioRoom[]
  passes: AdminStudioPass[]
  sport_card_acceptances: AdminStudioSportCard[]
  partner_links: AdminStudioPartnerLink[]
  instructor_links: AdminStudioInstructorLink[]
  amenity_ids: string[]
  yoga_style_ids: string[]
  created_at: string
  updated_at: string
}

export interface AdminStudioPayload {
  owner_partner_id?: string | null
  name?: string
  slug?: string | null
  description?: string | null
  address?: string | null
  image_id?: string | null
  image_ids?: string[] | null
  drop_in_price?: number | null
  currency?: string | null
  accepts_sport_cards?: boolean | null
}

export interface AdminSportCardPayload {
  name?: string
  slug?: string | null
  photo?: string | null
  description?: string | null
}

export interface AdminAmenityPayload {
  name?: string
  slug?: string | null
  icon_id?: string | null
}
