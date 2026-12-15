import { useEffect, useMemo, type ReactNode } from 'react'
import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useBlocker, useLocation } from '@tanstack/react-router'
import {
  getDirectoryCategories,
  getDirectoryListing,
  updateDirectoryListing,
} from '@/services/api'
import type {
  DirectoryCategoryOption,
  DirectoryEditableField,
  DirectoryListingDetail,
  DirectoryListingUpdatePayload,
} from '@/types/admin-directory'
import { ArrowLeft, ExternalLink, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { ReadStatus } from '@/components/read-status'
import { DirectoryShell, StateBadge } from './components'
import {
  CATEGORY_KIND_LABELS,
  DIRECTORY_CATEGORIES_KEY,
  DIRECTORY_CITIES_KEY,
  DIRECTORY_LISTINGS_KEY,
  FIELD_LABELS,
  PUBLIC_SITE_URL,
  STATE_META,
  directoryListingKey,
  formatDate,
} from './lib'
import { ListingPricing } from './listing-pricing'
import { pricingPayload, pricingSchema, pricingValues } from './pricing-form'

const schema = z.object({
  name: z.string().trim().min(1, 'A listing needs a name'),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Only a-z, 0-9 and single hyphens')
    .or(z.literal('')),
  city: z.string().trim(),
  district: z.string(),
  address: z.string(),
  phone: z.string(),
  email: z.string(),
  website: z.string(),
  description: z.string(),
  categories: z.array(z.string()),
  is_suppressed: z.boolean(),
  prices: pricingSchema,
})

type Values = z.infer<typeof schema>

const NULLABLE_TEXT = [
  'district',
  'address',
  'phone',
  'email',
  'website',
  'description',
] as const

const RESETTABLE_FIELDS = new Set<string>([
  ...NULLABLE_TEXT,
  'name',
  'city',
  'categories',
])

function officialWebsite(value: string | null) {
  if (!value?.trim()) return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null
  } catch {
    return null
  }
}

const categoryKey = (c: { kind: string; slug: string }) => `${c.kind}:${c.slug}`

function toValues(listing: DirectoryListingDetail): Values {
  return {
    name: listing.name,
    slug: listing.slug ?? '',
    city: listing.city ?? '',
    district: listing.district ?? '',
    address: listing.address ?? '',
    phone: listing.phone ?? '',
    email: listing.email ?? '',
    website: listing.website ?? '',
    description: listing.description ?? '',
    categories: listing.categories.map(categoryKey),
    is_suppressed: listing.is_suppressed,
    prices: pricingValues(listing),
  }
}

/** Only what actually changed — an untouched field must not be sent, or it would be pinned. */
function changedPayload(
  values: Values,
  initial: Values,
  dirty: Partial<Record<keyof Values, unknown>>
): DirectoryListingUpdatePayload {
  const payload: DirectoryListingUpdatePayload = {}
  if (dirty.name) payload.name = values.name.trim()
  if (dirty.city) payload.city = values.city.trim()
  if (dirty.slug && values.slug.trim()) payload.slug = values.slug.trim()
  for (const key of NULLABLE_TEXT) {
    if (dirty[key]) payload[key] = values[key].trim() || null
  }
  const before = new Set(initial.categories)
  const after = new Set(values.categories)
  if (
    before.size !== after.size ||
    [...after].some((key) => !before.has(key))
  ) {
    payload.categories = values.categories.map((key) => {
      const [kind, ...slug] = key.split(':')
      return { kind, slug: slug.join(':') }
    })
  }
  if (dirty.is_suppressed) payload.is_suppressed = values.is_suppressed
  return payload
}

function groupCategories(options: DirectoryCategoryOption[]) {
  const groups = new Map<string, DirectoryCategoryOption[]>()
  for (const option of options) {
    groups.set(option.kind, [...(groups.get(option.kind) ?? []), option])
  }
  // Kinds that can publish a listing first; "other activities" last.
  return [...groups.entries()].sort(
    ([, a], [, b]) => Number(b[0]?.publishable) - Number(a[0]?.publishable)
  )
}

export function DirectoryListingEditPage({
  externalId,
}: {
  externalId: string
}) {
  const detail = useQuery({
    queryKey: directoryListingKey(externalId),
    queryFn: ({ signal }) => getDirectoryListing(externalId, signal),
  })
  const { data: listing, error, isLoading } = detail
  const categoriesQuery = useQuery({
    queryKey: DIRECTORY_CATEGORIES_KEY,
    queryFn: getDirectoryCategories,
    staleTime: 5 * 60_000,
  })
  const { data: categories = [] } = categoriesQuery

  if (isLoading || !listing) {
    return (
      <DirectoryShell title='Edit listing'>
        {error ? (
          <ReadStatus query={detail} label='listing' />
        ) : (
          <div className='space-y-3'>
            <Skeleton className='h-10 w-full' />
            <Skeleton className='h-40 w-full' />
          </div>
        )}
      </DirectoryShell>
    )
  }

  return (
    <ListingEditor
      blocked={detail.isError || categoriesQuery.isError}
      status={
        <>
          <ReadStatus query={detail} label='listing' />
          <ReadStatus query={categoriesQuery} label='categories' />
        </>
      }
      key={externalId}
      externalId={externalId}
      listing={listing}
      categories={categories}
    />
  )
}

/**
 * Mounted only once the listing has loaded, so the form is created with real values.
 *
 * ⚠ Creating the form before the data arrived and filling it with `reset()` in an effect crashed
 * the page in production: the first render after loading runs *before* that effect, so every
 * field still read `undefined`, `categories.includes` threw, and the CRM showed its 500 screen.
 */
function ListingEditor({
  blocked,
  status,
  externalId,
  listing,
  categories,
}: {
  externalId: string
  listing: DirectoryListingDetail
  categories: DirectoryCategoryOption[]
  blocked: boolean
  status: ReactNode
}) {
  const origin = useLocation({
    select: (location) => location.state.directorySearch,
  })
  const queryClient = useQueryClient()
  const initial = useMemo(() => toValues(listing), [listing])
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  })

  const { isDirty } = form.formState
  useBlocker({
    disabled: !isDirty,
    enableBeforeUnload: isDirty,
    shouldBlockFn: ({ next }) =>
      next.pathname !== '/sign-in' &&
      !window.confirm('Discard unsaved changes?'),
  })
  useEffect(() => {
    if (!isDirty) form.reset(initial)
  }, [form, initial, isDirty])

  const onSaved = async (updated: DirectoryListingDetail) => {
    form.reset(toValues(updated))
    queryClient.setQueryData(directoryListingKey(externalId), updated)
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: DIRECTORY_LISTINGS_KEY }),
      queryClient.invalidateQueries({ queryKey: DIRECTORY_CITIES_KEY }),
    ])
  }

  const saveMutation = useMutation({
    mutationFn: (payload: DirectoryListingUpdatePayload) =>
      updateDirectoryListing(externalId, payload),
    onSuccess: async (updated) => {
      await onSaved(updated)
      toast.success('Saved. The public site picks it up within a few minutes.')
    },
    onError: () => toast.error('Could not save the listing'),
  })

  const resetMutation = useMutation({
    mutationFn: (field: DirectoryEditableField) =>
      updateDirectoryListing(externalId, { reset_fields: [field] }),
    onSuccess: async (updated, field) => {
      await onSaved(updated)
      toast.success(
        `${FIELD_LABELS[field] ?? field} will follow the source again from the next import.`
      )
    },
    onError: () => toast.error('Could not reset the field'),
  })

  const categoryGroups = useMemo(
    () => groupCategories(categories),
    [categories]
  )
  const description =
    useWatch({ control: form.control, name: 'description' }) ?? ''

  const isClaimed =
    listing.state === 'claimed' || listing.claimed_studio !== null
  const canEditPricing = !isClaimed && listing.can_edit_pricing === true
  const editedFields = listing.edited_fields.filter(
    (field) => field !== 'city_slug'
  )
  const isSaving = saveMutation.isPending || resetMutation.isPending
  const website = officialWebsite(listing.website)
  const managedStudio = listing.claimed_studio
  const publicSlug = isClaimed
    ? managedStudio?.is_listed && managedStudio.is_published
      ? managedStudio.slug
      : null
    : listing.has_page
      ? listing.slug
      : null

  return (
    <DirectoryShell
      title={listing.name}
      description={[listing.address, listing.city].filter(Boolean).join(' · ')}
      actions={
        <div className='flex flex-wrap gap-2'>
          {origin && (
            <Button variant='outline' asChild>
              <Link
                to='/directory'
                search={origin}
                state={{ directoryRow: externalId }}
              >
                <ArrowLeft size={16} />
                Back to results
              </Link>
            </Button>
          )}
          <Button variant='outline' asChild>
            <Link to='/directory'>
              <ArrowLeft size={16} />
              All listings
            </Link>
          </Button>
        </div>
      }
    >
      {status}
      <div
        inert={blocked}
        className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]'
      >
        <Form {...form}>
          <form
            className='space-y-5'
            onSubmit={form.handleSubmit((values) => {
              if (isSaving) return
              const dirty = form.formState.dirtyFields
              if (!isClaimed && dirty.city && !values.city) {
                form.setError(
                  'city',
                  { message: 'A listing needs a city' },
                  { shouldFocus: true }
                )
                return
              }

              const payload = isClaimed
                ? dirty.is_suppressed
                  ? { is_suppressed: values.is_suppressed }
                  : {}
                : changedPayload(values, initial, dirty)
              if (canEditPricing && dirty.prices) {
                try {
                  Object.assign(
                    payload,
                    pricingPayload(values.prices, initial.prices)
                  )
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : 'Check the pricing fields'
                  )
                  return
                }
              }
              if (Object.keys(payload).length === 0) {
                toast.info('Nothing changed')
                return
              }
              saveMutation.mutate(payload)
            })}
          >
            {isClaimed ? (
              <Alert>
                <AlertDescription>{STATE_META.claimed.hint}</AlertDescription>
              </Alert>
            ) : null}

            <fieldset disabled={isClaimed} className='min-w-0 space-y-5'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <FormField
                  control={form.control}
                  name='name'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='slug'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>URL slug</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder='assigned at import' />
                      </FormControl>
                      <FormDescription>
                        /studio/{field.value || '…'} — changing it breaks
                        existing links.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='city'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='district'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>District</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='address'
                  render={({ field }) => (
                    <FormItem className='sm:col-span-2'>
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='phone'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input {...field} inputMode='tel' />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='email'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input {...field} inputMode='email' />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='website'
                  render={({ field }) => (
                    <FormItem className='sm:col-span-2'>
                      <FormLabel>Website</FormLabel>
                      <FormControl>
                        <Input {...field} inputMode='url' />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name='description'
                render={({ field }) => (
                  <FormItem>
                    <div className='flex items-baseline justify-between gap-2'>
                      <FormLabel>Description</FormLabel>
                      <span className='text-xs text-muted-foreground'>
                        {description.trim().length} characters
                      </span>
                    </div>
                    <FormControl>
                      <Textarea {...field} rows={12} />
                    </FormControl>
                    <FormDescription>
                      Shown on the public page as written, in Polish.
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='categories'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categories</FormLabel>
                    <FormDescription>
                      A listing is shown only with at least one yoga style,
                      pilates, meditation or breathwork category. Yoga styles
                      become the filter chips on city pages.
                    </FormDescription>
                    <div className='space-y-4 rounded-md border p-3'>
                      {categoryGroups.map(([kind, options]) => (
                        <div key={kind}>
                          <p className='mb-2 text-sm font-medium'>
                            {CATEGORY_KIND_LABELS[kind] ?? kind}
                            {options[0]?.publishable ? null : (
                              <span className='font-normal text-muted-foreground'>
                                {' '}
                                — not enough on their own
                              </span>
                            )}
                          </p>
                          <div className='grid gap-2 sm:grid-cols-2 xl:grid-cols-3'>
                            {options.map((option) => {
                              const key = categoryKey(option)
                              const checked = field.value.includes(key)
                              return (
                                <label
                                  key={key}
                                  className='flex items-center gap-2 text-sm'
                                >
                                  <Checkbox
                                    checked={checked}
                                    onCheckedChange={(next) =>
                                      field.onChange(
                                        next
                                          ? [...field.value, key]
                                          : field.value.filter(
                                              (value) => value !== key
                                            )
                                      )
                                    }
                                  />
                                  <span>
                                    {option.name}
                                    <span className='text-muted-foreground'>
                                      {' '}
                                      ({option.listings})
                                    </span>
                                  </span>
                                </label>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </FormItem>
                )}
              />
            </fieldset>

            <FormField
              control={form.control}
              name='prices'
              render={({ field }) => (
                <ListingPricing
                  value={canEditPricing ? field.value : initial.prices}
                  onChange={canEditPricing ? field.onChange : undefined}
                />
              )}
            />

            <FormField
              control={form.control}
              name='is_suppressed'
              render={({ field }) => (
                <FormItem className='flex items-start justify-between gap-4 rounded-md border p-3'>
                  <div className='space-y-1'>
                    <FormLabel>Suppressed</FormLabel>
                    <FormDescription>
                      Hide this listing everywhere on the site. Survives every
                      import.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className='sticky bottom-0 flex gap-2 border-t bg-background py-3'>
              <Button type='submit' disabled={!isDirty || isSaving}>
                {saveMutation.isPending ? 'Saving…' : 'Save changes'}
              </Button>
              <Button
                type='button'
                variant='outline'
                disabled={!isDirty || isSaving}
                onClick={() => form.reset(initial)}
              >
                Discard
              </Button>
            </div>
          </form>
        </Form>

        <aside className='space-y-4'>
          <section className='space-y-2 rounded-md border p-4'>
            <div className='flex items-center justify-between gap-2'>
              <h3 className='font-semibold'>Status</h3>
              <StateBadge state={listing.state} />
            </div>
            <p className='text-sm text-muted-foreground'>
              {STATE_META[listing.state].hint}
            </p>
            {listing.state === 'live' && !listing.city_published ? (
              <p className='text-sm text-muted-foreground'>
                Its city has no page yet (fewer than 3 studios with a page), so
                it is listed under smaller towns on /studia.
              </p>
            ) : null}
            <div className='flex flex-col gap-1 pt-1 text-sm'>
              {publicSlug ? (
                <a
                  className='inline-flex items-center gap-1 hover:underline'
                  href={`${PUBLIC_SITE_URL}/studio/${publicSlug}`}
                  target='_blank'
                  rel='noreferrer'
                >
                  Public page <ExternalLink size={14} />
                </a>
              ) : null}
              {website ? (
                <a
                  className='inline-flex items-center gap-1 hover:underline'
                  href={website}
                  target='_blank'
                  rel='noreferrer'
                >
                  Official website <ExternalLink size={14} />
                </a>
              ) : null}
              {listing.city_published && listing.city_slug ? (
                <a
                  className='inline-flex items-center gap-1 hover:underline'
                  href={`${PUBLIC_SITE_URL}/${listing.city_slug}`}
                  target='_blank'
                  rel='noreferrer'
                >
                  City page <ExternalLink size={14} />
                </a>
              ) : null}
            </div>
            {listing.claimed_studio ? (
              <p className='text-sm'>
                Managed as{' '}
                <span className='font-medium'>
                  {listing.claimed_studio.name}
                </span>
                {listing.claimed_studio.is_listed ? '' : ' (unlisted)'}.
              </p>
            ) : null}
            {listing.pending_removal_requests ? (
              <Link
                to='/directory/removal-requests'
                className='text-sm text-destructive hover:underline'
              >
                {listing.pending_removal_requests} pending removal request
                {listing.pending_removal_requests === 1 ? '' : 's'}
              </Link>
            ) : null}
          </section>

          <section className='space-y-2 rounded-md border p-4'>
            <h3 className='font-semibold'>Edited by hand</h3>
            {editedFields.length ? (
              <>
                <p className='text-sm text-muted-foreground'>
                  The import will not overwrite these fields.
                </p>
                <ul className='space-y-1'>
                  {editedFields.map((field) => (
                    <li
                      key={field}
                      className='flex items-center justify-between gap-2 text-sm'
                    >
                      {FIELD_LABELS[field] ?? field}
                      {!isClaimed && RESETTABLE_FIELDS.has(field) ? (
                        <Button
                          size='sm'
                          variant='ghost'
                          disabled={isDirty || isSaving}
                          title={
                            isDirty
                              ? 'Save or discard your changes first'
                              : undefined
                          }
                          onClick={() =>
                            resetMutation.mutate(
                              field as DirectoryEditableField
                            )
                          }
                        >
                          <RotateCcw size={14} />
                          Reset
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className='text-sm text-muted-foreground'>
                Nothing — every field follows the crawl.
              </p>
            )}
          </section>

          <section className='space-y-1 rounded-md border p-4 text-sm'>
            <h3 className='mb-1 font-semibold'>Source</h3>
            <p className='break-all'>
              <span className='text-muted-foreground'>ID </span>
              {listing.external_id}
            </p>
            {listing.google_cid ? (
              <a
                className='inline-flex items-center gap-1 hover:underline'
                href={`https://maps.google.com/?cid=${listing.google_cid}`}
                target='_blank'
                rel='noreferrer'
              >
                Google Maps <ExternalLink size={14} />
              </a>
            ) : (
              <p className='text-muted-foreground'>No Google Maps link</p>
            )}
            <p>
              <span className='text-muted-foreground'>Seen </span>
              {formatDate(listing.first_seen_at)} –{' '}
              {formatDate(listing.last_seen_at)}
            </p>
            <EntityJsonModal entityName='Listing' data={listing} />
          </section>
        </aside>
      </div>
    </DirectoryShell>
  )
}
