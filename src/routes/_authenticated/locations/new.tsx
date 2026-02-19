import { createFileRoute } from '@tanstack/react-router'
import { LocationFormPage } from '@/features/crm-admin/locations/form-page'

export const Route = createFileRoute('/_authenticated/locations/new')({
  component: () => <LocationFormPage mode='create' />,
})
