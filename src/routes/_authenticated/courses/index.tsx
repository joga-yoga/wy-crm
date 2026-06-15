import { createFileRoute } from '@tanstack/react-router'
import { CoursesListPage } from '@/features/crm-admin/courses/list-page'

export const Route = createFileRoute('/_authenticated/courses/')({
  component: CoursesListPage,
})
