import { isAxiosError } from 'axios'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { getCRMMe } from '@/services/api'
import { SUPERADMIN_ONLY_PATHS } from '@/types/navigation'
import { useAuthStore } from '@/stores/auth-store'
import { hasSuperadminRole } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ location, context }) => {
    const accessToken = useAuthStore.getState().auth.accessToken

    if (!accessToken) {
      throw redirect({
        to: '/sign-in',
        search: {
          redirect: location.href,
        },
      })
    }

    const authState = useAuthStore.getState().auth
    if (!authState.user) {
      try {
        const me = await context.queryClient.fetchQuery({
          queryKey: ['crm-me'],
          queryFn: getCRMMe,
        })
        if (useAuthStore.getState().auth.accessToken !== accessToken)
          throw new Error('Session changed')
        authState.setUser({
          id: me.id,
          accountNo: 'CRM',
          email: me.email,
          role: [me.role],
          exp: Date.now() + 24 * 60 * 60 * 1000,
        })
      } catch (error) {
        if (
          !isAxiosError(error) ||
          error.response?.status !== 401 ||
          useAuthStore.getState().auth.accessToken !== accessToken
        )
          throw error
        authState.reset()
        throw redirect({
          to: '/sign-in',
          search: {
            redirect: location.href,
          },
        })
      }
    }

    const roles = useAuthStore.getState().auth.user?.role
    const isSuperadmin = hasSuperadminRole(roles)
    const isRestricted = SUPERADMIN_ONLY_PATHS.some((path) =>
      location.pathname.toLowerCase().startsWith(path)
    )

    if (isRestricted && !isSuperadmin) {
      throw redirect({ to: '/' })
    }
  },
  errorComponent: SessionError,
  component: StaffLayout,
})

function StaffLayout() {
  const signedIn = useAuthStore((state) => Boolean(state.auth.accessToken))
  return signedIn ? <AuthenticatedLayout /> : null
}

function SessionError() {
  const router = useRouter()
  return (
    <main className='space-y-4 p-6' role='alert'>
      <p>Unable to verify your access. Please try again.</p>
      <Button onClick={() => void router.invalidate()}>Retry</Button>
    </main>
  )
}
