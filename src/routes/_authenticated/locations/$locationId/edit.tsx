import { createFileRoute } from '@tanstack/react-router'
import { LocationFormPage } from '@/features/crm-admin/locations/form-page'

export const Route = createFileRoute('/_authenticated/locations/$locationId/edit')({
  component: LocationEditRoute,
})

function LocationEditRoute() {
  const { locationId } = Route.useParams()
  return <LocationFormPage mode='edit' locationId={locationId} />
}
