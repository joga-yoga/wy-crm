import { useEffect } from 'react'
import { type QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, useLocation } from '@tanstack/react-router'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { Toaster } from '@/components/ui/sonner'
import { NavigationProgress } from '@/components/navigation-progress'
import { GeneralError } from '@/features/errors/general-error'
import { NotFoundError } from '@/features/errors/not-found-error'

function PageTitle() {
  const section = useLocation({ select: (location) => location.pathname.split('/')[1] })
  useEffect(() => {
    const names: Record<string, string> = {
      '': 'Dashboard',
      'admin-users': 'App Users',
      'crm-users': 'CRM Users',
      directory: 'Studio directory',
    }
    document.title =
      'WY CRM · ' + (names[section] ?? section.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()))
  }, [section])
  return null
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  component: () => {
    return (
      <>
        <PageTitle />
        <NavigationProgress />
        <Outlet />
        <Toaster duration={5000} />
        {import.meta.env.MODE === 'development' && (
          <>
            <ReactQueryDevtools buttonPosition='bottom-left' />
            <TanStackRouterDevtools position='bottom-right' />
          </>
        )}
      </>
    )
  },
  notFoundComponent: NotFoundError,
  errorComponent: GeneralError,
})
