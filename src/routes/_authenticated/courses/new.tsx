import { createFileRoute } from '@tanstack/react-router'
import { CourseFormPage } from '@/features/crm-admin/courses/form-page'

export const Route = createFileRoute('/_authenticated/courses/new')({
  component: () => <CourseFormPage mode='create' />,
})
