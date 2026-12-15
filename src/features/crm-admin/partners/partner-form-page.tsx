import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityReferenceField } from '@/components/entity-reference-field'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { Header } from '@/components/layout/header'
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
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'

type Values = {
  user_id: string
  name: string
  phone_number: string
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
  const navigate = useEditorNavigate()
  const queryClient = useQueryClient()
  const partnerQuery = useQuery({
    queryKey: ['admin-partner', partnerId],
    queryFn: ({ signal }) => getAdminPartner(partnerId as string, signal),
    enabled: isEdit && Boolean(partnerId),
  })
  const partner = partnerQuery.data

  const adminUserQuery = useQuery({
    queryKey: ['admin-user', partner?.user_id],
    queryFn: ({ signal }) => getAdminUser(partner?.user_id as string, signal),
    enabled: isEdit && Boolean(partner?.user_id),
  })
  const adminUser = adminUserQuery.data

  const schema = z
    .object({
      user_id: z.string().min(1, 'User ID is required'),
      name: z.string(),
      phone_number: z.string(),
      phone_verified: z.boolean(),
      email: z.string().trim(),
      password: z.string(),
      is_active: z.boolean(),
      is_verified: z.boolean(),
      managed_by_crm_user_id: z.string(),
    })
    .superRefine((values, ctx) => {
      if (!isEdit || values.user_id !== partner?.user_id) return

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
      phone_number: '',
      phone_verified: false,
      email: '',
      password: '',
      is_active: true,
      is_verified: false,
      managed_by_crm_user_id: '',
    },
  })

  const { isDirty, dirtyFields: dirty, defaultValues, isSubmitting } = form.formState
  const selectedUser = useWatch({ control: form.control, name: 'user_id' })
  const linkedId = defaultValues?.user_id
  const reassigning = isEdit && selectedUser !== linkedId
  const editingDetails = isEdit && Object.keys(dirty).some((key) => key !== 'user_id')
  useEffect(() => {
    if (isDirty || !isEdit || !partner || !adminUser) return
    form.reset({
      user_id: partner.user_id,
      name: partner.user_name || '',
      phone_number: adminUser.phone_number || partner.phone_number || '',
      phone_verified: adminUser.phone_verified,
      email: adminUser.email,
      password: '',
      is_active: adminUser.is_active,
      is_verified: adminUser.is_verified,
      managed_by_crm_user_id: adminUser.managed_by_crm_user_id || '',
    })
  }, [isDirty, adminUser, form, isEdit, partner])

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

      <EditorMain className='max-w-2xl' reads={isEdit ? [partnerQuery, adminUserQuery] : []}>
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
            inert={isSubmitting}
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              const partnerPayload = {
                user_id: values.user_id,
                name: values.name || null,
              }

              if (isEdit) {
                if (!linkedId || linkedId !== partner?.user_id || adminUser?.id !== linkedId) {
                  toast.error('The linked account changed. Review the current partner before saving.')
                  return
                }

                // Partner name also writes through to the linked User. Never send
                // profile or account fields with a change of account identity.
                const relink = values.user_id !== linkedId
                if (relink && editingDetails) {
                  toast.error('Save the current changes before choosing another account.')
                  return
                }
                const account = {
                  ...(dirty.email && { email: values.email }),
                  ...(dirty.phone_number && { phone_number: values.phone_number || null }),
                  ...(dirty.phone_verified && { phone_verified: values.phone_verified }),
                  ...(dirty.is_active && { is_active: values.is_active }),
                  ...(dirty.is_verified && { is_verified: values.is_verified }),
                  ...(dirty.managed_by_crm_user_id && { managed_by_crm_user_id: values.managed_by_crm_user_id || null }),
                  ...(values.password && { password: values.password }),
                }
                let accountSaved = false
                try {
                  if (!relink && Object.keys(account).length) {
                    const saved = await updateUserMutation.mutateAsync({ id: linkedId, payload: account })
                    void queryClient.cancelQueries({ queryKey: ['admin-user', linkedId] })
                    queryClient.setQueryData(['admin-user', linkedId], saved)
                    accountSaved = true
                    await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
                  }
                  if (relink || dirty.name) {
                    const updated = await updateMutation.mutateAsync({
                      id: partnerId as string,
                      payload: relink ? { user_id: values.user_id } : { name: values.name || null },
                    })
                    // Reopening during a slow refresh must never show the former account.
                    void queryClient.cancelQueries({ queryKey: ['admin-partner', partnerId] })
                    queryClient.setQueryData(['admin-partner', partnerId], updated)
                  }
                  await queryClient.invalidateQueries({ queryKey: ['admin-partner', partnerId], refetchType: 'none' })
                  await queryClient.invalidateQueries({ queryKey: ['admin-partners'] })
                  toast.success('Partner updated')
                  navigate({ to: '/partners' })
                } catch {
                  if (accountSaved) {
                    // Advance the form baseline for the successful account write.
                    // Keep the unsaved profile name dirty for a manual retry.
                    for (const key of Object.keys(account) as (keyof typeof account)[]) {
                      form.resetField(key, { defaultValue: key === 'password' ? '' : values[key] })
                    }
                    await queryClient.invalidateQueries({ queryKey: ['admin-partners'] })
                    toast.error('Account updated, but partner details failed to save.')
                  }
                }
                return
              }

              createMutation.mutate(partnerPayload)
            })}
          >
            {isEdit && !reassigning ? (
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
                          disabled={editingDetails}
                          currentLabel={field.value === adminUser?.id ? adminUser?.email : undefined}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {editingDetails && (
                  <p className='text-muted-foreground text-sm'>
                    Save or revert your edits before choosing another account.
                  </p>
                )}
                {reassigning ? (
                  <p role='status' className='text-sm'>
                    Save to reassign this partner only. Reopen the partner to edit the new account.
                  </p>
                ) : (
                  <FormField
                    control={form.control}
                    name='name'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </CardContent>
            </Card>

            <div className='flex gap-2'>
              <Button disabled={isSubmitting} type='button' variant='outline' onClick={() => navigate({ to: '/partners' })}>
                Cancel
              </Button>
              <Button
                type='submit'
                disabled={
                  isSubmitting || createMutation.isPending || updateMutation.isPending || updateUserMutation.isPending
                }
              >
                Save
              </Button>
            </div>
          </form>
        </Form>
      </EditorMain>
    </>
  )
}
