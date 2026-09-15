import { useCallback } from 'react'
import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import type { DirectoryListingsSearch } from '@/types/admin-directory'
import { DirectoryListingsPage } from '@/features/crm-admin/directory/listings-page'

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  city: z.string().optional().catch(undefined),
  state: z
    .enum([
      'all',
      'live',
      'hidden',
      'suppressed',
      'no_category',
      'claimed',
      'edited',
    ])
    .optional()
    .catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
})

export const Route = createFileRoute('/_authenticated/directory/')({
  validateSearch: searchSchema,
  component: DirectoryListingsRoute,
})

function DirectoryListingsRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onSearchChange = useCallback(
    (next: Partial<DirectoryListingsSearch>) =>
      navigate({ search: (prev) => ({ ...prev, ...next }), replace: true }),
    [navigate]
  )
  return (
    <DirectoryListingsPage search={search} onSearchChange={onSearchChange} />
  )
}
