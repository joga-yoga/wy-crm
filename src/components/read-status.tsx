import { isAxiosError } from 'axios'
import type { UseQueryResult } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'

type Read = Pick<UseQueryResult, 'data' | 'error' | 'refetch' | 'isFetching'>

export function ReadStatus({ query, label }: { query: Read; label: string }) {
  if (!query.error) return null
  const forbidden =
    isAxiosError(query.error) && query.error.response?.status === 403
  return (
    <div
      role='alert'
      className='flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm'
    >
      <span>
        {forbidden ? `Access denied for ${label}.` : `Could not load ${label}.`}
        {query.data !== undefined &&
          !forbidden &&
          ' Showing stale data. Refresh before making changes.'}
      </span>
      <Button
        type='button'
        variant='outline'
        size='sm'
        disabled={query.isFetching}
        onClick={() => void query.refetch({ cancelRefetch: false })}
      >
        Retry
      </Button>
    </div>
  )
}
