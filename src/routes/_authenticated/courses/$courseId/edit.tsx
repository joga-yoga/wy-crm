import { createFileRoute } from '@tanstack/react-router'
import { CourseFormPage } from '@/features/crm-admin/courses/form-page'

export const Route = createFileRoute('/_authenticated/courses/$courseId/edit')({
  component: CourseEditRoute,
})

function CourseEditRoute() {
  const { courseId } = Route.useParams()
  return <CourseFormPage mode='edit' courseId={courseId} />
}
