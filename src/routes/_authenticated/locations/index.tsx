import { createFileRoute } from '@tanstack/react-router'
import { LocationsListPage } from '@/features/crm-admin/locations/list-page'

export const Route = createFileRoute('/_authenticated/locations/')({
  component: LocationsListPage,
})
