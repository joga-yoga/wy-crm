import { createFileRoute } from '@tanstack/react-router'
import { PartnersListPage } from '@/features/crm-admin/partners/partners-list-page'

export const Route = createFileRoute('/_authenticated/partners/')({
  component: PartnersListPage,
})
