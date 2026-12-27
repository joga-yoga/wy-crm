import { Fragment, useEffect, useRef, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useLocation, useRouter } from '@tanstack/react-router'
import { getDirectoryCities, getDirectoryListings } from '@/services/api'
import type {
  DirectoryListingsSearch,
  DirectoryStateFilter,
} from '@/types/admin-directory'
import { ChevronLeft, ChevronRight, ExternalLink, Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ReadStatus } from '@/components/read-status'
import { AddOrganizer } from './add-organizer'
import { DirectoryShell, StateBadge } from './components'
import {
  DIRECTORY_CITIES_KEY,
  DIRECTORY_LISTINGS_KEY,
  PUBLIC_SITE_URL,
} from './lib'
import { CitySearch } from './offers/city-search'
import { OfferRow } from './offers/offer-row'

declare module '@tanstack/react-router' {
  interface HistoryState {
    directorySearch?: DirectoryListingsSearch
    directoryRow?: string
  }
}

const PAGE_SIZE = 50
const ALL_CITIES = '__all__'

const STATE_FILTERS: { value: DirectoryStateFilter; label: string }[] = [
  { value: 'all', label: 'All listings' },
  { value: 'live', label: 'Live' },
  { value: 'hidden', label: 'Hidden (any reason)' },
  { value: 'no_category', label: 'No category' },
  { value: 'suppressed', label: 'Suppressed' },
  { value: 'claimed', label: 'Claimed by a studio' },
  { value: 'edited', label: 'Edited by hand' },
]

type Props = {
  search: DirectoryListingsSearch
  onSearchChange: (next: Partial<DirectoryListingsSearch>) => void
}

export function DirectoryListingsPage({ search, onSearchChange }: Props) {
  const router = useRouter()
  const origin = useLocation()
  const selected = origin.state.directoryRow
  const target = useRef<HTMLAnchorElement>(null)
  const restored = useRef(false)
  const page = search.page ?? 1
  const state = search.state ?? 'all'
  const [term, setTerm] = useState(search.q ?? '')

  // Debounced: typing a name should not fire a request per keystroke.
  useEffect(() => {
    const handle = setTimeout(() => {
      const q = term.trim() || undefined
      if (q !== search.q) onSearchChange({ q, page: undefined })
    }, 300)
    return () => clearTimeout(handle)
  }, [term, search.q, onSearchChange])

  const params = {
    q: search.q,
    city_slug: search.city,
    state,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  }
  const listings = useQuery({
    queryKey: [...DIRECTORY_LISTINGS_KEY, params],
    queryFn: ({ signal }) => getDirectoryListings(params, signal),
    placeholderData: keepPreviousData,
  })
  const citiesQuery = useQuery({
    queryKey: DIRECTORY_CITIES_KEY,
    queryFn: getDirectoryCities,
  })
  const { data: cities = [] } = citiesQuery

  const { data, isLoading, isFetching } = listings
  const items = data?.items ?? []
  const total = data?.total ?? 0
  useEffect(() => {
    if (!data || isFetching || listings.isPlaceholderData || listings.isError)
      return
    const lastPage = Math.max(1, Math.ceil(data.total / PAGE_SIZE))
    if (page > lastPage) {
      onSearchChange({ page: lastPage === 1 ? undefined : lastPage })
      return
    }
    if (!restored.current && target.current) {
      target.current.focus({ preventScroll: true })
      target.current.scrollIntoView({ block: 'center' })
      restored.current = true
    }
  }, [
    data,
    isFetching,
    listings.isPlaceholderData,
    listings.isError,
    onSearchChange,
    page,
  ])

  function editorLink(externalId: string) {
    return {
      to: '/directory/$externalId' as const,
      params: { externalId },
      state: { directorySearch: search },
      onClick: (event: React.MouseEvent) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        )
          return
        // Keep the row on the originating entry for native Back as well.
        router.history.replace(origin.href, {
          ...origin.state,
          directoryRow: externalId,
        })
        router.history.flush()
      },
    }
  }

  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const to = Math.min(page * PAGE_SIZE, total)

  return (
    <DirectoryShell
      title='Studio directory'
      description='Schools and independent organizers. Edits go live within minutes and survive the next import.'
    >
      <div className='flex justify-end'>
        <AddOrganizer />
      </div>
      <div className='grid gap-2 sm:grid-cols-[1fr_220px_220px]'>
        <Input
          placeholder='Search name, address, slug, ID or Google CID…'
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <Select
          value={search.city ?? ALL_CITIES}
          onValueChange={(value) =>
            onSearchChange({
              city: value === ALL_CITIES ? undefined : value,
              page: undefined,
            })
          }
        >
          <SelectTrigger className='w-full'>
            <SelectValue placeholder='All cities' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CITIES}>All cities</SelectItem>
            {cities.map((city) => (
              <SelectItem key={city.slug} value={city.slug}>
                {city.name} ({city.listings})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={state}
          onValueChange={(value) =>
            onSearchChange({
              state:
                value === 'all' ? undefined : (value as DirectoryStateFilter),
              page: undefined,
            })
          }
        >
          <SelectTrigger className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATE_FILTERS.map((filter) => (
              <SelectItem key={filter.value} value={filter.value}>
                {filter.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <CitySearch city={search.city} />
      <ReadStatus query={citiesQuery} label='cities' />
      <ReadStatus query={listings} label='listings' />
      <div
        inert={listings.isError || listings.isPlaceholderData}
        hidden={listings.isError && !data}
        className='overflow-x-auto rounded-md border'
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Studio</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className='hidden md:table-cell'>Categories</TableHead>
              <TableHead className='hidden sm:table-cell'>Notes</TableHead>
              <TableHead className='w-24 text-right'>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <TableRow key={idx}>
                  <TableCell colSpan={5}>
                    <Skeleton className='h-5 w-full' />
                  </TableCell>
                </TableRow>
              ))
            ) : items.length ? (
              items.map((listing) => (
                <Fragment key={listing.external_id}>
                  <TableRow className={isFetching ? 'opacity-60' : undefined}>
                    <TableCell className='max-w-[320px]'>
                      <Link
                        {...editorLink(listing.external_id)}
                        ref={
                          selected === listing.external_id ? target : undefined
                        }
                        className='font-medium hover:underline focus-visible:underline'
                      >
                        {listing.name}
                      </Link>
                      <p className='truncate text-xs text-muted-foreground'>
                        {[listing.address, listing.city]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </p>
                    </TableCell>
                    <TableCell>
                      <StateBadge state={listing.state} />
                      {listing.state === 'live' && !listing.city_published ? (
                        <p className='mt-1 text-xs text-muted-foreground'>
                          City has no page
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className='hidden max-w-[240px] text-xs text-muted-foreground md:table-cell'>
                      {listing.categories.length
                        ? listing.categories.map((c) => c.name).join(', ')
                        : '—'}
                    </TableCell>
                    <TableCell className='hidden sm:table-cell'>
                      <div className='flex flex-wrap gap-1'>
                        {listing.edited_fields.length ? (
                          <Badge variant='secondary'>Edited</Badge>
                        ) : null}
                        {listing.pending_removal_requests ? (
                          <Badge variant='destructive'>
                            {listing.pending_removal_requests} removal request
                            {listing.pending_removal_requests === 1 ? '' : 's'}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className='flex justify-end gap-1'>
                        {listing.has_page && listing.slug ? (
                          <Button size='icon' variant='ghost' asChild>
                            <a
                              href={`${PUBLIC_SITE_URL}/studio/${listing.slug}`}
                              target='_blank'
                              rel='noreferrer'
                              aria-label='Open public page'
                            >
                              <ExternalLink size={16} />
                            </a>
                          </Button>
                        ) : null}
                        <Button size='icon' variant='outline' asChild>
                          <Link
                            {...editorLink(listing.external_id)}
                            aria-label='Edit listing'
                          >
                            <Pencil size={16} />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  <OfferRow listing={listing} />
                </Fragment>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className='h-24 text-center'>
                  No listings match.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className='flex items-center justify-between gap-2'>
        <p className='text-sm text-muted-foreground'>
          {from}–{to} of {total}
        </p>
        <div className='flex gap-2'>
          <Button
            variant='outline'
            size='sm'
            disabled={page <= 1}
            onClick={() =>
              onSearchChange({ page: page - 1 > 1 ? page - 1 : undefined })
            }
          >
            <ChevronLeft size={16} />
            Previous
          </Button>
          <Button
            variant='outline'
            size='sm'
            disabled={to >= total}
            onClick={() => onSearchChange({ page: page + 1 })}
          >
            Next
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>
    </DirectoryShell>
  )
}
