import { createFileRoute } from '@tanstack/react-router'
import { OrdersListPage } from '@/features/crm-admin/orders/list-page'

export const Route = createFileRoute('/_authenticated/orders/')({
  component: OrdersListPage,
})
