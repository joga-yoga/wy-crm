import { createFileRoute } from '@tanstack/react-router'
import { WorkshopFormPage } from '@/features/crm-admin/workshops/form-page'

export const Route = createFileRoute('/_authenticated/workshops/new')({
  component: () => <WorkshopFormPage mode='create' />,
})
