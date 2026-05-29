import { useState, useEffect, useRef } from 'react'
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
  const [results, setResults] = useState<CityItem[]>([])
  const [loading, setLoading] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      return
    }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const data = await searchPlaces(query)
        setResults(data)
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    }, 300)
  }, [query])

  const addCity = (city: CityItem) => {
    if (!value.find((c) => c.place_id === city.place_id)) {
      onChange([...value, city])
    }
    setQuery('')
    setResults([])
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
