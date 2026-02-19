import { createFileRoute } from '@tanstack/react-router'
import { AdminUsersListPage } from '@/features/crm-admin/admin-users/list-page'

export const Route = createFileRoute('/_authenticated/admin-users/')({
  component: AdminUsersListPage,
})
