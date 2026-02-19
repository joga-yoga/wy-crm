import { createFileRoute } from '@tanstack/react-router'
import { InstructorFormPage } from '@/features/crm-admin/instructors/form-page'

export const Route = createFileRoute('/_authenticated/instructors/new')({
  component: () => <InstructorFormPage mode='create' />,
})
