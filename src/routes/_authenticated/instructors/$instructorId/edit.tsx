import { createFileRoute } from '@tanstack/react-router'
import { InstructorFormPage } from '@/features/crm-admin/instructors/form-page'

export const Route = createFileRoute('/_authenticated/instructors/$instructorId/edit')({
  component: InstructorEditRoute,
})

function InstructorEditRoute() {
  const { instructorId } = Route.useParams()
  return <InstructorFormPage mode='edit' instructorId={instructorId} />
}
