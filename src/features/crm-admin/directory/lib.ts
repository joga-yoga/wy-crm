import { isAxiosError } from 'axios'
import type { DirectoryListingState } from '@/types/admin-directory'

/** Where "open public page" links point. Overridable for staging. */
export const PUBLIC_SITE_URL =
  (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined) ??
  'https://joga.yoga'

export const DIRECTORY_LISTINGS_KEY = ['directory-listings'] as const
export const DIRECTORY_CITIES_KEY = ['directory-cities'] as const
export const DIRECTORY_CATEGORIES_KEY = ['directory-categories'] as const
export const DIRECTORY_REMOVAL_REQUESTS_KEY = [
  'directory-removal-requests',
] as const

export const directoryListingKey = (externalId: string) =>
  ['directory-listing', externalId] as const

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

export const STATE_META: Record<
  DirectoryListingState,
  { label: string; hint: string; variant: BadgeVariant }
> = {
  live: {
    label: 'Live',
    hint: 'Has its own public page and a card on its city page.',
    variant: 'default',
  },
  claimed: {
    label: 'Claimed',
    hint: 'A partner manages this studio. The source details and pricing are read-only.',
    variant: 'secondary',
  },
  suppressed: {
    label: 'Suppressed',
    hint: 'Hidden everywhere — somebody asked for it to be removed. Turn suppression off to bring it back.',
    variant: 'destructive',
  },
  no_category: {
    label: 'No category',
    hint: 'Hidden: it has no yoga style, pilates, meditation or breathwork category. Add one to publish it.',
    variant: 'outline',
  },
  no_slug: {
    label: 'No URL',
    hint: 'Hidden until the next import assigns it a URL, or set a slug below.',
    variant: 'outline',
  },
  short_description: {
    label: 'Short description',
    hint: 'Shown as a card without its own page — the description is below the minimum length.',
    variant: 'outline',
  },
}

export const CATEGORY_KIND_LABELS: Record<string, string> = {
  yoga_style: 'Yoga styles',
  pilates: 'Pilates',
  meditation: 'Meditation',
  breathwork: 'Breathwork',
  activity: 'Other activities',
}

export const FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  description: 'Description',
  city: 'City',
  city_slug: 'City URL',
  address: 'Address',
  district: 'District',
  phone: 'Phone',
  email: 'Email',
  website: 'Website',
  drop_in_price: 'Drop-in price',
  currency: 'Currency',
  pricing: 'Pricing offers',
  categories: 'Categories',
}

export function apiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong'
): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg)
  }
  return fallback
}

export function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
