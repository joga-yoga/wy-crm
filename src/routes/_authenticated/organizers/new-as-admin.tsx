import { createFileRoute } from '@tanstack/react-router'
import { OrganizerAdminCreatePage } from '@/features/crm-admin/organizers/admin-create-page'

export const Route = createFileRoute('/_authenticated/organizers/new-as-admin')({
  component: OrganizerAdminCreatePage,
})
