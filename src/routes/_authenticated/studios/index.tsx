import { createFileRoute } from '@tanstack/react-router'
import { StudiosListPage } from '@/features/crm-admin/studios/list-page'

export const Route = createFileRoute('/_authenticated/studios/')({
  validateSearch: (input): { studio?: string } =>
    typeof input.studio === 'string' ? { studio: input.studio } : {},
  component: StudiosListPage,
})
