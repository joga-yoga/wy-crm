import { createFileRoute } from '@tanstack/react-router'
import { AdminUsersListPage } from '@/features/crm-admin/admin-users/list-page'

function flag(value: unknown) {
  return typeof value === 'boolean' ? value : undefined
}

export const Route = createFileRoute('/_authenticated/admin-users/')({
  validateSearch: (input): { active?: boolean; verified?: boolean; partner?: boolean } => ({
    active: flag(input.active),
    verified: flag(input.verified),
    partner: flag(input.partner),
  }),
  component: AdminUsersListPage,
})
