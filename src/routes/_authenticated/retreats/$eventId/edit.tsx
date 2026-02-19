import { createFileRoute } from '@tanstack/react-router'
import { RetreatFormPage } from '@/features/crm-admin/retreats/form-page'

export const Route = createFileRoute('/_authenticated/retreats/$eventId/edit')({
  component: RetreatEditRoute,
})

function RetreatEditRoute() {
  const { eventId } = Route.useParams()
  return <RetreatFormPage mode='edit' eventId={eventId} />
}
