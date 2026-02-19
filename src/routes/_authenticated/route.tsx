import { createFileRoute, redirect } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { hasSuperadminRole } from '@/lib/auth'
import { getCRMMe } from '@/services/api'
import { useAuthStore } from '@/stores/auth-store'
import { SUPERADMIN_ONLY_PATHS } from '@/types/navigation'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ location }) => {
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
        const me = await getCRMMe()
        authState.setUser({
          id: me.id,
          accountNo: 'CRM',
          email: me.email,
          role: [me.role],
          exp: Date.now() + 24 * 60 * 60 * 1000,
        })
      } catch {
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
      location.pathname.startsWith(path)
    )

    if (isRestricted && !isSuperadmin) {
      throw redirect({ to: '/' })
    }
  },
  component: AuthenticatedLayout,
})
