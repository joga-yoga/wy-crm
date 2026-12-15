import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { AxiosError } from 'axios'
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { handleServerError } from '@/lib/handle-server-error'
import { DirectionProvider } from './context/direction-provider'
import { FontProvider } from './context/font-provider'
import { ThemeProvider } from './context/theme-provider'
// Generated Routes
import { routeTree } from './routeTree.gen'
// Styles
import './styles/index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      networkMode: 'always',
      refetchOnWindowFocus: import.meta.env.PROD,
      staleTime: 10_000,
    },
    mutations: {
      networkMode: 'always',
      retry: false,
      onError: handleServerError,
    },
  },
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (!(error instanceof AxiosError)) return
      if (error.response?.status === 403) {
        // A forbidden refresh must not leave the previous result accessible.
        query.setState({ data: undefined, dataUpdatedAt: 0 })
      }
      if (query.isActive()) checkSession(error)
    },
  }),
  mutationCache: new MutationCache({
    onError: checkSession,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-recent'] })
    },
  }),
})

function checkSession(error: unknown) {
  if (!(error instanceof AxiosError) || error.response?.status !== 401) return
  const auth = useAuthStore.getState().auth
  if (
    !auth.accessToken ||
    error.config?.headers.Authorization !== `Bearer ${auth.accessToken}`
  )
    return
  auth.reset()
  toast.error('Session expired!')
  const redirect = router.history.location.href
  void router.navigate({ to: '/sign-in', search: { redirect }, replace: true })
}

useAuthStore.subscribe(({ auth }, previous) => {
  if (auth.accessToken !== previous.auth.accessToken) queryClient.clear()
})

// Create a new router instance
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultRemountDeps: ({ routeId, params }) =>
    routeId.endsWith('/edit') ? params : undefined,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
})

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Render the app
const rootElement = document.getElementById('root')!
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <FontProvider>
            <DirectionProvider>
              <RouterProvider router={router} />
            </DirectionProvider>
          </FontProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}
