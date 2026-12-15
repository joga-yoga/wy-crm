import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { getAdminUsers, getCRMUsers } from '@/services/api'
import { type AdminUser } from '@/types/admin-user'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ReadStatus } from '@/components/read-status'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { RemovalDialog } from '@/features/crm-admin/removal-dialog'
import { RecordSearch } from '../record-search'
import { RecordTable } from '../record-table'
import { useRecordSearch } from '../use-record-search'

const route = getRouteApi('/_authenticated/admin-users/')
const fields = { active: 'Active', verified: 'Email verified', partner: 'Has partner' } as const
const QUERY_KEY = ['admin-users'] as const

export function AdminUsersListPage() {
  const navigate = useNavigate()
  const [toDelete, setToDelete] = useState<AdminUser | null>(null)

  const list = useQuery({ queryKey: QUERY_KEY, queryFn: getAdminUsers })
  const managers = useQuery({ queryKey: ['crm-users'], queryFn: getCRMUsers })

  const { data: crmUsers = [] } = managers
  const crmUserById = new Map(crmUsers.map((crmUser) => [crmUser.id, crmUser]))

  const { data = [], isLoading } = list
  const search = useRef<HTMLDivElement>(null)
  const filters = route.useSearch()
  const setSearch = route.useNavigate()
  const filtered = data.filter(
    (user) =>
      (filters.active === undefined || user.is_active === filters.active) &&
      (filters.verified === undefined || user.is_verified === filters.verified) &&
      (filters.partner === undefined || !!user.partner_id === filters.partner)
  )
  const { matches, searchProps } = useRecordSearch('admin-users', filtered, (item) => [item.email, item.id])
  const blocked = list.isError || managers.isError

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
            <h2 className='text-2xl font-bold tracking-tight'>App Users</h2>
            <p className='text-muted-foreground'>SUPERADMIN CRUD for marketplace users.</p>
          </div>
          <Button asChild className='space-x-1'>
            <Link to='/admin-users/new'>
              <span>Add User</span>
              <Plus size={18} />
            </Link>
          </Button>
        </div>

        <div ref={search} className='flex flex-wrap items-center gap-3'>
          <RecordSearch fields='email or ID' {...searchProps} />
          {(Object.keys(fields) as (keyof typeof fields)[]).map((field) => (
            <label key={field} className='flex items-center gap-2 text-sm'>
              {fields[field]}
              <select
                className='rounded-md border bg-background p-2'
                value={String(filters[field] ?? '')}
                onChange={(event) => {
                  const value = event.target.value
                  void setSearch({
                    search: { ...filters, [field]: value === '' ? undefined : value === 'true' },
                    replace: true,
                  })
                }}
              >
                <option value=''>All</option>
                <option value='true'>Yes</option>
                <option value='false'>No</option>
              </select>
            </label>
          ))}
        </div>
        <ReadStatus query={list} label='app users' />
        <ReadStatus query={managers} label='CRM managers' />
        <div
          hidden={list.isError && !list.data}
          inert={blocked}
          className='overflow-hidden rounded-md border'
        >
          <RecordTable>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Managed by</TableHead>
                <TableHead>Active</TableHead>
                <TableHead>Email verified</TableHead>
                <TableHead>Phone verified</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead>Partner</TableHead>
                <TableHead className='w-28'>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    {Array.from({ length: 8 }).map((__, cidx) => (
                      <TableCell key={cidx}>
                        <Skeleton className='h-5 w-full max-w-[220px]' />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : matches.length ? (
                matches.map((item) => {
                  const manager = item.managed_by_crm_user_id
                    ? crmUserById.get(item.managed_by_crm_user_id) || null
                    : null

                  return (
                    <TableRow
                      key={item.id}
                      className='cursor-pointer'
                      onClick={() =>
                        navigate({ to: '/admin-users/$userId/edit', params: { userId: item.id } })
                      }
                    >
                      <TableCell>
                        {item.email}
                        <div className='text-xs text-muted-foreground'>{item.id}</div>
                      </TableCell>
                      <TableCell>{manager ? `${manager.full_name} (${manager.email})` : '-'}</TableCell>
                      <TableCell>
                        <Badge variant={item.is_active ? 'default' : 'secondary'}>
                          {item.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={item.is_verified ? 'default' : 'secondary'}>
                          {item.is_verified ? 'Verified' : 'Unverified'}
                        </Badge>
                      </TableCell>
                      <TableCell>{item.phone_verified ? 'Yes' : 'No'}</TableCell>
                      <TableCell>{new Date(item.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>{item.partner_id ?? '—'}</TableCell>
                      <TableCell>
                        <div className='flex items-center gap-2' onClick={(event) => event.stopPropagation()}>
                          <Button size='icon' variant='outline' asChild>
                            <Link
                              to='/admin-users/$userId/edit'
                              aria-label={`Edit ${item.email}`}
                              params={{ userId: item.id }}
                              onClick={(event) => event.stopPropagation()}
                            >
                              <Pencil size={16} />
                            </Link>
                          </Button>
                          <Button
                            size='icon'
                            aria-label={`Delete ${item.email}`}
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
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className='h-24 text-center'>
                    No users found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </RecordTable>
        </div>
      </Main>

      {toDelete && !blocked && (
        <RemovalDialog
          target={{ scope: 'account', id: toDelete.id }}
          onClose={() => {
            setToDelete(null)
            requestAnimationFrame(() =>
              search.current?.querySelector('input')?.focus({ preventScroll: true })
            )
          }}
        />
      )}
    </>
  )
}
