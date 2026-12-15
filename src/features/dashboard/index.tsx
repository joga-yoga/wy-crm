import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { getRecentChanges, type RecentChange } from '@/services/api'
import { useAuthStore } from '@/stores/auth-store'
import { hasSuperadminRole } from '@/lib/auth'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ReadStatus } from '@/components/read-status'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'

const sections = {
  user: ['/admin-users', 'App Users'],
  partner: ['/partners', 'Partners'],
  studio: ['/studios', 'Studios'],
  workshop: ['/workshops', 'Workshops'],
  course: ['/courses', 'Courses'],
  retreat: ['/retreats', 'Retreats'],
} as const

function recordLink({ kind, id }: RecentChange) {
  switch (kind) {
    case 'partner':
      return { to: '/partners/$partnerId/edit', params: { partnerId: id } } as const
    case 'user':
      return { to: '/admin-users/$userId/edit', params: { userId: id } } as const
    case 'studio':
      return { to: '/studios', search: { studio: id } } as const
    case 'course':
      return { to: '/courses/$courseId/edit', params: { courseId: id } } as const
    case 'workshop':
      return { to: '/workshops/$eventId/edit', params: { eventId: id } } as const
    case 'retreat':
      return { to: '/retreats/$eventId/edit', params: { eventId: id } } as const
  }
}

function RecentChanges() {
  const query = useQuery({ queryKey: ['admin-recent'], queryFn: getRecentChanges, staleTime: 0 })
  return (
    <>
      <ReadStatus query={query} label='recent changes' />
      {query.isLoading && <p role='status'>Loading recent changes…</p>}
      {query.data && (
        <div className='overflow-hidden rounded-md border' inert={query.isError}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Record</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((item) => {
                const [to, name] = sections[item.kind]
                return (
                  <TableRow key={item.kind + item.id}>
                    <TableCell>
                      <time dateTime={item.at}>{new Date(item.at).toLocaleString()}</time>
                    </TableCell>
                    <TableCell>
                      <Link className='underline underline-offset-4' to={to}>
                        {name}
                      </Link>
                    </TableCell>
                    <TableCell className='break-all whitespace-normal'>
                      <Link className='font-medium underline underline-offset-4' {...recordLink(item)}>
                        {item.label?.trim() || 'Unnamed record · ' + item.id.slice(0, 8)}
                      </Link>
                    </TableCell>
                  </TableRow>
                )
              })}
              {!query.data.length && (
                <TableRow>
                  <TableCell colSpan={3}>No recent changes.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}

export function Dashboard() {
  const admin = useAuthStore((s) => hasSuperadminRole(s.auth.user?.role))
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
      <Main className='space-y-4'>
        <h1 className='text-2xl font-bold tracking-tight'>{admin ? 'Recent changes' : 'Dashboard'}</h1>
        {admin ? (
          <RecentChanges />
        ) : (
          <Link to='/settings' className='underline'>
            Profile
          </Link>
        )}
      </Main>
    </>
  )
}
