export type Kind = 'workshop' | 'retreat' | 'course'
export interface Lead {
  url: string
  title: string | null
  place: string | null
  kind: Kind | null
  literal_date: string | null
  start: string | null
  cancelled: boolean
  uncertain_branch: boolean
  group: 'upcoming' | 'review' | 'archive'
  quote: string
}
export interface Discovery {
  items: Lead[]
  partial: boolean
}
export interface Source {
  edition?: Lead
  mixedPage?: boolean
  kind: Kind
  url: string
  passage: string
  cancelled?: boolean
}
export interface Session {
  start_time?: string
  end_time?: string
}
export interface Block {
  start_date?: string
  end_date?: string
  description?: string
}
export interface Module {
  title: string
  hours?: number
  description?: string
}
export interface Certificate {
  type: 'recognized' | 'school' | 'other'
  designation?: string
  name?: string
}

interface Common {
  title?: string
  description?: string
  price?: number
  deposit_amount?: number
  currency?: string
  payment_terms?: string
  cancellation_policy?: string
  important_info?: string
  balance_payment_methods?: string[]
  program?: Block[]
}
interface Format {
  is_online?: boolean
  is_onsite?: boolean
  goals?: string[]
}
export interface Workshop extends Common, Format {
  kind: 'workshop'
  language?: string
  occurrences?: Session[]
}
export interface Retreat extends Common {
  kind: 'retreat'
  language?: string
  skill_level?: string[]
  start_date?: string
  end_date?: string
  main_attractions?: string[]
  price_includes?: string[]
  price_excludes?: string[]
  paid_attractions?: string[]
  accommodation_description?: string
  guest_welcome_description?: string
  food_description?: string
}
export interface Course extends Common, Format {
  kind: 'course'
  is_teacher_training?: boolean
  skill_level?: string
  prerequisites?: string
  training_hours?: number
  modules?: Module[]
  certification?: Certificate
  enrollment_closes?: string
  start_date?: string
  end_date?: string
  includes?: string[]
}
export type Facts = Workshop | Retreat | Course
export interface Prepared {
  values: Omit<Workshop, 'kind'> | Omit<Course, 'kind'> | Omit<Retreat, 'kind'>
  location_title?: string | null
  location_city?: string | null
}
export interface Venue {
  id?: string
  title: string
  address_line1: string
  city: string
  country?: string
  state_province?: string | null
  country_code?: string
  postal_code?: string
  latitude?: number | null
  longitude?: number | null
  google_place_id?: string | null
}
export interface LibraryPhoto {
  id: string
  name: string
  category: 'course' | 'retreat'
  pick: boolean
  inspect: boolean
  workshop: boolean
  digest: string
  source_digest: string
}
export interface Photo {
  digest: string
  source_digest?: string
  file?: File
  id?: string
  url?: string
}
export interface Teacher {
  id?: string
  name: string
  short_bio?: string
  description?: string
  portrait?: Photo
  slug?: string
}
export interface Work {
  prepared?: boolean
  event_id?: string
  revision?: string
  request_id: string
  source: Source
  facts: Facts
  teacher: Teacher
  venue: Venue
  gallery: Photo[]
  local_time?: string
  timezone: string
}

export interface Published {
  is_sold_out?: boolean
  can_send_email?: boolean
  replayed?: boolean
  id: string
  title: string
  kind: Kind
  start: string
  public: boolean
  path: string | null
  revision: string
}
export interface Preview {
  view: {
    name: string
    slug: string
    city: string
    address: string
    start: string
    teacher: Teacher
    venue: Venue | null
    data: { facts: Facts }
  }
  related: Published[]
  token: string
}
