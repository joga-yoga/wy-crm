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
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { deleteAdminInstructor, getAdminInstructors } from '@/services/api'
import { type AdminInstructor } from '@/types/admin-core'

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

  const { data = [], isLoading, isFetching } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getAdminInstructors,
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAdminInstructor,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Instructor deleted')
      setToDelete(null)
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

        <div className='overflow-hidden rounded-md border'>
          <Table>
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
              {isLoading || isFetching ? (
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
                    <TableCell>{item.partner_id}</TableCell>
                    <TableCell className='max-w-[360px] truncate'>{item.description || '-'}</TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <div className='flex items-center gap-2' onClick={(event) => event.stopPropagation()}>
                        <Button size='icon' variant='outline' asChild>
                          <Link
                            to='/instructors/$instructorId/edit'
                            params={{ instructorId: item.id }}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Pencil size={16} />
                          </Link>
                        </Button>
                        <Button
                          size='icon'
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
          </Table>
        </div>
      </Main>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) setToDelete(null)
        }}
        title='Delete Instructor'
        desc={toDelete ? `Delete ${toDelete.name}?` : 'Delete instructor?'}
        destructive
        confirmText='Delete'
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (!toDelete) return
          deleteMutation.mutate(toDelete.id)
        }}
      />
    </>
  )
}
