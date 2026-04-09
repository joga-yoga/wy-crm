import { createFileRoute } from '@tanstack/react-router'
import { PartnerAdminCreatePage } from '@/features/crm-admin/partners/partner-admin-create-page'

export const Route = createFileRoute('/_authenticated/partners/new-as-admin')({
  component: PartnerAdminCreatePage,
})
