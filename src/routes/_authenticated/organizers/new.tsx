import { createFileRoute } from '@tanstack/react-router'
import { OrganizerFormPage } from '@/features/crm-admin/organizers/form-page'

export const Route = createFileRoute('/_authenticated/organizers/new')({
  component: () => <OrganizerFormPage mode='create' />,
})
