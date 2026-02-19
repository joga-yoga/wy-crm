import { createFileRoute } from '@tanstack/react-router'
import { RetreatsListPage } from '@/features/crm-admin/retreats/list-page'

export const Route = createFileRoute('/_authenticated/retreats/')({
  component: RetreatsListPage,
})
