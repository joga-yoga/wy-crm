import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import {
  createCRMUser,
  getCRMUsers,
  updateCRMUser,
} from '@/services/api'
import { type CRMUser } from '@/types/crm-user'
import { CRMUsersTable } from './components/crm-users-table'
import { UserForm } from './components/user-form'

const CRM_USERS_QUERY_KEY = ['crm-users'] as const

export function CRMUsers() {
  const queryClient = useQueryClient()

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<CRMUser | null>(null)

  const {
    data: crmUsers = [],
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: CRM_USERS_QUERY_KEY,
    queryFn: getCRMUsers,
  })

  const createMutation = useMutation({
    mutationFn: createCRMUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CRM_USERS_QUERY_KEY })
      toast.success('CRM user created')
      setIsFormOpen(false)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: CRMUser['id']
      payload: Partial<Pick<CRMUser, 'role' | 'is_active'>>
    }) => updateCRMUser(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CRM_USERS_QUERY_KEY })
      toast.success('CRM user updated')
      setCurrentUser(null)
      setIsFormOpen(false)
    },
  })

  const handleCreate = () => {
    setCurrentUser(null)
    setIsFormOpen(true)
  }

  return (
    <>
      <Header fixed>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>CRM Users</h2>
            <p className='text-muted-foreground'>
              Manage internal staff accounts and permissions.
            </p>
          </div>

          <Button className='space-x-1' onClick={handleCreate}>
            <span>Add User</span>
            <Plus size={18} />
          </Button>
        </div>

        <CRMUsersTable
          data={crmUsers}
          isLoading={isLoading || isFetching}
          isStatusUpdating={updateMutation.isPending}
          onEdit={(user) => {
            setCurrentUser(user)
            setIsFormOpen(true)
          }}
          onToggleStatus={(user, isActive) => {
            updateMutation.mutate(
              { id: user.id, payload: { is_active: isActive } },
              {
                onSuccess: async () => {
                  await queryClient.invalidateQueries({
                    queryKey: CRM_USERS_QUERY_KEY,
                  })
                  toast.success(
                    `User marked as ${isActive ? 'active' : 'inactive'}`
                  )
                },
              }
            )
          }}
        />
      </Main>

      <UserForm
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        currentUser={currentUser}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmit={async (values) => {
          if (currentUser) {
            await updateMutation.mutateAsync({
              id: currentUser.id,
              payload: {
                role: values.role,
                is_active: values.is_active,
              },
            })
            return
          }

          await createMutation.mutateAsync(values)
        }}
      />
    </>
  )
}
