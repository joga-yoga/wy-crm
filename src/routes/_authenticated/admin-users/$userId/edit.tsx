import { createFileRoute } from '@tanstack/react-router'
import { AdminUserFormPage } from '@/features/crm-admin/admin-users/form-page'

export const Route = createFileRoute('/_authenticated/admin-users/$userId/edit')({
  component: AdminUserEditRoute,
})

function AdminUserEditRoute() {
  const { userId } = Route.useParams()
  return <AdminUserFormPage mode='edit' userId={userId} />
}
