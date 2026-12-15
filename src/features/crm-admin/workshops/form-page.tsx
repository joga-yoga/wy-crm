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
import { Switch } from '@/components/ui/switch'
import { createAdminWorkshop, getAdminWorkshop, updateAdminWorkshop } from '@/services/api'
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'

const schema = z.object({
  partner_id: z.string().min(1, 'Partner ID is required'),
  title: z.string().min(1, 'Title is required'),
  description: z.string(),
  is_public: z.boolean(),
  price: z.string(),
  currency: z.string(),
  language: z.string(),
})

type Values = z.infer<typeof schema>

type WorkshopFormPageProps = {
  mode: 'create' | 'edit'
  eventId?: string
}

export function WorkshopFormPage({ mode, eventId }: WorkshopFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useEditorNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      partner_id: '',
      title: '',
      description: '',
      is_public: false,
      price: '',
      currency: '',
      language: '',
    },
  })

  const workshopQuery = useQuery({
    queryKey: ['admin-workshop', eventId],
    queryFn: ({ signal }) => getAdminWorkshop(eventId as string, signal),
    enabled: isEdit && Boolean(eventId),
  })
  const workshop = workshopQuery.data

  const { isDirty } = form.formState
  useEffect(() => {
    if (isDirty || !isEdit || !workshop) return
    form.reset({
      partner_id: workshop.partner_id ?? workshop.organizer_id ?? '',
      title: workshop.title,
      description: workshop.description ?? '',
      is_public: workshop.is_public,
      price: workshop.price != null ? String(workshop.price) : '',
      currency: workshop.currency ?? '',
      language: workshop.language ?? '',
    })
  }, [isDirty, form, isEdit, workshop])

  const createMutation = useMutation({
    mutationFn: createAdminWorkshop,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-workshops'] })
      toast.success('Workshop created')
      navigate({ to: '/workshops' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminWorkshop(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-workshop', eventId], refetchType: 'none' })
      await queryClient.invalidateQueries({ queryKey: ['admin-workshops'] })
      toast.success('Workshop updated')
      navigate({ to: '/workshops' })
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

      <EditorMain className='max-w-2xl' reads={isEdit ? [workshopQuery] : []}>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>
            {isEdit ? 'Edit Workshop' : 'Create Workshop'}
          </h2>
          {isEdit ? <EntityJsonModal entityName='Workshop' data={workshop} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => {
              const payload = {
                partner_id: values.partner_id,
                title: values.title,
                description: values.description || null,
                is_public: values.is_public,
                price: values.price ? Number(values.price) : null,
                currency: values.currency || null,
                language: values.language || null,
              }

              if (isEdit) {
                updateMutation.mutate({ id: eventId as string, payload })
                return
              }
              createMutation.mutate(payload)
            })}
          >
            <FormField
              control={form.control}
              name='partner_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>partner id</FormLabel>
                  <FormControl>
                    <EntityReferenceField
                      value={field.value}
                      onChange={field.onChange}
                      entityType='partner'
                      placeholder='Select partner'
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {['title', 'description', 'price', 'currency', 'language'].map((field) => (
              <FormField
                key={field}
                control={form.control}
                name={field as keyof Values}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{field.name.replace('_', ' ')}</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value as string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            <FormField
              control={form.control}
              name='is_public'
              render={({ field }) => (
                <FormItem className='flex items-center justify-between rounded-md border p-3'>
                  <FormLabel>Public</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/workshops' })}>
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
