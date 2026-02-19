import { createFileRoute } from '@tanstack/react-router'
import { AdminUserFormPage } from '@/features/crm-admin/admin-users/form-page'

export const Route = createFileRoute('/_authenticated/admin-users/new')({
  component: () => <AdminUserFormPage mode='create' />,
})
