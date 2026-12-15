import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  getDirectoryRemovalRequests,
  updateDirectoryRemovalRequest,
} from '@/services/api'
import type {
  DirectoryRemovalRequest,
  DirectoryRemovalStatus,
} from '@/types/admin-directory'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReadStatus } from '@/components/read-status'
import { DirectoryShell } from './components'
import {
  DIRECTORY_LISTINGS_KEY,
  DIRECTORY_REMOVAL_REQUESTS_KEY,
  directoryListingKey,
  formatDate,
} from './lib'

type Filter = DirectoryRemovalStatus | 'all'

const STATUS_VARIANT: Record<
  DirectoryRemovalStatus,
  'default' | 'secondary' | 'outline'
> = {
  pending: 'default',
  granted: 'secondary',
  declined: 'outline',
}

export function DirectoryRemovalRequestsPage() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<Filter>('pending')
  const [toGrant, setToGrant] = useState<DirectoryRemovalRequest | null>(null)

  const requestsQuery = useQuery({
    queryKey: [...DIRECTORY_REMOVAL_REQUESTS_KEY, filter],
    queryFn: ({ signal }) =>
      getDirectoryRemovalRequests(
        filter === 'all' ? undefined : filter,
        signal
      ),
  })
  const { data: requests = [], isLoading } = requestsQuery

  const mutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string
      status: DirectoryRemovalStatus
    }) => updateDirectoryRemovalRequest(id, status),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: DIRECTORY_REMOVAL_REQUESTS_KEY,
        }),
        queryClient.invalidateQueries({ queryKey: DIRECTORY_LISTINGS_KEY }),
        queryClient.invalidateQueries({
          queryKey: directoryListingKey(updated.external_id),
        }),
      ])
      toast.success(
        updated.status === 'granted'
          ? 'Granted — the listing is suppressed.'
          : `Marked as ${updated.status}.`
      )
      setToGrant(null)
    },
    onError: () => toast.error('Could not update the request'),
  })

  return (
    <DirectoryShell
      title='Removal requests'
      description='Sent from "Usuń moje dane" on a listing. Granting suppresses the listing; declining leaves it as it is.'
    >
      <Tabs
        value={filter}
        onValueChange={(value) => setFilter(value as Filter)}
      >
        <TabsList>
          <TabsTrigger value='pending'>Pending</TabsTrigger>
          <TabsTrigger value='granted'>Granted</TabsTrigger>
          <TabsTrigger value='declined'>Declined</TabsTrigger>
          <TabsTrigger value='all'>All</TabsTrigger>
        </TabsList>
      </Tabs>

      <ReadStatus query={requestsQuery} label='removal requests' />
      {requestsQuery.isError && !requestsQuery.data ? null : isLoading ? (
        <div className='space-y-3'>
          <Skeleton className='h-28 w-full' />
          <Skeleton className='h-28 w-full' />
        </div>
      ) : requests.length ? (
        <div inert={requestsQuery.isError} className='space-y-3'>
          {requests.map((request) => (
            <article
              key={request.id}
              className='space-y-3 rounded-md border p-4'
            >
              <div className='flex flex-wrap items-start justify-between gap-2'>
                <div className='min-w-0'>
                  <Link
                    to='/directory/$externalId'
                    params={{ externalId: request.external_id }}
                    className='font-medium hover:underline'
                  >
                    {request.studio_name ?? request.external_id}
                  </Link>
                  <p className='text-xs text-muted-foreground'>
                    {formatDate(request.created_at)}
                    {request.listing_is_suppressed
                      ? ' · listing suppressed'
                      : ''}
                  </p>
                </div>
                <Badge
                  variant={STATUS_VARIANT[request.status]}
                  className='capitalize'
                >
                  {request.status}
                </Badge>
              </div>
              <p className='text-sm whitespace-pre-wrap'>{request.message}</p>
              <p className='text-sm break-all text-muted-foreground'>
                {[request.email, request.contact_info]
                  .filter(Boolean)
                  .join(' · ') || 'No contact details'}
              </p>
              {request.status === 'pending' ? (
                <div className='flex gap-2'>
                  <Button size='sm' onClick={() => setToGrant(request)}>
                    Grant and suppress
                  </Button>
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={mutation.isPending}
                    onClick={() =>
                      mutation.mutate({ id: request.id, status: 'declined' })
                    }
                  >
                    Decline
                  </Button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <p className='py-10 text-center text-muted-foreground'>
          No requests here.
        </p>
      )}

      <ConfirmDialog
        open={!requestsQuery.isError && Boolean(toGrant)}
        onOpenChange={(open) => {
          if (!open) setToGrant(null)
        }}
        title='Grant removal request'
        desc={
          toGrant
            ? `"${toGrant.studio_name ?? toGrant.external_id}" disappears from the site. It stays hidden through every import until someone turns suppression off.`
            : ''
        }
        confirmText='Grant and suppress'
        isLoading={mutation.isPending}
        handleConfirm={() => {
          if (toGrant) mutation.mutate({ id: toGrant.id, status: 'granted' })
        }}
      />
    </DirectoryShell>
  )
}
