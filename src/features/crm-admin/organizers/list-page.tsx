import { Link } from '@tanstack/react-router'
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
import { deleteAdminOrganizer, getAdminOrganizers } from '@/services/api'
import { type AdminOrganizer } from '@/types/admin-organizer'

const QUERY_KEY = ['admin-organizers'] as const

export function OrganizersListPage() {
  const queryClient = useQueryClient()
  const [toDelete, setToDelete] = useState<AdminOrganizer | null>(null)

  const { data = [], isLoading, isFetching } = useQuery({ queryKey: QUERY_KEY, queryFn: getAdminOrganizers })

  const deleteMutation = useMutation({
    mutationFn: deleteAdminOrganizer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Organizer deleted')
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
            <h2 className='text-2xl font-bold tracking-tight'>Organizers</h2>
            <p className='text-muted-foreground'>SUPERADMIN CRUD for organizers.</p>
          </div>
          <div className='flex flex-wrap gap-2'>
            <Button asChild variant='outline'>
              <Link to='/organizers/new-as-admin'>Add Organizer as Admin</Link>
            </Button>
            <Button asChild className='space-x-1'>
              <Link to='/organizers/new'>
                <span>Add Organizer</span>
                <Plus size={18} />
              </Link>
            </Button>
          </div>
        </div>

        <div className='overflow-hidden rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>User ID</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Verified</TableHead>
                <TableHead className='w-28'>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || isFetching ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    {Array.from({ length: 5 }).map((__, cidx) => (
                      <TableCell key={cidx}>
                        <Skeleton className='h-5 w-full max-w-[220px]' />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : data.length ? (
                data.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.name || '-'}</TableCell>
                    <TableCell>{item.user_id}</TableCell>
                    <TableCell>{item.phone_number || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={item.phone_verified ? 'default' : 'secondary'}>
                        {item.phone_verified ? 'Verified' : 'Unverified'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className='flex items-center gap-2'>
                        <Button size='icon' variant='outline' asChild>
                          <Link to='/organizers/$organizerId/edit' params={{ organizerId: item.id }}>
                            <Pencil size={16} />
                          </Link>
                        </Button>
                        <Button
                          size='icon'
                          variant='destructive'
                          onClick={() => setToDelete(item)}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className='h-24 text-center'>
                    No organizers found.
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
        title='Delete Organizer'
        desc={toDelete ? `Delete ${toDelete.name || toDelete.id}?` : 'Delete organizer?'}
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
