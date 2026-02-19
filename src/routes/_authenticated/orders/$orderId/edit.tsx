import { createFileRoute } from '@tanstack/react-router'
import { OrderFormPage } from '@/features/crm-admin/orders/form-page'

export const Route = createFileRoute('/_authenticated/orders/$orderId/edit')({
  component: OrderEditRoute,
})

function OrderEditRoute() {
  const { orderId } = Route.useParams()
  return <OrderFormPage mode='edit' orderId={orderId} />
}
