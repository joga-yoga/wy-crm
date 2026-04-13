import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { createAdminUser, getAdminUser, getCRMUsers, updateAdminUser } from '@/services/api'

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
  const navigate = useNavigate()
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

  const { data: adminUser } = useQuery({
    queryKey: ['admin-user', userId],
    queryFn: () => getAdminUser(userId as string),
    enabled: isEdit && Boolean(userId),
  })
  const { data: crmUsers = [] } = useQuery({
    queryKey: ['crm-users'],
    queryFn: getCRMUsers,
  })

  useEffect(() => {
    if (!isEdit || !adminUser) return
    form.reset({
      email: adminUser.email,
      password: '',
      phone_number: adminUser.phone_number || '',
      phone_verified: adminUser.phone_verified,
      is_active: adminUser.is_active,
      is_verified: adminUser.is_verified,
      managed_by_crm_user_id: adminUser.managed_by_crm_user_id || '',
    })
  }, [adminUser, form, isEdit])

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

      <Main className='max-w-2xl'>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>{isEdit ? 'Edit User' : 'Create User'}</h2>
          {isEdit ? <EntityJsonModal entityName='User' data={adminUser} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              if (isEdit) {
                await updateMutation.mutateAsync({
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

              await createMutation.mutateAsync(values)
            })}
          >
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
              name='managed_by_crm_user_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Managed by CRM user</FormLabel>
                  <FormControl>
                    <Select value={field.value || '__none__'} onValueChange={(value) => field.onChange(value === '__none__' ? '' : value)}>
                      <SelectTrigger>
                        <SelectValue placeholder='Select CRM manager' />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='__none__'>Unassigned</SelectItem>
                        {crmUsers.map((crmUser) => (
                          <SelectItem key={crmUser.id} value={crmUser.id}>
                            {crmUser.full_name} ({crmUser.email})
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
      </Main>
    </>
  )
}
