import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_authenticated/dashboard/overview')({
  beforeLoad: () => {
    throw redirect({ to: '/', replace: true })
  },
})
