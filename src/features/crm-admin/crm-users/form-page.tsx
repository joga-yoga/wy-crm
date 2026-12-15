import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { Header } from '@/components/layout/header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { createCRMUser, getCRMUser, updateCRMUser } from '@/services/api'
import { UserRole } from '@/types/crm-user'
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'

const schema = z.object({
  full_name: z.string().trim().min(1, 'Full name is required'),
  email: z.email({ error: 'Invalid email' }).trim(),
  role: z.nativeEnum(UserRole),
  is_active: z.boolean(),
})

type Values = z.infer<typeof schema>

type CRMUserFormPageProps = {
  mode: 'create' | 'edit'
  userId?: string
}

export function CRMUserFormPage({ mode, userId }: CRMUserFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useEditorNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: '',
      email: '',
      role: UserRole.SUPPORT,
      is_active: true,
    },
  })

  const crmUserQuery = useQuery({
    queryKey: ['crm-user', userId],
    queryFn: ({ signal }) => getCRMUser(userId as string, signal),
    enabled: isEdit && Boolean(userId),
  })
  const crmUser = crmUserQuery.data

  const { isDirty } = form.formState
  useEffect(() => {
    if (isDirty || !isEdit || !crmUser) return
    form.reset({
      full_name: crmUser.full_name,
      email: crmUser.email,
      role: crmUser.role,
      is_active: crmUser.is_active,
    })
  }, [isDirty, crmUser, form, isEdit])

  const createMutation = useMutation({
    mutationFn: createCRMUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['crm-users'] })
      toast.success('CRM user created')
      navigate({ to: '/crm-users' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { role: UserRole; is_active: boolean } }) =>
      updateCRMUser(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['crm-user', userId], refetchType: 'none' })
      await queryClient.invalidateQueries({ queryKey: ['crm-users'] })
      toast.success('CRM user updated')
      navigate({ to: '/crm-users' })
    },
  })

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

      <EditorMain className='max-w-2xl' reads={isEdit ? [crmUserQuery] : []}>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>{isEdit ? 'Edit CRM User' : 'Create CRM User'}</h2>
          {isEdit ? <EntityJsonModal entityName='CRM User' data={crmUser} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => {
              if (isEdit) {
                updateMutation.mutate({
                  id: userId as string,
                  payload: { role: values.role, is_active: values.is_active },
                })
                return
              }

              createMutation.mutate(values)
            })}
          >
            <FormField
              control={form.control}
              name='full_name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={isEdit} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='email'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input {...field} type='email' disabled={isEdit} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='role'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={(value) => field.onChange(value as UserRole)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder='Select role' />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(UserRole).map((role) => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='is_active'
              render={({ field }) => (
                <FormItem className='flex items-center justify-between rounded-md border p-3'>
                  <FormLabel>Status</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/crm-users' })}>
                Cancel
              </Button>
              <Button type='submit' disabled={createMutation.isPending || updateMutation.isPending}>
                Save
              </Button>
            </div>
          </form>
        </Form>
      </EditorMain>
    </>
  )
}
