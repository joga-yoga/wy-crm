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
import { deleteAdminPartner, getAdminPartners } from '@/services/api'
import { type AdminPartner } from '@/types/admin-partner'
import { RecordSearch } from '../record-search'
import { RecordTable } from '../record-table'
import { useRecordSearch } from '../use-record-search'

const QUERY_KEY = ['admin-partners'] as const

export function PartnersListPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [toDelete, setToDelete] = useState<AdminPartner | null>(null)

  const list = useQuery({ queryKey: QUERY_KEY, queryFn: getAdminPartners })

  const { data = [], isLoading } = list
  const { matches, searchProps } = useRecordSearch('partners', data, (item) => [
    item.user_name, item.user_id,
  ])
  const blocked = list.isError

  const deleteMutation = useMutation({
    mutationFn: deleteAdminPartner,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Partner deleted')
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
            <h2 className='text-2xl font-bold tracking-tight'>Partners</h2>
            <p className='text-muted-foreground'>SUPERADMIN CRUD for partners.</p>
          </div>
          <div className='flex flex-wrap gap-2'>
            <Button asChild variant='outline'>
              <Link to='/partners/new-as-admin'>Add Partner as Admin</Link>
            </Button>
            <Button asChild className='space-x-1'>
              <Link to='/partners/new'>
                <span>Add Partner</span>
                <Plus size={18} />
              </Link>
            </Button>
          </div>
        </div>

        {list.data && <RecordSearch fields='name or user ID' {...searchProps} />}
        <ReadStatus query={list} label='partners' />
        <div
          hidden={list.isError && !list.data}
          inert={blocked}
          className='overflow-hidden rounded-md border'
        >
          <RecordTable>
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
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    {Array.from({ length: 5 }).map((__, cidx) => (
                      <TableCell key={cidx}>
                        <Skeleton className='h-5 w-full max-w-[220px]' />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : matches.length ? (
                matches.map((item) => (
                  <TableRow
                    key={item.id}
                    className='cursor-pointer'
                    onClick={() => navigate({ to: '/partners/$partnerId/edit', params: { partnerId: item.id } })}
                  >
                    <TableCell>{item.user_name || '-'}</TableCell>
                    <TableCell>{item.user_id}</TableCell>
                    <TableCell>{item.phone_number || '-'}</TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <Badge variant={item.phone_verified ? 'default' : 'secondary'}>
                        {item.phone_verified ? 'Verified' : 'Unverified'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className='flex items-center gap-2' onClick={(event) => event.stopPropagation()}>
                        <Button size='icon' variant='outline' asChild>
                          <Link
                            to='/partners/$partnerId/edit'
                            aria-label={`Edit ${item.user_name || item.id}`}
                            params={{ partnerId: item.id }}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Pencil size={16} />
                          </Link>
                        </Button>
                        <Button
                          size='icon'
                          aria-label={`Delete ${item.user_name || item.id}`}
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
                    {searchProps.value.trim() ? 'No matching records.' : 'No partners found.'}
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
        title='Delete Partner'
        desc={toDelete ? `Delete ${toDelete.user_name || toDelete.id}?` : 'Delete partner?'}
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
