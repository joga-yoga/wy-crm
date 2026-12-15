import { ReadStatus } from '@/components/read-status'
import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { searchPlaces } from '@/services/api'
import type { CityItem } from '@/types/admin-core'

interface CitySearchFieldProps {
  value: CityItem[]
  onChange: (value: CityItem[]) => void
}

export function CitySearchField({ value, onChange }: CitySearchFieldProps) {
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])
  const active = Boolean(term) && term === query.trim()
  const cities = useQuery({
    queryKey: ['places', term],
    queryFn: ({ signal }) => searchPlaces(term, signal),
    enabled: active,
  })
  const loading = cities.isLoading
  const results = active && !cities.isError ? cities.data ?? [] : []

  const addCity = (city: CityItem) => {
    if (!value.find((c) => c.place_id === city.place_id)) {
      onChange([...value, city])
    }
    setQuery('')
  }

  const removeCity = (place_id: string) => {
    onChange(value.filter((c) => c.place_id !== place_id))
  }

  return (
    <div className='space-y-2'>
      <div className='relative'>
        <Input
          placeholder='Search for a city...'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {active && <ReadStatus query={cities} label="cities" />}
        {(results.length > 0 || loading) && (
          <div className='absolute z-10 mt-1 w-full rounded-md border bg-background shadow-md'>
            {loading && (
              <div className='px-3 py-2 text-sm text-muted-foreground'>Searching...</div>
            )}
            {results.map((city) => (
              <button
                key={city.place_id}
                type='button'
                className='w-full px-3 py-2 text-left text-sm hover:bg-accent'
                onClick={() => addCity(city)}
              >
                {city.name}, {city.country}
              </button>
            ))}
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div className='flex flex-wrap gap-1'>
          {value.map((city) => (
            <Badge key={city.place_id} variant='secondary' className='gap-1'>
              {city.name}, {city.country}
              <button type='button' onClick={() => removeCity(city.place_id)}>
                <X size={12} />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
