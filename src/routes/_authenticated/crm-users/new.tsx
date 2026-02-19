import { createFileRoute } from '@tanstack/react-router'
import { CRMUserFormPage } from '@/features/crm-admin/crm-users/form-page'

export const Route = createFileRoute('/_authenticated/crm-users/new')({
  component: () => <CRMUserFormPage mode='create' />,
})
