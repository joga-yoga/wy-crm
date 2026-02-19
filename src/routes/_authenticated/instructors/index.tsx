import { createFileRoute } from '@tanstack/react-router'
import { InstructorsListPage } from '@/features/crm-admin/instructors/list-page'

export const Route = createFileRoute('/_authenticated/instructors/')({
  component: InstructorsListPage,
})
