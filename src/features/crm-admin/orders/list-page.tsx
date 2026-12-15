import { Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ConfigDrawer } from '@/components/config-drawer'
import { Badge } from '@/components/ui/badge'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ReadStatus } from '@/components/read-status'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { deleteAdminInquiry, getAdminInquiries } from '@/services/api'
import { type AdminInquiry } from '@/types/admin-core'
import { RecordTable } from '../record-table'

const QUERY_KEY = ['admin-inquiries'] as const

const KIND_LABEL: Record<AdminInquiry['kind'], string> = {
  reservation: 'Reservation',
  question: 'Question',
}

export function OrdersListPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [toDelete, setToDelete] = useState<AdminInquiry | null>(null)

  const list = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getAdminInquiries,
  })

  const { data = [], isLoading } = list
  const blocked = list.isError

  const deleteMutation = useMutation({
    mutationFn: deleteAdminInquiry,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Inquiry deleted')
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
            <h2 className='text-2xl font-bold tracking-tight'>Inquiries</h2>
            <p className='text-muted-foreground'>SUPERADMIN CRUD for inquiries (bookings + questions).</p>
          </div>
          <Button asChild className='space-x-1'>
            <Link to='/orders/new'>
              <span>Add Inquiry</span>
              <Plus size={18} />
            </Link>
          </Button>
        </div>

        <ReadStatus query={list} label='orders' />
        <div
          hidden={list.isError && !list.data}
          inert={blocked}
          className='overflow-hidden rounded-md border'
        >
          <RecordTable>
            <TableHeader>
              <TableRow>
                <TableHead>Author</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Kind</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Handled by</TableHead>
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
                    onClick={() => navigate({ to: '/orders/$orderId/edit', params: { orderId: item.id } })}
                  >
                    <TableCell>{item.author?.email || '-'}</TableCell>
                    <TableCell>{item.source_label || item.event_title || '-'}</TableCell>
                    <TableCell>{KIND_LABEL[item.kind]}</TableCell>
                    <TableCell>
                      <Badge variant={item.status === 'handled' ? 'secondary' : 'outline'}>
                        {item.status === 'handled' ? 'Handled' : 'Open'}
                      </Badge>
                    </TableCell>
                    <TableCell>{item.handled_by_label || '-'}</TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <div className='flex items-center gap-2' onClick={(event) => event.stopPropagation()}>
                        <Button size='icon' variant='outline' asChild>
                          <Link
                            to='/orders/$orderId/edit'
                            aria-label={`Edit ${item.id}`}
                            params={{ orderId: item.id }}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Pencil size={16} />
                          </Link>
                        </Button>
                        <Button
                          size='icon'
                          aria-label={`Delete ${item.id}`}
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
                    No inquiries found.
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
          if (!open) setToDelete(null)
        }}
        title='Delete Inquiry'
        desc={toDelete ? `Delete inquiry ${toDelete.id}?` : 'Delete inquiry?'}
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
