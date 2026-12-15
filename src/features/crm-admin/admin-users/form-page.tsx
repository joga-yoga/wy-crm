import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { Header } from '@/components/layout/header'
import { ManagedByCrmUserField } from '@/components/managed-by-crm-user-field'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { createAdminUser, getAdminUser, updateAdminUser } from '@/services/api'
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'

const schema = z.object({
  email: z.email({ error: 'Invalid email' }),
  password: z.string(),
  phone_number: z.string(),
  phone_verified: z.boolean(),
  is_active: z.boolean(),
  is_verified: z.boolean(),
  managed_by_crm_user_id: z.string(),
})

type Values = z.infer<typeof schema>

type AdminUserFormPageProps = {
  mode: 'create' | 'edit'
  userId?: string
}

export function AdminUserFormPage({ mode, userId }: AdminUserFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useEditorNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      phone_number: '',
      phone_verified: false,
      is_active: true,
      is_verified: false,
      managed_by_crm_user_id: '',
    },
  })

  const adminUserQuery = useQuery({
    queryKey: ['admin-user', userId],
    queryFn: ({ signal }) => getAdminUser(userId as string, signal),
    enabled: isEdit && Boolean(userId),
  })
  const adminUser = adminUserQuery.data
  const { isDirty } = form.formState
  useEffect(() => {
    if (isDirty || !isEdit || !adminUser) return
    form.reset({
      email: adminUser.email,
      password: '',
      phone_number: adminUser.phone_number || '',
      phone_verified: adminUser.phone_verified,
      is_active: adminUser.is_active,
      is_verified: adminUser.is_verified,
      managed_by_crm_user_id: adminUser.managed_by_crm_user_id || '',
    })
  }, [isDirty, adminUser, form, isEdit])

  const createMutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('User created')
      navigate({ to: '/admin-users' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminUser(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-user', userId], refetchType: 'none' })
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('User updated')
      navigate({ to: '/admin-users' })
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

      <EditorMain className='max-w-2xl' reads={isEdit ? [adminUserQuery] : []}>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>{isEdit ? 'Edit User' : 'Create User'}</h2>
          {isEdit ? <EntityJsonModal entityName='User' data={adminUser} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => {
              if (isEdit) {
                updateMutation.mutate({
                  id: userId as string,
                  payload: {
                    email: values.email,
                    phone_number: values.phone_number || null,
                    phone_verified: values.phone_verified,
                    is_active: values.is_active,
                    is_verified: values.is_verified,
                    managed_by_crm_user_id: values.managed_by_crm_user_id || null,
                    ...(values.password ? { password: values.password } : {}),
                  },
                })
                return
              }

              if (!values.password) {
                form.setError('password', { message: 'Password is required' })
                return
              }

              createMutation.mutate(values)
            })}
          >
            <FormField
              control={form.control}
              name='managed_by_crm_user_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Managed by CRM user</FormLabel>
                  <FormControl>
                    <ManagedByCrmUserField value={field.value} onChange={field.onChange} />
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
                    <Input {...field} type='email' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='password'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password {isEdit ? '(optional)' : ''}</FormLabel>
                  <FormControl>
                    <Input {...field} type='password' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='phone_number'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone number</FormLabel>
                  <FormControl>
                    <Input {...field} type='tel' autoComplete='tel' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='phone_verified'
              render={({ field }) => (
                <FormItem className='flex items-center justify-between rounded-md border p-3'>
                  <FormLabel>Phone verified</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='is_active'
              render={({ field }) => (
                <FormItem className='flex items-center justify-between rounded-md border p-3'>
                  <FormLabel>Active</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='is_verified'
              render={({ field }) => (
                <FormItem className='flex items-center justify-between rounded-md border p-3'>
                  <FormLabel>Verified</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/admin-users' })}>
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
