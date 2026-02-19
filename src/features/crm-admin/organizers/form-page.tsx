import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { createAdminOrganizer, getAdminOrganizer, updateAdminOrganizer } from '@/services/api'

const schema = z.object({
  user_id: z.string().min(1, 'User ID is required'),
  name: z.string(),
  description: z.string(),
  phone_number: z.string(),
  google_place_id: z.string(),
  phone_verified: z.boolean(),
})

type Values = z.infer<typeof schema>

type OrganizerFormPageProps = {
  mode: 'create' | 'edit'
  organizerId?: string
}

export function OrganizerFormPage({ mode, organizerId }: OrganizerFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      user_id: '',
      name: '',
      description: '',
      phone_number: '',
      google_place_id: '',
      phone_verified: false,
    },
  })

  const { data: organizer } = useQuery({
    queryKey: ['admin-organizer', organizerId],
    queryFn: () => getAdminOrganizer(organizerId as string),
    enabled: isEdit && Boolean(organizerId),
  })

  useEffect(() => {
    if (!isEdit || !organizer) return
    form.reset({
      user_id: organizer.user_id,
      name: organizer.name || '',
      description: organizer.description || '',
      phone_number: organizer.phone_number || '',
      google_place_id: organizer.google_place_id || '',
      phone_verified: organizer.phone_verified,
    })
  }, [form, isEdit, organizer])

  const createMutation = useMutation({
    mutationFn: createAdminOrganizer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-organizers'] })
      toast.success('Organizer created')
      navigate({ to: '/organizers' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminOrganizer(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-organizers'] })
      toast.success('Organizer updated')
      navigate({ to: '/organizers' })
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
        <div className='mb-4'>
          <h2 className='text-2xl font-bold tracking-tight'>
            {isEdit ? 'Edit Organizer' : 'Create Organizer'}
          </h2>
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              const payload = {
                user_id: values.user_id,
                name: values.name || null,
                description: values.description || null,
                phone_number: values.phone_number || null,
                google_place_id: values.google_place_id || null,
                phone_verified: values.phone_verified,
              }

              if (isEdit) {
                await updateMutation.mutateAsync({ id: organizerId as string, payload })
                return
              }

              await createMutation.mutateAsync(payload)
            })}
          >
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

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/organizers' })}>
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
