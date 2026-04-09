import { createFileRoute } from '@tanstack/react-router'
import { PartnerFormPage } from '@/features/crm-admin/partners/partner-form-page'

export const Route = createFileRoute('/_authenticated/partners/new')({
  component: () => <PartnerFormPage mode='create' />,
})
