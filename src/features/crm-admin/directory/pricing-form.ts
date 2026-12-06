import { z } from 'zod'
import type {
  DirectoryListingDetail,
  DirectoryListingPricingUpdate,
} from '@/types/admin-directory'

export const offerFields = [
  { key: 'name', label: 'Name' },
  {
    key: 'kind',
    label: 'Type',
    options: [
      ['single_entry', 'Single entry'],
      ['class_pass', 'Class pass'],
      ['other', 'Other'],
    ],
  },
  { key: 'amount', label: 'Amount', format: 'decimal' },
  { key: 'currency', label: 'Currency', format: 'currency' },
  { key: 'price_text', label: 'Price as written' },
  { key: 'visit_limit', label: 'Visits', format: 'integer' },
  { key: 'validity_amount', label: 'Validity', format: 'integer' },
  {
    key: 'validity_unit',
    label: 'Validity unit',
    options: [
      ['day', 'Days'],
      ['week', 'Weeks'],
      ['month', 'Months'],
    ],
  },
  { key: 'category', label: 'Category' },
  { key: 'activation', label: 'Activation' },
  { key: 'conditions', label: 'Conditions' },
  { key: 'restrictions', label: 'Restrictions' },
  { key: 'description', label: 'Description' },
] as const

export const offerFlags = [
  { key: 'single_entry', label: 'Single entry' },
  { key: 'unlimited', label: 'Unlimited visits' },
  { key: 'trial_offer', label: 'Trial offer' },
  { key: 'new_customer_only', label: 'New customers only' },
] as const

type OfferField = (typeof offerFields)[number]
type OfferFlag = (typeof offerFlags)[number]['key']
type Offer = Record<string, unknown>

const DECIMAL = /^\d+(?:[.,]\d{1,2})?$/
const INTEGER = /^[1-9]\d*$/
const CURRENCY = /^[a-zA-Z]{3}$/

export const pricingSchema = z.object({
  dropIn: z.string(),
  currency: z.string(),
  offers: z.array(
    z.object({
      id: z.string(),
      source: z.record(z.string(), z.unknown()),
      changes: z.record(z.string(), z.union([z.string(), z.boolean()])),
    })
  ),
})

export type PricingValues = z.infer<typeof pricingSchema>
export type OfferDraft = PricingValues['offers'][number]

export function pricingValues(listing: DirectoryListingDetail): PricingValues {
  return {
    dropIn: listing.drop_in_price ?? '',
    currency: listing.currency ?? '',
    offers: listing.pricing.map((source, index) => ({
      id: String(index),
      source,
      changes: {},
    })),
  }
}

export function asText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number')
    return String(value)
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string').join('\n')
  }
  return ''
}

export function changeOffer(
  offer: OfferDraft,
  key: OfferField['key'] | OfferFlag,
  value: string | boolean
): OfferDraft {
  const changes = { ...offer.changes }
  const original =
    typeof value === 'boolean'
      ? offer.source[key] === true
      : asText(offer.source[key])
  if (original === value) delete changes[key]
  else changes[key] = value
  return { ...offer, changes }
}

function normalizedText(value: string) {
  return value.trim() || null
}

function serializeOffer(draft: OfferDraft): Offer {
  const offer = { ...draft.source }
  for (const field of offerFields) {
    const changed = draft.changes[field.key]
    if (typeof changed !== 'string') continue

    let value: string | number | null = normalizedText(changed)
    if (value !== null && 'format' in field) {
      switch (field.format) {
        case 'decimal':
          if (
            !DECIMAL.test(value) ||
            !Number.isFinite(Number(value.replace(',', '.')))
          ) {
            throw new Error(
              'Use a non-negative price with up to two decimal places.'
            )
          }
          value = Number(value.replace(',', '.'))
          break
        case 'integer':
          if (!INTEGER.test(value) || !Number.isSafeInteger(Number(value))) {
            throw new Error(`${field.label} must be a positive whole number.`)
          }
          value = Number(value)
          break
        case 'currency':
          if (!CURRENCY.test(value))
            throw new Error('Use a three-letter currency code.')
          value = value.toUpperCase()
          break
      }
    }
    offer[field.key] = value
  }
  for (const flag of offerFlags) {
    if (flag.key in draft.changes) offer[flag.key] = draft.changes[flag.key]
  }
  // Conditions imported as a list retain that shape when they are edited.
  for (const key of [
    'activation',
    'conditions',
    'restrictions',
    'description',
  ]) {
    if (key in draft.changes && Array.isArray(draft.source[key])) {
      offer[key] = asText(offer[key])
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    }
  }
  return offer
}

export function pricingPayload(
  values: PricingValues,
  initial: PricingValues
): DirectoryListingPricingUpdate {
  const dropIn = values.dropIn.trim().replace(',', '.')
  if (
    values.dropIn !== initial.dropIn &&
    dropIn &&
    (!DECIMAL.test(dropIn) ||
      !Number.isFinite(Number(dropIn)) ||
      Number(dropIn) <= 0)
  ) {
    throw new Error('Enter a positive drop-in price or leave it blank.')
  }
  const currency = values.currency.trim().toUpperCase()
  if (
    values.currency !== initial.currency &&
    currency &&
    !CURRENCY.test(currency)
  ) {
    throw new Error('Use a three-letter currency code.')
  }
  return {
    drop_in_price:
      values.dropIn === initial.dropIn
        ? initial.dropIn || null
        : dropIn || null,
    currency:
      values.currency === initial.currency
        ? initial.currency || null
        : currency || null,
    pricing: values.offers.map(serializeOffer),
  }
}
