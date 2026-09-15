import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import type { DirectoryListingState } from '@/types/admin-directory'
import { Badge } from '@/components/ui/badge'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { STATE_META } from './lib'

export function StateBadge({ state }: { state: DirectoryListingState }) {
  const meta = STATE_META[state]
  return (
    <Badge variant={meta.variant} className='whitespace-nowrap'>
      {meta.label}
    </Badge>
  )
}

const SECTIONS = [
  { to: '/directory', label: 'Listings' },
  { to: '/directory/cities', label: 'Cities' },
  { to: '/directory/removal-requests', label: 'Removal requests' },
] as const

export function DirectoryShell({
  title,
  description,
  actions,
  children,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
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
        <nav className='flex flex-wrap gap-1 border-b'>
          {SECTIONS.map((section) => (
            <Link
              key={section.to}
              to={section.to}
              activeOptions={{ exact: true, includeSearch: false }}
              className='-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground hover:text-foreground'
              activeProps={{
                className: 'border-primary text-foreground font-medium',
              }}
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div className='min-w-0'>
            <h2 className='text-2xl font-bold tracking-tight break-words'>
              {title}
            </h2>
            {description ? (
              <p className='text-muted-foreground'>{description}</p>
            ) : null}
          </div>
          {actions}
        </div>
        {children}
      </Main>
    </>
  )
}
