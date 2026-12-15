import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_authenticated/dashboard/analytics')({
  beforeLoad: () => {
    throw redirect({ to: '/', replace: true })
  },
})
