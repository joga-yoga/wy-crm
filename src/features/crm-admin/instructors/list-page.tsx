import { Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ReadStatus } from '@/components/read-status'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  deleteAdminInstructor,
  getAdminInstructors,
  type InstructorDeleteBlockers,
} from '@/services/api'
import { type AdminInstructor } from '@/types/admin-core'
import { RecordTable } from '../record-table'

const BLOCKER_LABELS: Record<string, string> = {
  events: 'event',
  occurrences: 'class',
  schedules: 'schedule',
  classes: 'class template',
}

/** "3 events, 1 class template" — only the kinds that actually have a count. */
function describeBlockers(blockers: InstructorDeleteBlockers): string {
  const parts = Object.entries(blockers)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => {
      const label = BLOCKER_LABELS[kind] ?? kind
      return `${count} ${label}${count === 1 ? '' : 's'}`
    })
  return parts.length > 0 ? parts.join(', ') : 'active classes'
}

const CLAIM_STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'outline'> = {
  claimed: 'default',
  invited: 'secondary',
  invitable: 'outline',
  legacy: 'outline',
}

function ClaimStatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) return <span className='text-muted-foreground text-xs'>—</span>
  return (
    <Badge variant={CLAIM_STATUS_VARIANTS[status] ?? 'outline'} className='capitalize'>
      {status}
    </Badge>
  )
}

const QUERY_KEY = ['admin-instructors'] as const

export function InstructorsListPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [toDelete, setToDelete] = useState<AdminInstructor | null>(null)
  // Set when the API refuses the delete; switches the dialog into force mode.
  const [blockers, setBlockers] = useState<InstructorDeleteBlockers | null>(null)

  const list = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getAdminInstructors,
  })

  const { data = [], isLoading } = list
  const blocked = list.isError

  const deleteMutation = useMutation({
    mutationFn: deleteAdminInstructor,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Instructor deleted')
      setToDelete(null)
      setBlockers(null)
    },
    onError: (error: unknown) => {
      const response = (
        error as { response?: { status?: number; data?: { detail?: unknown } } }
      )?.response
      const detail = response?.data?.detail
      // 409 is not a failure to report and dismiss — it is the prompt to confirm a force
      // delete, so keep the dialog open and re-label it.
      if (response?.status === 409 && typeof detail === 'object' && detail) {
        setBlockers((detail as { blockers?: InstructorDeleteBlockers }).blockers ?? {})
        return
      }
      toast.error('Failed to delete instructor')
    },
  })

  return (
    <>
      <Header fixed>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Instructors</h2>
            <p className='text-muted-foreground'>SUPERADMIN CRUD for instructors.</p>
          </div>
          <Button asChild className='space-x-1'>
            <Link to='/instructors/new'>
              <span>Add Instructor</span>
              <Plus size={18} />
            </Link>
          </Button>
        </div>

        <ReadStatus query={list} label='instructors' />
        <div
          hidden={list.isError && !list.data}
          inert={blocked}
          className='overflow-hidden rounded-md border'
        >
          <RecordTable>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Partner ID</TableHead>
                <TableHead>Bio</TableHead>
                <TableHead className='w-28'>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    {Array.from({ length: 6 }).map((__, cidx) => (
                      <TableCell key={cidx}>
                        <Skeleton className='h-5 w-full max-w-[220px]' />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : data.length ? (
                data.map((item) => (
                  <TableRow
                    key={item.id}
                    className='cursor-pointer'
                    onClick={() =>
                      navigate({ to: '/instructors/$instructorId/edit', params: { instructorId: item.id } })
                    }
                  >
                    <TableCell>{item.name}</TableCell>
                    <TableCell className='text-xs text-muted-foreground'>{item.email || '—'}</TableCell>
                    <TableCell><ClaimStatusBadge status={item.claim_status} /></TableCell>
                    <TableCell>{item.partner_id ?? 'No direct partner'}</TableCell>
                    <TableCell className='text-sm'>
                      {item.description && item.description.length > 120 ? (
                        <details>
                          <summary className='cursor-pointer'>Show full bio</summary>
                          {item.description}
                        </details>
                      ) : item.description || '-'}
                    </TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <div className='flex items-center gap-2' onClick={(event) => event.stopPropagation()}>
                        <Button size='icon' variant='outline' asChild>
                          <Link
                            to='/instructors/$instructorId/edit'
                            aria-label={`Edit ${item.name}`}
                            params={{ instructorId: item.id }}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Pencil size={16} />
                          </Link>
                        </Button>
                        <Button
                          size='icon'
                          aria-label={`Delete ${item.name}`}
                          variant='destructive'
                          onClick={(event) => {
                            event.stopPropagation()
                            setToDelete(item)
                          }}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className='h-24 text-center'>
                    No instructors found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </RecordTable>
        </div>
      </Main>

      <ConfirmDialog
        disabled={blocked}
        open={!blocked && Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null)
            setBlockers(null)
          }
        }}
        title={blockers ? 'Instructor Still Teaches' : 'Delete Instructor'}
        desc={
          blockers
            ? `${toDelete?.name ?? 'This instructor'} is still assigned to ${describeBlockers(blockers)}. Forcing the delete detaches them from those — the classes and their bookings stay, only the attribution is lost.`
            : toDelete
              ? `Delete ${toDelete.name}?`
              : 'Delete instructor?'
        }
        destructive
        confirmText={blockers ? 'Force Delete' : 'Delete'}
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (!toDelete) return
          deleteMutation.mutate({ id: toDelete.id, force: blockers !== null })
        }}
      />
    </>
  )
}
