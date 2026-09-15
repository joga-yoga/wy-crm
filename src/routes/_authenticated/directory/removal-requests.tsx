import { createFileRoute } from '@tanstack/react-router'
import { DirectoryRemovalRequestsPage } from '@/features/crm-admin/directory/removal-requests-page'

export const Route = createFileRoute(
  '/_authenticated/directory/removal-requests'
)({
  component: DirectoryRemovalRequestsPage,
})
