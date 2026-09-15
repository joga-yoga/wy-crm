import { createFileRoute } from '@tanstack/react-router'
import { DirectoryListingEditPage } from '@/features/crm-admin/directory/listing-edit-page'

export const Route = createFileRoute('/_authenticated/directory/$externalId')({
  component: DirectoryListingEditRoute,
})

function DirectoryListingEditRoute() {
  const { externalId } = Route.useParams()
  // Keyed so moving between listings starts a fresh form rather than carrying edits across.
  return <DirectoryListingEditPage key={externalId} externalId={externalId} />
}
