// Aligned with wy-backend `app/crm/schemas/directory.py`.

export type DirectoryListingState =
  | 'live'
  | 'claimed'
  | 'suppressed'
  | 'no_category'
  | 'no_slug'
  | 'short_description'

export type DirectoryStateFilter =
  | 'all'
  | 'live'
  | 'hidden'
  | 'suppressed'
  | 'no_category'
  | 'claimed'
  | 'edited'

export type DirectoryRemovalStatus = 'pending' | 'granted' | 'declined'

/** Source-owned fields the CRM may correct. Editing one pins it against re-import. */
export type DirectoryEditableField =
  | 'name'
  | 'description'
  | 'city'
  | 'address'
  | 'district'
  | 'phone'
  | 'email'
  | 'website'
  | 'categories'

export interface DirectoryCategory {
  slug: string
  name: string
  kind: string
}

export interface DirectoryCategoryOption extends DirectoryCategory {
  listings: number
  publishable: boolean
}

export interface DirectoryClaimedStudio {
  id: string
  name: string
  slug: string | null
  is_listed: boolean
  is_published: boolean
}

export interface DirectoryListing {
  external_id: string
  slug: string | null
  name: string
  description: string | null
  city: string | null
  city_slug: string | null
  address: string | null
  district: string | null
  phone: string | null
  email: string | null
  website: string | null
  google_cid: string | null
  categories: DirectoryCategory[]
  drop_in_price: string | null
  currency: string | null
  is_suppressed: boolean
  edited_fields: string[]
  first_seen_at: string | null
  last_seen_at: string | null
  state: DirectoryListingState
  has_page: boolean
  offer_eligible: boolean
  city_published: boolean
  claimed_studio: DirectoryClaimedStudio | null
  pending_removal_requests: number
}

export interface DirectoryListingPricingUpdate {
  drop_in_price: string | null
  currency: string | null
  pricing: Record<string, unknown>[]
}

export interface DirectoryListingDetail extends DirectoryListing {
  pricing: DirectoryListingPricingUpdate['pricing']
  can_edit_pricing?: boolean
}

export interface DirectoryListingPage {
  items: DirectoryListing[]
  total: number
  limit: number
  offset: number
}

export interface DirectoryListingsParams {
  q?: string
  city_slug?: string
  state?: DirectoryStateFilter
  limit?: number
  offset?: number
}

/** The listings page's URL search params. */
export interface DirectoryListingsSearch {
  q?: string
  city?: string
  state?: DirectoryStateFilter
  page?: number
}

export interface DirectoryListingUpdatePayload extends Partial<DirectoryListingPricingUpdate> {
  name?: string
  description?: string | null
  city?: string
  address?: string | null
  district?: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  categories?: { slug: string; kind: string }[]
  slug?: string
  is_suppressed?: boolean
  reset_fields?: DirectoryEditableField[]
}

export interface DirectoryCity {
  slug: string
  name: string
  locative: string | null
  listings: number
  visible: number
  with_page: number
  is_published: boolean
}

export interface DirectoryCityUpdatePayload {
  name?: string
  locative?: string | null
}

export interface DirectoryRemovalRequest {
  id: string
  external_id: string
  studio_name: string | null
  email: string | null
  contact_info: string | null
  message: string
  status: DirectoryRemovalStatus
  created_at: string
  updated_at: string | null
  listing_slug: string | null
  listing_is_suppressed: boolean | null
}

export interface DirectoryOrganizer {
  request_id: string
  kind: 'school' | 'teacher' | 'ayurveda'
  name: string
  city: string
  description: string
  website: string | null
  phone: string | null
  email: string | null
  address: string | null
  categories: Pick<DirectoryCategory, 'kind' | 'slug'>[]
}
export interface OrganizerCheck {
  external_id: string
  slug: string
  matches: { external_id: string | null; name: string; reason: string }[]
}
