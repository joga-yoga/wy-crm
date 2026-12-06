import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  asText,
  changeOffer,
  offerFields,
  offerFlags,
  type OfferDraft,
  type PricingValues,
} from './pricing-form'

type Props = {
  value: PricingValues
  onChange?: (value: PricingValues) => void
}

export function ListingPricing({ value, onChange }: Props) {
  const updateOffer = (id: string, next: OfferDraft) => {
    onChange?.({
      ...value,
      offers: value.offers.map((offer) => (offer.id === id ? next : offer)),
    })
  }

  return (
    <section className='space-y-4 rounded-md border p-4' aria-label='Pricing'>
      <div>
        <h3 className='font-semibold'>Pricing</h3>
        {!onChange ? (
          <p className='text-sm text-muted-foreground'>Read-only</p>
        ) : null}
      </div>
      {onChange ? (
        <div className='grid gap-3 sm:grid-cols-2'>
          <label className='grid gap-1 text-sm'>
            Drop-in price
            <Input
              inputMode='decimal'
              value={value.dropIn}
              onChange={(event) =>
                onChange({ ...value, dropIn: event.target.value })
              }
            />
          </label>
          <label className='grid gap-1 text-sm'>
            Drop-in currency
            <Input
              value={value.currency}
              onChange={(event) =>
                onChange({ ...value, currency: event.target.value })
              }
            />
          </label>
        </div>
      ) : (
        <p className='text-sm'>
          <span className='text-muted-foreground'>Drop-in price </span>
          {value.dropIn === ''
            ? 'Unknown'
            : [value.dropIn, value.currency].filter(Boolean).join(' ')}
        </p>
      )}

      {value.offers.length === 0 ? (
        <p className='text-sm text-muted-foreground'>No price offers.</p>
      ) : null}

      <ul className='space-y-3'>
        {value.offers.map((offer, index) => (
          <li key={offer.id} className='rounded-md border p-3'>
            {onChange ? (
              <fieldset className='min-w-0 space-y-3'>
                <legend className='px-1 text-sm font-medium'>
                  Offer {index + 1}
                </legend>
                <div className='grid gap-3 sm:grid-cols-2'>
                  {offerFields.map((field) => {
                    const value = asText(
                      offer.changes[field.key] ?? offer.source[field.key]
                    )
                    const update = (text: string) =>
                      updateOffer(offer.id, changeOffer(offer, field.key, text))
                    return (
                      <label key={field.key} className='grid gap-1 text-sm'>
                        {field.label}
                        {'options' in field ? (
                          <select
                            className='h-9 rounded-md border border-input bg-background px-2'
                            value={value}
                            onChange={(event) => update(event.target.value)}
                          >
                            <option value=''>Unspecified</option>
                            {value &&
                            !field.options.some(([key]) => key === value) ? (
                              <option value={value}>{value}</option>
                            ) : null}
                            {field.options.map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))}
                          </select>
                        ) : [
                            'activation',
                            'conditions',
                            'restrictions',
                            'description',
                          ].includes(field.key) ? (
                          <Textarea
                            value={value}
                            onChange={(event) => update(event.target.value)}
                          />
                        ) : (
                          <Input
                            value={value}
                            inputMode={
                              'format' in field && field.format === 'decimal'
                                ? 'decimal'
                                : 'format' in field &&
                                    field.format === 'integer'
                                  ? 'numeric'
                                  : undefined
                            }
                            onChange={(event) => update(event.target.value)}
                          />
                        )}
                      </label>
                    )
                  })}
                </div>
                <div className='flex flex-wrap gap-3'>
                  {offerFlags.map(({ key, label }) => (
                    <label
                      key={key}
                      className='flex items-center gap-2 text-sm'
                    >
                      <Checkbox
                        checked={
                          (offer.changes[key] ?? offer.source[key]) === true
                        }
                        onCheckedChange={(checked) =>
                          updateOffer(
                            offer.id,
                            changeOffer(offer, key, checked === true)
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  aria-label={`Remove offer ${index + 1}`}
                  onClick={() =>
                    onChange({
                      ...value,
                      offers: value.offers.filter(({ id }) => id !== offer.id),
                    })
                  }
                >
                  <Trash2 /> Remove offer
                </Button>
              </fieldset>
            ) : (
              <OfferSummary offer={offer.source} />
            )}
          </li>
        ))}
      </ul>
      {onChange ? (
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={() =>
            onChange({
              ...value,
              offers: [
                ...value.offers,
                { id: crypto.randomUUID(), source: {}, changes: {} },
              ],
            })
          }
        >
          <Plus /> Add offer
        </Button>
      ) : null}
    </section>
  )
}

function OfferSummary({ offer }: { offer: OfferDraft['source'] }) {
  const flags = offerFlags.filter(({ key }) => offer[key] === true)
  const amount = asText(offer.amount)
  const currency = asText(offer.currency)
  const price = [amount, currency].filter(Boolean).join(' ')
  const priceText = asText(offer.price_text)
  return (
    <div className='space-y-2 text-sm break-words'>
      <div>
        <h4 className='font-medium'>{asText(offer.name) || 'Unnamed offer'}</h4>
        <p className='whitespace-pre-line'>
          {priceText || (amount ? price : 'Price unknown')}
          {priceText && amount && priceText !== price ? ` (${price})` : ''}
        </p>
      </div>
      <dl className='space-y-1'>
        {offerFields.map((field) => {
          if (['name', 'amount', 'currency', 'price_text'].includes(field.key))
            return null
          const value = asText(offer[field.key])
          if (!value) return null
          const label =
            'options' in field
              ? (field.options.find(([key]) => key === value)?.[1] ?? value)
              : value
          return (
            <div key={field.key} className='flex gap-2'>
              <dt className='text-muted-foreground'>{field.label}</dt>
              <dd className='min-w-0 whitespace-pre-line'>{label}</dd>
            </div>
          )
        })}
      </dl>
      {flags.length ? (
        <p>{flags.map(({ label }) => label).join(' · ')}</p>
      ) : null}
    </div>
  )
}
