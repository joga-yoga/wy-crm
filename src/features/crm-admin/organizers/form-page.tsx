import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AxiosError } from 'axios'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { handleServerError } from '@/lib/handle-server-error'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  createAdminOrganizer,
  getAdminOrganizer,
  getAdminUser,
  updateAdminOrganizer,
  updateAdminUser,
} from '@/services/api'

type Values = {
  user_id: string
  name: string
  description: string
  phone_number: string
  google_place_id: string
  phone_verified: boolean
  email: string
  password: string
  is_active: boolean
  is_verified: boolean
}

type OrganizerFormPageProps = {
  mode: 'create' | 'edit'
  organizerId?: string
}

export function OrganizerFormPage({ mode, organizerId }: OrganizerFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const schema = z
    .object({
      user_id: z.string().min(1, 'User ID is required'),
      name: z.string(),
      description: z.string(),
      phone_number: z.string(),
      google_place_id: z.string(),
      phone_verified: z.boolean(),
      email: z.string().trim(),
      password: z.string(),
      is_active: z.boolean(),
      is_verified: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (!isEdit) return

      if (!values.email) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['email'],
          message: 'Email is required',
        })
        return
      }

      if (!z.email().safeParse(values.email).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['email'],
          message: 'Invalid email',
        })
      }
    })

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      user_id: '',
      name: '',
      description: '',
      phone_number: '',
      google_place_id: '',
      phone_verified: false,
      email: '',
      password: '',
      is_active: true,
      is_verified: false,
    },
  })

  const { data: organizer } = useQuery({
    queryKey: ['admin-organizer', organizerId],
    queryFn: () => getAdminOrganizer(organizerId as string),
    enabled: isEdit && Boolean(organizerId),
  })

  const { data: adminUser } = useQuery({
    queryKey: ['admin-user', organizer?.user_id],
    queryFn: () => getAdminUser(organizer?.user_id as string),
    enabled: isEdit && Boolean(organizer?.user_id),
  })

  useEffect(() => {
    if (!isEdit || !organizer || !adminUser) return
    form.reset({
      user_id: organizer.user_id,
      name: organizer.name || '',
      description: organizer.description || '',
      phone_number: organizer.phone_number || '',
      google_place_id: organizer.google_place_id || '',
      phone_verified: organizer.phone_verified,
      email: adminUser.email,
      password: '',
      is_active: adminUser.is_active,
      is_verified: adminUser.is_verified,
    })
  }, [adminUser, form, isEdit, organizer])

  const createMutation = useMutation({
    mutationFn: createAdminOrganizer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-organizers'] })
      toast.success('Organizer created')
      navigate({ to: '/organizers' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) => updateAdminOrganizer(id, payload),
  })

  const updateUserMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateAdminUser>[1] }) =>
      updateAdminUser(id, payload),
  })

  const getErrorMessage = (error: unknown) => {
    if (error instanceof AxiosError) {
      return error.response?.data?.detail ?? error.response?.data?.title ?? error.message
    }

    return 'Organizer details failed to save'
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

      <Main className='max-w-2xl'>
        <div className='mb-4'>
          <h2 className='text-2xl font-bold tracking-tight'>
            {isEdit ? 'Edit Organizer' : 'Create Organizer'}
          </h2>
          {isEdit ? (
            <p className='text-muted-foreground'>Update the organizer profile and linked user account.</p>
          ) : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              const organizerPayload = {
                user_id: values.user_id,
                name: values.name || null,
                description: values.description || null,
                phone_number: values.phone_number || null,
                google_place_id: values.google_place_id || null,
                phone_verified: values.phone_verified,
              }

              if (isEdit) {
                try {
                  await updateUserMutation.mutateAsync({
                    id: values.user_id,
                    payload: {
                      email: values.email,
                      is_active: values.is_active,
                      is_verified: values.is_verified,
                      ...(values.password ? { password: values.password } : {}),
                    },
                  })
                } catch (error) {
                  handleServerError(error)
                  return
                }

                try {
                  await updateMutation.mutateAsync({ id: organizerId as string, payload: organizerPayload })
                  await Promise.all([
                    queryClient.invalidateQueries({ queryKey: ['admin-organizers'] }),
                    queryClient.invalidateQueries({ queryKey: ['admin-user', values.user_id] }),
                  ])
                  toast.success('Organizer updated')
                  navigate({ to: '/organizers' })
                } catch (error) {
                  toast.error(`Account updated, but ${getErrorMessage(error)}`)
                }
                return
              }

              await createMutation.mutateAsync(organizerPayload)
            })}
          >
            {isEdit ? (
              <Card>
                <CardHeader>
                  <CardTitle>Account</CardTitle>
                  <CardDescription>Edit the linked user account for this organizer.</CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <FormField
                    control={form.control}
                    name='email'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input {...field} type='email' autoComplete='email' />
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
                        <FormLabel>Password (optional)</FormLabel>
                        <FormControl>
                          <Input {...field} type='password' autoComplete='new-password' />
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
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>Organizer</CardTitle>
                <CardDescription>
                  {isEdit ? 'Update organizer-specific profile details.' : 'Create a new organizer profile.'}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                {(['user_id', 'name', 'description', 'phone_number', 'google_place_id'] as const).map(
                  (fieldName) => (
                    <FormField
                      key={fieldName}
                      control={form.control}
                      name={fieldName}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{field.name.replace('_', ' ')}</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )
                )}

                <FormField
                  control={form.control}
                  name='phone_verified'
                  render={({ field }) => (
                    <FormItem className='flex items-center justify-between rounded-md border p-3'>
                      <FormLabel>Phone Verified</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/organizers' })}>
                Cancel
              </Button>
              <Button
                type='submit'
                disabled={
                  createMutation.isPending || updateMutation.isPending || updateUserMutation.isPending
                }
              >
                Save
              </Button>
            </div>
          </form>
        </Form>
      </Main>
    </>
  )
}
