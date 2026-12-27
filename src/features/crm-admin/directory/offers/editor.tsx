import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { offerOptions } from '@/services/api'
import type { DirectoryListing } from '@/types/admin-directory'
import type { Work } from '@/types/directory-offer'
import { Button } from '@/components/ui/button'
import { ManualPin, MapPoint, VenueFinder } from '../../locations/venue-map'
import { Field, FactFields } from './facts'
import { Gallery, Picture } from './gallery'
import { LeadContext } from './lead-context'
import { patch, read } from './memory'
import { sourceLink } from './model'
import { Confirmation } from './publication'
import { Accuracy } from './session-summary'

export function Editor({
  listing,
  work,
  onChange,
}: {
  listing: DirectoryListing
  work: Work
  onChange: (v: Work) => void
}) {
  const id = listing.external_id
  const [query, setQuery] = useState('')
  const options = useQuery({
    queryKey: ['offer-options', id, query],
    queryFn: ({ signal }) => offerOptions(id, query, signal),
    retry: false,
  })
  const { teacher, venue, facts, source } = work
  function set(values: Partial<Work>) {
    const current = read(id).work
    if (current?.request_id === work.request_id)
      onChange({ ...current, ...values })
  }
  function onReading(busy: boolean) {
    if (read(id).work?.request_id === work.request_id) patch(id, { busy })
  }
  return (
    <div className='space-y-4 rounded-lg border bg-background p-4'>
      <div className='sticky top-0 z-10 border-b bg-background py-2'>
        <strong>
          {listing.name} · {listing.city} · {facts.kind}
        </strong>{' '}
        · Editing in this tab only. Reload or sign out clears changes.
      </div>
      <div className='grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'>
        <div className='space-y-3'>
          <FactFields value={facts} change={(facts) => set({ facts })} />
          {facts.kind !== 'workshop' && (
            <Field
              label='Local start for verification only (required today)'
              value={work.local_time}
              type='time'
              set={(v) => set({ local_time: v || undefined })}
            />
          )}
          <Field
            label='Venue time zone'
            value={work.timezone}
            set={(timezone) => set({ timezone })}
          />
          <p className='text-xs text-muted-foreground'>
            Check the local zone before each publication. Reopening an offer
            resets this check to Europe/Warsaw.
          </p>
          {(facts.kind === 'retreat' || facts.is_onsite) && (
            <fieldset className='min-w-0 space-y-2 rounded border p-3'>
              <legend>
                {facts.kind === 'retreat' ? 'Destination' : 'Venue'} ·{' '}
                {venue.id ? 'Existing venue' : 'Confirm address'}
              </legend>
              {!venue.id &&
                (!venue.title.trim() ||
                  !venue.address_line1.trim() ||
                  !venue.city.trim()) && (
                  <p className='text-sm text-muted-foreground'>
                    Confirm the venue name, street and city to preview this
                    address.
                  </p>
                )}
              {options.data?.venues.map((v) => (
                <Button
                  variant='outline'
                  className='h-auto max-w-full whitespace-normal'
                  key={v.id}
                  onClick={() => set({ venue: v })}
                >
                  {v.title} · {v.address_line1}, {v.city}
                </Button>
              ))}
              <VenueFinder
                key={JSON.stringify([
                  id,
                  work.request_id,
                  venue.id,
                  venue.address_line1,
                  venue.postal_code,
                  venue.city,
                  venue.state_province,
                  venue.country,
                  venue.country_code,
                ])}
                address={[
                  venue.address_line1,
                  venue.postal_code,
                  venue.city,
                  venue.state_province,
                  venue.country,
                ]
                  .filter(Boolean)
                  .join(', ')}
                onSelect={({
                  address_line1,
                  city,
                  country,
                  country_code,
                  state_province,
                  postal_code,
                  latitude,
                  longitude,
                  google_place_id,
                }) =>
                  set({
                    venue: {
                      title: venue.title,
                      address_line1,
                      city,
                      country,
                      country_code: country_code || undefined,
                      state_province: state_province || undefined,
                      postal_code,
                      latitude,
                      longitude,
                      google_place_id,
                    },
                  })
                }
              />
              {venue.id ? (
                <p>
                  {venue.title} · {venue.address_line1}, {venue.city}{' '}
                  <Button
                    variant='outline'
                    onClick={() =>
                      set({ venue: { title: '', city: '', address_line1: '' } })
                    }
                  >
                    Enter another address
                  </Button>
                </p>
              ) : (
                (
                  [
                    'title',
                    'address_line1',
                    'postal_code',
                    'city',
                    'state_province',
                    'country',
                    'country_code',
                  ] as const
                ).map((key, i) => (
                  <Field
                    key={key}
                    label={
                      [
                        'Venue name',
                        'Street and number',
                        'Postal code',
                        'City',
                        'Region / province',
                        'Country',
                        'Country code',
                      ][i]
                    }
                    value={venue[key] ?? undefined}
                    set={(v) =>
                      set({
                        venue: {
                          ...venue,
                          [key]:
                            key === 'state_province' && !v.trim()
                              ? undefined
                              : v,
                          ...(key === 'title' || key === 'state_province'
                            ? {}
                            : {
                                ...((key === 'country' ||
                                  key === 'country_code') && {
                                  state_province: undefined,
                                }),
                                latitude: undefined,
                                longitude: undefined,
                                google_place_id: undefined,
                              }),
                        },
                      })
                    }
                  />
                ))
              )}
              <MapPoint {...venue} />
              {venue.id && (
                <p className='text-sm text-muted-foreground'>
                  Changing the pin here only affects this offer.
                </p>
              )}
              <ManualPin
                key={JSON.stringify(venue)}
                onApply={(latitude, longitude) =>
                  set({
                    venue: {
                      ...venue,
                      id: undefined,
                      latitude,
                      longitude,
                      google_place_id: undefined,
                    },
                  })
                }
              />
            </fieldset>
          )}
          <fieldset className='min-w-0 space-y-2 rounded border p-3'>
            <legend>Instructor</legend>
            <Field
              label='Find public instructors'
              value={query}
              set={setQuery}
            />
            {options.isError && (
              <p role='alert'>Could not load instructors and venues.</p>
            )}
            {options.data?.teachers.map((t) => (
              <Button
                className='h-auto whitespace-normal'
                variant='outline'
                key={t.id}
                onClick={() => set({ teacher: t })}
              >
                {t.name} · {t.slug} · {t.short_bio}
              </Button>
            ))}
            {teacher.id ? (
              <>
                <p>
                  {teacher.name} · {teacher.short_bio}
                </p>
                {teacher.portrait && <Picture photo={teacher.portrait} />}
                <Button
                  variant='outline'
                  onClick={() => set({ teacher: { name: '' } })}
                >
                  Add without invitation
                </Button>
              </>
            ) : (
              <>
                <p>
                  Add without invitation. Only include facts verified from a
                  public source.
                </p>
                <Field
                  label='Instructor name'
                  value={teacher.name}
                  set={(name) => set({ teacher: { ...teacher, name } })}
                />
                <Field
                  label='Short bio'
                  value={teacher.short_bio}
                  set={(short_bio) =>
                    set({ teacher: { ...teacher, short_bio } })
                  }
                />
                <Field
                  label='Profile description'
                  type='long'
                  value={teacher.description}
                  set={(description) =>
                    set({ teacher: { ...teacher, description } })
                  }
                />
                <Gallery
                  onReading={onReading}
                  portrait
                  photos={teacher.portrait ? [teacher.portrait] : []}
                  change={([portrait]) => {
                    const t = read(id).work?.teacher
                    if (t && !t.id) set({ teacher: { ...t, portrait } })
                  }}
                />
              </>
            )}
          </fieldset>
          <Gallery
            kind={facts.kind}
            onReading={onReading}
            photos={work.gallery}
            change={(gallery) => {
              if (read(id).work?.gallery === work.gallery) set({ gallery })
            }}
          />
        </div>
        <details
          open
          className='order-first self-start lg:sticky lg:top-16 lg:order-last'
        >
          <summary>Private source</summary>
          {source.edition && <LeadContext item={source.edition} />}
          {sourceLink(source.url) && (
            <a
              target='_blank'
              rel='noreferrer'
              className='underline'
              href={sourceLink(source.url)}
            >
              Open announcement
            </a>
          )}
          <p className='max-h-[55vh] overflow-auto whitespace-pre-wrap'>
            {source.passage}
          </p>
        </details>
      </div>
      {work.prepared && <Accuracy id={work.request_id} />}
      <Confirmation id={id} work={work} key={work.request_id} />
      <Button
        variant='outline'
        onClick={() => {
          if (confirm('Discard changes in this editor?'))
            patch(id, { work: undefined })
        }}
      >
        Discard changes
      </Button>
    </div>
  )
}
