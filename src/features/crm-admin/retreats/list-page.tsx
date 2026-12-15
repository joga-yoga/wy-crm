import { Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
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
import { deleteAdminRetreat, getAdminRetreats } from '@/services/api'
import { useState } from 'react'
import { type AdminEvent } from '@/types/admin-core'
import { RecordSearch } from '../record-search'
import { RecordTable } from '../record-table'
import { useRecordSearch } from '../use-record-search'

const QUERY_KEY = ['admin-retreats'] as const

export function RetreatsListPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [toDelete, setToDelete] = useState<AdminEvent | null>(null)

  const list = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getAdminRetreats,
  })

  const { data = [], isLoading } = list
  const { matches, searchProps } = useRecordSearch('retreats', data, (item) => [
    item.title, item.partner_id,
  ])
  const blocked = list.isError

  const deleteMutation = useMutation({
    mutationFn: deleteAdminRetreat,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Retreat deleted')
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
            <h2 className='text-2xl font-bold tracking-tight'>Retreats</h2>
            <p className='text-muted-foreground'>SUPERADMIN CRUD for retreats.</p>
          </div>
          <Button asChild className='space-x-1'>
            <Link to='/retreats/new'>
              <span>Add Retreat</span>
              <Plus size={18} />
            </Link>
          </Button>
        </div>

        {list.data && <RecordSearch fields='title or partner ID' {...searchProps} />}
        <ReadStatus query={list} label='retreats' />
        <div
          hidden={list.isError && !list.data}
          inert={blocked}
          className='overflow-hidden rounded-md border'
        >
          <RecordTable>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Partner ID</TableHead>
                <TableHead>Public</TableHead>
                <TableHead>Price</TableHead>
                <TableHead className='w-28'>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    {Array.from({ length: 5 }).map((__, cidx) => (
                      <TableCell key={cidx}>
                        <Skeleton className='h-5 w-full max-w-[180px]' />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : matches.length ? (
                matches.map((item) => (
                  <TableRow
                    key={item.id}
                    className='cursor-pointer'
                    onClick={() => navigate({ to: '/retreats/$eventId/edit', params: { eventId: item.id } })}
                  >
                    <TableCell>{item.title}</TableCell>
                    <TableCell>{item.partner_id}</TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <Badge variant={item.is_public ? 'default' : 'secondary'}>
                        {item.is_public ? 'Public' : 'Private'}
                      </Badge>
                    </TableCell>
                    <TableCell>{item.price ?? '-'}</TableCell>
                    <TableCell>
                      <div className='flex items-center gap-2' onClick={(event) => event.stopPropagation()}>
                        <Button size='icon' variant='outline' asChild>
                          <Link
                            to='/retreats/$eventId/edit'
                            aria-label={`Edit ${item.title || item.id}`}
                            params={{ eventId: item.id }}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Pencil size={16} />
                          </Link>
                        </Button>
                        <Button
                          size='icon'
                          aria-label={`Delete ${item.title || item.id}`}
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
                  <TableCell colSpan={5} className='h-24 text-center'>
                    {searchProps.value.trim() ? 'No matching records.' : 'No retreats found.'}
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
        title='Delete Retreat'
        desc={toDelete ? `Delete ${toDelete.title}?` : 'Delete retreat?'}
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
