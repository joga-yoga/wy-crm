import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { getDirectoryCities, updateDirectoryCity } from '@/services/api'
import type { DirectoryCity } from '@/types/admin-directory'
import { ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ReadStatus } from '@/components/read-status'
import { DirectoryShell } from './components'
import { DIRECTORY_CITIES_KEY, PUBLIC_SITE_URL } from './lib'

function LocativeCell({ city }: { city: DirectoryCity }) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState(city.locative ?? '')
  const changed = value.trim() !== (city.locative ?? '')

  const mutation = useMutation({
    mutationFn: () =>
      updateDirectoryCity(city.slug, { locative: value.trim() || null }),
    onSuccess: (updated) => {
      queryClient.setQueryData<DirectoryCity[]>(
        DIRECTORY_CITIES_KEY,
        (cities) => cities?.map((c) => (c.slug === updated.slug ? updated : c))
      )
      toast.success(`Saved "${updated.locative ?? '—'}" for ${updated.name}`)
    },
    onError: () => toast.error('Could not save the locative'),
  })

  return (
    <form
      className='flex min-w-[220px] gap-2'
      onSubmit={(e) => {
        e.preventDefault()
        if (changed) mutation.mutate()
      }}
    >
      <Input
        className='h-8'
        value={value}
        placeholder={`w ${city.name}…`}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={city.is_published && !city.locative ? true : undefined}
      />
      <Button
        type='submit'
        size='sm'
        variant='outline'
        disabled={!changed || mutation.isPending}
      >
        Save
      </Button>
    </form>
  )
}

export function DirectoryCitiesPage() {
  const [filter, setFilter] = useState('')
  const [publishedOnly, setPublishedOnly] = useState(true)
  const citiesQuery = useQuery({
    queryKey: DIRECTORY_CITIES_KEY,
    queryFn: getDirectoryCities,
  })
  const { data: cities = [], isLoading } = citiesQuery

  const rows = useMemo(() => {
    const term = filter.trim().toLowerCase()
    return cities.filter(
      (city) =>
        (!publishedOnly || city.is_published) &&
        (!term ||
          city.name.toLowerCase().includes(term) ||
          city.slug.includes(term))
    )
  }, [cities, filter, publishedOnly])

  const missingLocative = cities.filter(
    (c) => c.is_published && !c.locative
  ).length

  return (
    <DirectoryShell
      title='Cities'
      description='A city gets its own page at 3 studios with a page. The locative phrase ("w Krakowie") opens that page; without one the intro sentence is skipped.'
    >
      <div className='flex flex-wrap items-center gap-3'>
        <Input
          className='max-w-xs'
          placeholder='Filter cities…'
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <label className='flex items-center gap-2 text-sm'>
          <Switch checked={publishedOnly} onCheckedChange={setPublishedOnly} />
          With a page only
        </label>
        {missingLocative ? (
          <Badge variant='destructive'>
            {missingLocative} published without a locative
          </Badge>
        ) : null}
      </div>

      <ReadStatus query={citiesQuery} label='cities' />
      <div
        inert={citiesQuery.isError}
        hidden={citiesQuery.isError && !citiesQuery.data}
        className='overflow-x-auto rounded-md border'
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>City</TableHead>
              <TableHead className='text-right'>Listings</TableHead>
              <TableHead className='text-right'>Visible</TableHead>
              <TableHead className='text-right'>With page</TableHead>
              <TableHead>Page</TableHead>
              <TableHead>Locative</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <TableRow key={idx}>
                  <TableCell colSpan={6}>
                    <Skeleton className='h-5 w-full' />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((city) => (
                <TableRow key={city.slug}>
                  <TableCell>
                    <Link
                      to='/directory'
                      search={{ city: city.slug }}
                      className='font-medium hover:underline'
                    >
                      {city.name}
                    </Link>
                    <p className='text-xs text-muted-foreground'>
                      /{city.slug}
                    </p>
                  </TableCell>
                  <TableCell className='text-right'>{city.listings}</TableCell>
                  <TableCell className='text-right'>{city.visible}</TableCell>
                  <TableCell className='text-right'>{city.with_page}</TableCell>
                  <TableCell>
                    {city.is_published ? (
                      <a
                        href={`${PUBLIC_SITE_URL}/${city.slug}`}
                        target='_blank'
                        rel='noreferrer'
                        className='inline-flex items-center gap-1'
                      >
                        <Badge>Published</Badge>
                        <ExternalLink size={14} />
                      </a>
                    ) : (
                      <Badge variant='outline'>No page</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {/* Keyed on the saved value so the input resets when the server's value changes. */}
                    <LocativeCell
                      key={`${city.slug}:${city.locative ?? ''}`}
                      city={city}
                    />
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className='h-24 text-center'>
                  No cities match.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </DirectoryShell>
  )
}
