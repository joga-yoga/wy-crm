import { createFileRoute } from '@tanstack/react-router'
import { WorkshopsListPage } from '@/features/crm-admin/workshops/list-page'

export const Route = createFileRoute('/_authenticated/workshops/')({
  component: WorkshopsListPage,
})
