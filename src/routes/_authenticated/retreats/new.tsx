import { createFileRoute } from '@tanstack/react-router'
import { RetreatFormPage } from '@/features/crm-admin/retreats/form-page'

export const Route = createFileRoute('/_authenticated/retreats/new')({
  component: () => <RetreatFormPage mode='create' />,
})
