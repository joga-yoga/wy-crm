import { useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { confirmRemoval, previewRemoval } from '@/services/api'
import type { RemovalTarget } from '@/types/removal'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReadStatus } from '@/components/read-status'

function Counts({ heading, items }: { heading: string; items: Record<string, number> }) {
  if (!Object.keys(items).length) return null
  return (
    <div>
      <h3 className='text-sm font-semibold'>{heading}</h3>
      <ul className='grid gap-x-4 text-sm sm:grid-cols-2'>
        {Object.entries(items).map(([item, count]) => (
          <li key={item} className='flex justify-between gap-2'>
            <span className='capitalize'>{item.replace(/_/g, ' ')}</span>
            <strong>{count}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

type Props = { target: RemovalTarget; onClose: () => void }
export function RemovalDialog(props: Props) {
  return <Review key={JSON.stringify(props.target)} {...props} />
}

function Review({ target: initial, onClose }: Props) {
  const [target, setTarget] = useState(initial)
  const [message, setMessage] = useState('')
  const pending = useRef(false)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['removal-preview', target],
    queryFn: ({ signal }) => previewRemoval(target, signal),
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const data = query.data
  async function refresh() {
    // Inactive editors must not briefly show removed or detached records.
    const predicate = ({ queryKey }: { queryKey: readonly unknown[] }) =>
      /^(admin-|directory-)/.test(String(queryKey[0]))
    client.removeQueries({ type: 'inactive', predicate })
    await client.invalidateQueries({ predicate })
  }
  const mutation = useMutation({
    mutationFn: confirmRemoval,
    retry: false,
    gcTime: 0,
    onSuccess: async (receipt) => {
      if (receipt.cleanup_failed)
        toast.warning(
          `Deleted. Media cleanup failed for ${receipt.cleanup_failed} file(s). Contact support before further cleanup.`,
          { duration: 12000 }
        )
      else if (receipt.media_retained) toast.success('Deleted. Files still in use were kept.')
      else toast.success(target.scope === 'membership' ? 'Membership removed' : 'Deleted')
      if (receipt.catalogue_refresh_failed)
        toast.warning(
          'Deletion committed. Public pages may still show old data. Contact support and do not retry.',
          { duration: 12000 }
        )
      await refresh()
      onClose()
    },
    onError: async (error) => {
      const status = isAxiosError(error) ? error.response?.status : undefined
      if (status === 409) {
        setMessage('The records changed or are in use. Review the refreshed preview before confirming again.')
        await query.refetch()
      } else {
        await refresh()
        onClose()
        toast.error(
          status === 403
            ? 'Access denied.'
            : 'Removal could not be confirmed. Check the refreshed list before taking another action.'
        )
      }
    },
    onSettled: () => {
      pending.current = false
    },
  })
  const accountId = data?.account_id
  const linkChanged =
    initial.scope === 'partner' && target.scope === 'account' && data?.partner_id !== initial.id
  const disabled = !data || !!data.blockers.length || linkChanged || query.isFetching || query.isError
  const action =
    target.scope === 'account' && data?.partner_id
      ? 'Delete account and partner'
      : target.scope === 'membership'
        ? 'Remove membership'
        : target.scope === 'class'
          ? 'Delete entire series'
          : target.scope === 'instructor' && target.detach_teaching
            ? 'Detach and delete instructor'
            : 'Delete ' + target.scope
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending.current) onClose()
      }}
      title='Review removal'
      desc={
        target.scope === 'membership'
          ? 'Only this membership will be removed. This cannot be undone.'
          : 'Review the affected records before confirming. This cannot be undone.'
      }
      className='max-h-[90dvh] overflow-y-auto sm:max-w-xl'
      destructive
      confirmText={action}
      disabled={disabled}
      isLoading={mutation.isPending}
      handleConfirm={() => {
        if (!data || disabled || pending.current) return
        pending.current = true
        mutation.mutate({ target: data.target, revision: data.revision })
      }}
    >
      <ReadStatus query={query} label='removal preview' />
      {query.isLoading && <p role='status'>Checking owners and dependencies…</p>}
      {message && <p role='alert'>{message}</p>}
      {data && !query.isError && (
        <div className='space-y-3 text-sm [overflow-wrap:anywhere] break-words'>
          <div>
            <p className='font-semibold'>
              <span className='capitalize'>{target.scope}</span> · {data.label}
            </p>
            <p>{target.id}</p>
            {data.owners.map((owner) => (
              <p key={owner}>Owner · {owner}</p>
            ))}
            {data.partner_id && <p>Partner · {data.partner_id}</p>}
            {data.account_id && <p>App User · {data.account_id}</p>}
          </div>
          {data.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
          {linkChanged && (
            <p role='alert'>
              This account is no longer linked to the selected partner. Close and reopen the record.
            </p>
          )}
          {data.blockers.length > 0 && (
            <div role='alert' className='space-y-1 text-destructive'>
              <strong>Removal blocked</strong>
              {data.blockers.map((reason) => (
                <p key={reason}>{reason}</p>
              ))}
            </div>
          )}
          <Counts heading='Review carefully' items={data.impact} />
          <Counts heading='Delete' items={data.remove} />
          <Counts heading='Remove links or adjust access' items={data.detach} />
          <Counts heading='Keep' items={data.keep} />
          {!!data.media_count && <p>Files to remove after commit if still unused · {data.media_count}</p>}
          {initial.scope === 'partner' && accountId && (
            <Button
              variant='outline'
              type='button'
              disabled={mutation.isPending}
              onClick={() =>
                setTarget(target.scope === 'account' ? initial : { scope: 'account', id: accountId })
              }
            >
              {target.scope === 'account' ? 'Keep app account' : 'Review full account removal'}
            </Button>
          )}
          {target.scope === 'account' && data.partner_id && initial.scope === 'account' && (
            <Link className='block underline' to='/partners'>
              Open Partners to remove only the business profile
            </Link>
          )}
          {target.scope === 'instructor' && (target.detach_teaching || data.can_detach_teaching) && (
            <Button
              variant='outline'
              type='button'
              disabled={mutation.isPending}
              onClick={() => setTarget({ ...target, detach_teaching: !target.detach_teaching })}
            >
              {target.detach_teaching ? 'Keep teaching assignments' : 'Review detaching from classes'}
            </Button>
          )}
        </div>
      )}
    </ConfirmDialog>
  )
}
