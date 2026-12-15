import { createFileRoute } from '@tanstack/react-router'
import { Dashboard } from '@/features/dashboard'

export const Route = createFileRoute('/_authenticated/')({
  validateSearch: (search): { tab?: 'analytics' } =>
    search.tab === 'analytics' ? { tab: 'analytics' } : {},
  component: Dashboard,
})
