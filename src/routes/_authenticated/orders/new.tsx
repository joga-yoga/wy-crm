import { createFileRoute } from '@tanstack/react-router'
import { OrderFormPage } from '@/features/crm-admin/orders/form-page'

export const Route = createFileRoute('/_authenticated/orders/new')({
  component: () => <OrderFormPage mode='create' />,
})
