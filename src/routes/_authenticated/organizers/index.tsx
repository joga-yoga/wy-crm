import { createFileRoute } from '@tanstack/react-router'
import { OrganizersListPage } from '@/features/crm-admin/organizers/list-page'

export const Route = createFileRoute('/_authenticated/organizers/')({
  component: OrganizersListPage,
})
