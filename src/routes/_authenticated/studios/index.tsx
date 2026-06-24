import { createFileRoute } from '@tanstack/react-router'
import { StudiosListPage } from '@/features/crm-admin/studios/list-page'

export const Route = createFileRoute('/_authenticated/studios/')({
  component: StudiosListPage,
})
