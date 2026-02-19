import { createFileRoute } from '@tanstack/react-router'
import { OrganizerFormPage } from '@/features/crm-admin/organizers/form-page'

export const Route = createFileRoute('/_authenticated/organizers/$organizerId/edit')({
  component: OrganizerEditRoute,
})

function OrganizerEditRoute() {
  const { organizerId } = Route.useParams()
  return <OrganizerFormPage mode='edit' organizerId={organizerId} />
}
