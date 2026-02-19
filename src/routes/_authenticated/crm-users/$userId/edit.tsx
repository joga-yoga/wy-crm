import { createFileRoute } from '@tanstack/react-router'
import { CRMUserFormPage } from '@/features/crm-admin/crm-users/form-page'

export const Route = createFileRoute('/_authenticated/crm-users/$userId/edit')({
  component: CRMUserEditRoute,
})

function CRMUserEditRoute() {
  const { userId } = Route.useParams()
  return <CRMUserFormPage mode='edit' userId={userId} />
}
