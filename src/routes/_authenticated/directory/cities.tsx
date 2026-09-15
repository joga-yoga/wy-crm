import { createFileRoute } from '@tanstack/react-router'
import { DirectoryCitiesPage } from '@/features/crm-admin/directory/cities-page'

export const Route = createFileRoute('/_authenticated/directory/cities')({
  component: DirectoryCitiesPage,
})
