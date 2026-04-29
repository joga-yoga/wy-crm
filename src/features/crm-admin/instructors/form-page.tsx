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
import { createAdminInstructor, getAdminInstructor, updateAdminInstructor } from '@/services/api'

const schema = z.object({
  partner_id: z.string().min(1, 'Partner ID is required'),
  name: z.string().min(1, 'Name is required'),
  bio: z.string(),
  image_id: z.string(),
})

type Values = z.infer<typeof schema>

type InstructorFormPageProps = {
  mode: 'create' | 'edit'
  instructorId?: string
}

export function InstructorFormPage({ mode, instructorId }: InstructorFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      partner_id: '',
      name: '',
      bio: '',
      image_id: '',
    },
  })

  const { data: instructor } = useQuery({
    queryKey: ['admin-instructor', instructorId],
    queryFn: () => getAdminInstructor(instructorId as string),
    enabled: isEdit && Boolean(instructorId),
  })

  useEffect(() => {
    if (!isEdit || !instructor) return
    form.reset({
      partner_id: instructor.partner_id ?? instructor.organizer_id ?? '',
      name: instructor.name,
      bio: instructor.bio || '',
      image_id: instructor.image_id || '',
    })
  }, [form, instructor, isEdit])

  const createMutation = useMutation({
    mutationFn: createAdminInstructor,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-instructors'] })
      toast.success('Instructor created')
      navigate({ to: '/instructors' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminInstructor(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-instructors'] })
      toast.success('Instructor updated')
      navigate({ to: '/instructors' })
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
          <h2 className='text-2xl font-bold tracking-tight'>
            {isEdit ? 'Edit Instructor' : 'Create Instructor'}
          </h2>
          {isEdit ? <EntityJsonModal entityName='Instructor' data={instructor} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              const payload = {
                partner_id: values.partner_id,
                name: values.name,
                bio: values.bio || null,
                image_id: values.image_id || null,
              }

              if (isEdit) {
                await updateMutation.mutateAsync({ id: instructorId as string, payload })
                return
              }

              await createMutation.mutateAsync(payload)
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

            {(['name', 'bio', 'image_id'] as const).map((fieldName) => (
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
            ))}

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/instructors' })}>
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
