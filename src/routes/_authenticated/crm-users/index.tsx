import { createFileRoute } from '@tanstack/react-router'
import { CRMUsersListPage } from '@/features/crm-admin/crm-users/list-page'

export const Route = createFileRoute('/_authenticated/crm-users/')({
  component: CRMUsersListPage,
})
