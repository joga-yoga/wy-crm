import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { resolveVenueAddress, searchVenueAddresses } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Selection = Awaited<ReturnType<typeof resolveVenueAddress>>
type Coordinates = { latitude?: number | null; longitude?: number | null }

export function MapPoint({ latitude, longitude }: Coordinates) {
  if (
    latitude == null ||
    longitude == null ||
    !(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)
  )
    return (
      <p className='text-sm text-muted-foreground'>
        No map pin. Select an address to show the map on the listing.
      </p>
    )
  return (
    <a
      className='text-sm underline'
      target='_blank'
      rel='noreferrer'
      href={
        'https://www.google.com/maps/search/?api=1&query=' +
        latitude +
        ',' +
        longitude
      }
    >
      Check map pin · {latitude}, {longitude}
    </a>
  )
}

export function VenueFinder({
  address,
  onSelect,
}: {
  address: string
  onSelect: (selection: Selection) => void
}) {
  const [text, setText] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text?.trim() ?? ''), 350)
    return () => clearTimeout(timer)
  }, [text])
  const active = query.length >= 3 && query === text?.trim()
  const matches = useQuery({
    queryKey: ['venue-addresses', query],
    queryFn: ({ signal }) => searchVenueAddresses(query, signal),
    enabled: active,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const details = useMutation({
    mutationKey: ['venue-pin'],
    mutationFn: resolveVenueAddress,
    retry: false,
    gcTime: 0,
  })
  function change(value: string | null) {
    details.reset()
    setText(value)
  }
  return (
    <div className='space-y-2'>
      <div className='flex items-end gap-2'>
        <label className='min-w-0 flex-1 text-sm font-medium'>
          Search with Google Maps
          <Input
            autoComplete='off'
            placeholder='Street, number, postcode, city'
            value={text ?? address}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && text != null) {
                e.stopPropagation()
                change(null)
              } else if (e.key === 'Enter') {
                e.preventDefault()
                change(text ?? address)
              }
            }}
          />
        </label>
        <Button
          type='button'
          variant='outline'
          disabled={(text ?? address).trim().length < 3 || details.isPending}
          onClick={() => {
            const value = (text ?? address).trim()
            change(value)
            setQuery(value)
            if (active) void matches.refetch()
          }}
        >
          Find address
        </Button>
      </div>
      {active && (
        <div className='space-y-1 text-sm'>
          {matches.isFetching && <p role='status'>Looking for addresses…</p>}
          {matches.isError && (
            <p role='alert'>
              Address search unavailable. Try again or enter the location
              manually.
            </p>
          )}
          {matches.data?.length === 0 && (
            <p>No matching address. Include the postcode or city.</p>
          )}
          {matches.data?.map((item) => (
            <Button
              type='button'
              key={item.place_id}
              variant='outline'
              className='h-auto w-full justify-start text-left whitespace-normal'
              disabled={details.isPending}
              onClick={() =>
                details.mutate(item.place_id, {
                  onSuccess: (selection) => {
                    change(null)
                    onSelect(selection)
                  },
                })
              }
            >
              {item.description}
            </Button>
          ))}
          {!!matches.data?.length && (
            <p className='text-right text-xs text-muted-foreground'>
              Google Maps
            </p>
          )}
          {details.isPending && <p role='status'>Loading map pin…</p>}
          {details.isError && (
            <p role='alert'>
              Could not locate this address. Select a different result or retry.
            </p>
          )}
          <Button
            type='button'
            size='sm'
            variant='ghost'
            onClick={() => change(null)}
          >
            Cancel search
          </Button>
        </div>
      )}
    </div>
  )
}

export function ManualPin({
  onApply,
}: {
  onApply: (latitude: number, longitude: number) => void
}) {
  const [text, setText] = useState('')
  const pair = text.trim().split(/\s*,\s*/)
  const [lat, lng] = pair.map(Number)
  const valid =
    pair.length === 2 &&
    pair.every((s) => /^[+-]?\d+(\.\d+)?$/.test(s)) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  return (
    <details>
      <summary className='cursor-pointer text-sm'>
        Enter coordinates manually
      </summary>
      <label className='text-sm'>
        Latitude, longitude
        <Input
          value={text}
          placeholder='e.g. 50.061, 19.938'
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <Button
        type='button'
        variant='outline'
        disabled={!valid}
        onClick={() => {
          onApply(lat, lng)
          setText('')
        }}
      >
        Apply coordinates
      </Button>
    </details>
  )
}
