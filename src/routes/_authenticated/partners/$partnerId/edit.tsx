import { createFileRoute } from '@tanstack/react-router'
import { PartnerFormPage } from '@/features/crm-admin/partners/partner-form-page'

export const Route = createFileRoute('/_authenticated/partners/$partnerId/edit')({
  component: PartnerEditRoute,
})

function PartnerEditRoute() {
  const { partnerId } = Route.useParams()
  return <PartnerFormPage mode='edit' partnerId={partnerId} />
}
