import { createFileRoute } from '@tanstack/react-router'
import { WorkshopFormPage } from '@/features/crm-admin/workshops/form-page'

export const Route = createFileRoute('/_authenticated/workshops/$eventId/edit')({
  component: WorkshopEditRoute,
})

function WorkshopEditRoute() {
  const { eventId } = Route.useParams()
  return <WorkshopFormPage mode='edit' eventId={eventId} />
}
