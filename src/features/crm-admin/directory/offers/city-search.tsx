import { useMutation } from '@tanstack/react-query'
import { discoverOffers, getDirectoryListings } from '@/services/api'
import { Button } from '@/components/ui/button'
import { scanCity, useCity } from './memory'
import { SessionSummary } from './session-summary'

export function CitySearch({ city }: { city?: string }) {
  const state = useCity()
  const search = useMutation({
    mutationFn: discoverOffers,
    onError: () => undefined,
    retry: false,
  })
  const pages = useMutation({
    mutationFn: ({
      offset,
      city_slug,
    }: {
      offset: number
      city_slug: string
    }) => getDirectoryListings({ offset, city_slug, limit: 200, state: 'all' }),
    onError: () => undefined,
    retry: false,
  })
  return (
    <div className='flex flex-wrap items-center gap-3'>
      {city && (
        <Button
          disabled={state.running}
          onClick={() =>
            void scanCity(
              city,
              (offset) => pages.mutateAsync({ offset, city_slug: city }),
              search.mutateAsync
            )
          }
        >
          Find offers in city
        </Button>
      )}
      {state.city && (
        <span role='status'>
          {state.city} ·{' '}
          {state.error
            ? 'Cannot load all branches'
            : state.running
              ? 'Searching all pages'
              : 'Search finished'}{' '}
          · {state.done} / {state.total} branches
        </span>
      )}
      <SessionSummary />
    </div>
  )
}
