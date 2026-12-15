import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityReferenceField } from '@/components/entity-reference-field'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { Header } from '@/components/layout/header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { createAdminInquiry, getAdminInquiry, updateAdminInquiry } from '@/services/api'
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'

const schema = z.object({
  event_id: z.string(),
  user_id: z.string(),
  email: z.string(),
  kind: z.enum(['reservation', 'question']),
  status: z.enum(['open', 'handled']),
  preferred_contact: z.string(),
  message: z.string(),
})

type Values = z.infer<typeof schema>

type OrderFormPageProps = {
  mode: 'create' | 'edit'
  orderId?: string
}

export function OrderFormPage({ mode, orderId }: OrderFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useEditorNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      event_id: '',
      user_id: '',
      email: '',
      kind: 'reservation',
      status: 'open',
      preferred_contact: '',
      message: '',
    },
  })

  const inquiryQuery = useQuery({
    queryKey: ['admin-inquiry', orderId],
    queryFn: ({ signal }) => getAdminInquiry(orderId as string, signal),
    enabled: isEdit && Boolean(orderId),
  })
  const inquiry = inquiryQuery.data

  const { isDirty } = form.formState
  useEffect(() => {
    if (isDirty || !isEdit || !inquiry) return
    form.reset({
      event_id: inquiry.event_id || '',
      user_id: inquiry.author?.id || '',
      email: inquiry.author?.email || '',
      kind: inquiry.kind,
      status: inquiry.status,
      preferred_contact: inquiry.preferred_contact || '',
      message: inquiry.message || '',
    })
  }, [isDirty, form, isEdit, inquiry])

  const createMutation = useMutation({
    mutationFn: createAdminInquiry,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-inquiries'] })
      toast.success('Inquiry created')
      navigate({ to: '/orders' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminInquiry(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-inquiry', orderId], refetchType: 'none' })
      await queryClient.invalidateQueries({ queryKey: ['admin-inquiries'] })
      toast.success('Inquiry updated')
      navigate({ to: '/orders' })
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

      <EditorMain className='max-w-2xl' reads={isEdit ? [inquiryQuery] : []}>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>{isEdit ? 'Edit Inquiry' : 'Create Inquiry'}</h2>
          {isEdit ? <EntityJsonModal entityName='Inquiry' data={inquiry} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => {
              if (!isEdit && !values.event_id) {
                form.setError('event_id', {
                  message: 'An event is required (instructor/studio-only inquiries are not supported by this form)',
                })
                return
              }
              if (!isEdit && !values.user_id && !values.email) {
                form.setError('email', { message: 'Either a user or an email is required' })
                return
              }

              if (isEdit) {
                updateMutation.mutate({
                  id: orderId as string,
                  payload: {
                    preferred_contact: values.preferred_contact || null,
                    message: values.message || null,
                    status: values.status,
                  },
                })
                return
              }

              createMutation.mutate({
                event_id: values.event_id || null,
                user_id: values.user_id || null,
                email: values.user_id ? null : values.email || null,
                kind: values.kind,
                preferred_contact: values.preferred_contact || null,
                message: values.message || null,
              })
            })}
          >
            <FormField
              control={form.control}
              name='event_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>event id</FormLabel>
                  <FormControl>
                    <EntityReferenceField
                      value={field.value}
                      onChange={field.onChange}
                      entityType='event'
                      placeholder='Select event'
                      allowEmpty
                      disabled={isEdit}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='user_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>user (preferred over email)</FormLabel>
                  <FormControl>
                    <EntityReferenceField
                      value={field.value}
                      onChange={field.onChange}
                      entityType='admin-user'
                      placeholder='Select user'
                      currentLabel={inquiry?.author?.email}
                      allowEmpty
                      disabled={isEdit}
                    />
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
                  <FormLabel>email (used only when no user is selected)</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value} disabled={isEdit} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='kind'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>kind</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={isEdit}>
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value='reservation'>Reservation</SelectItem>
                      <SelectItem value='question'>Question</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isEdit ? (
              <FormField
                control={form.control}
                name='status'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value='open'>Open</SelectItem>
                        <SelectItem value='handled'>Handled</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            <FormField
              control={form.control}
              name='preferred_contact'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>preferred contact</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='message'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>message</FormLabel>
                  <FormControl>
                    <Textarea {...field} value={field.value} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/orders' })}>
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
