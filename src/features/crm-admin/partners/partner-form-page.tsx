import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AxiosError } from 'axios'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityReferenceField } from '@/components/entity-reference-field'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { handleServerError } from '@/lib/handle-server-error'
import { ManagedByCrmUserField } from '@/components/managed-by-crm-user-field'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  createAdminPartner,
  getAdminPartner,
  getAdminUser,
  updateAdminPartner,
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
  managed_by_crm_user_id: string
}

type PartnerFormPageProps = {
  mode: 'create' | 'edit'
  partnerId?: string
}

export function PartnerFormPage({ mode, partnerId }: PartnerFormPageProps) {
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
      managed_by_crm_user_id: z.string(),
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
      managed_by_crm_user_id: '',
    },
  })

  const { data: partner } = useQuery({
    queryKey: ['admin-partner', partnerId],
    queryFn: () => getAdminPartner(partnerId as string),
    enabled: isEdit && Boolean(partnerId),
  })

  const { data: adminUser } = useQuery({
    queryKey: ['admin-user', partner?.user_id],
    queryFn: () => getAdminUser(partner?.user_id as string),
    enabled: isEdit && Boolean(partner?.user_id),
  })

  useEffect(() => {
    if (!isEdit || !partner || !adminUser) return
    form.reset({
      user_id: partner.user_id,
      name: partner.name || '',
      description: partner.description || '',
      phone_number: adminUser.phone_number || partner.phone_number || '',
      google_place_id: partner.google_place_id || '',
      phone_verified: adminUser.phone_verified,
      email: adminUser.email,
      password: '',
      is_active: adminUser.is_active,
      is_verified: adminUser.is_verified,
      managed_by_crm_user_id: adminUser.managed_by_crm_user_id || '',
    })
  }, [adminUser, form, isEdit, partner])

  const createMutation = useMutation({
    mutationFn: createAdminPartner,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-partners'] })
      toast.success('Partner created')
      navigate({ to: '/partners' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) => updateAdminPartner(id, payload),
  })

  const updateUserMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateAdminUser>[1] }) =>
      updateAdminUser(id, payload),
  })

  const getErrorMessage = (error: unknown) => {
    if (error instanceof AxiosError) {
      return error.response?.data?.detail ?? error.response?.data?.title ?? error.message
    }

    return 'Partner details failed to save'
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
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>
            {isEdit ? 'Edit Partner' : 'Create Partner'}
          </h2>
          {isEdit ? <EntityJsonModal entityName='Partner' data={partner} /> : null}
          {isEdit ? (
            <p className='text-muted-foreground'>Update the partner profile and linked user account.</p>
          ) : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              const partnerPayload = {
                user_id: values.user_id,
                name: values.name || null,
                description: values.description || null,
                google_place_id: values.google_place_id || null,
              }

              if (isEdit) {
                try {
                  await updateUserMutation.mutateAsync({
                    id: values.user_id,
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
                } catch (error) {
                  handleServerError(error)
                  return
                }

                try {
                  await updateMutation.mutateAsync({ id: partnerId as string, payload: partnerPayload })
                  await Promise.all([
                    queryClient.invalidateQueries({ queryKey: ['admin-partners'] }),
                    queryClient.invalidateQueries({ queryKey: ['admin-user', values.user_id] }),
                  ])
                  toast.success('Partner updated')
                  navigate({ to: '/partners' })
                } catch (error) {
                  toast.error(`Account updated, but ${getErrorMessage(error)}`)
                }
                return
              }

              if (values.phone_number || values.phone_verified) {
                try {
                  await updateUserMutation.mutateAsync({
                    id: values.user_id,
                    payload: {
                      phone_number: values.phone_number || null,
                      phone_verified: values.phone_verified,
                    },
                  })
                } catch (error) {
                  handleServerError(error)
                  return
                }
              }

              await createMutation.mutateAsync(partnerPayload)
            })}
          >
            {isEdit ? (
              <Card>
                <CardHeader>
                  <CardTitle>Account</CardTitle>
                  <CardDescription>Edit the linked user account for this partner.</CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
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
                          <Input {...field} type='email' autoComplete='email' />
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
                          <Input {...field} value={field.value} autoComplete='tel' />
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
                <CardTitle>Partner</CardTitle>
                <CardDescription>
                  {isEdit ? 'Update partner-specific profile details.' : 'Create a new partner profile.'}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <FormField
                  control={form.control}
                  name='user_id'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>user id</FormLabel>
                      <FormControl>
                        <EntityReferenceField
                          value={field.value}
                          onChange={field.onChange}
                          entityType='admin-user'
                          placeholder='Select app user'
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {(['name', 'description', 'google_place_id'] as const).map(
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

              </CardContent>
            </Card>

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/partners' })}>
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
