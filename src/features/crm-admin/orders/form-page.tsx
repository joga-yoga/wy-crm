import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityReferenceField } from '@/components/entity-reference-field'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { createAdminOrder, getAdminOrder, updateAdminOrder } from '@/services/api'

const schema = z.object({
  event_id: z.string(),
  email: z.email({ error: 'Invalid email' }),
  customer_name: z.string(),
  preferred_contact: z.string(),
  customer_note: z.string(),
})

type Values = z.infer<typeof schema>

type OrderFormPageProps = {
  mode: 'create' | 'edit'
  orderId?: string
}

export function OrderFormPage({ mode, orderId }: OrderFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      event_id: '',
      email: '',
      customer_name: '',
      preferred_contact: '',
      customer_note: '',
    },
  })

  const { data: order } = useQuery({
    queryKey: ['admin-order', orderId],
    queryFn: () => getAdminOrder(orderId as string),
    enabled: isEdit && Boolean(orderId),
  })

  useEffect(() => {
    if (!isEdit || !order) return
    form.reset({
      event_id: order.event_id,
      email: order.email,
      customer_name: order.customer_name || '',
      preferred_contact: order.preferred_contact || '',
      customer_note: order.customer_note || '',
    })
  }, [form, isEdit, order])

  const createMutation = useMutation({
    mutationFn: createAdminOrder,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      toast.success('Order created')
      navigate({ to: '/orders' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminOrder(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      toast.success('Order updated')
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

      <Main className='max-w-2xl'>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>{isEdit ? 'Edit Order' : 'Create Order'}</h2>
          {isEdit ? <EntityJsonModal entityName='Order' data={order} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              if (!isEdit && !values.event_id) {
                form.setError('event_id', { message: 'Event ID is required' })
                return
              }

              const payload = {
                ...(isEdit ? {} : { event_id: values.event_id }),
                email: values.email,
                customer_name: values.customer_name || null,
                preferred_contact: values.preferred_contact || null,
                customer_note: values.customer_note || null,
              }

              if (isEdit) {
                await updateMutation.mutateAsync({ id: orderId as string, payload })
                return
              }

              await createMutation.mutateAsync(payload)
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
                      disabled={isEdit}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {(['email', 'customer_name', 'preferred_contact', 'customer_note'] as const).map(
              (fieldName) => (
                <FormField
                  key={fieldName}
                  control={form.control}
                  name={fieldName}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{field.name.replace(/_/g, ' ')}</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )
            )}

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
      </Main>
    </>
  )
}
