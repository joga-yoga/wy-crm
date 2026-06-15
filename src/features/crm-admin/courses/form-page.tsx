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
import { Switch } from '@/components/ui/switch'
import { createAdminCourse, getAdminCourse, updateAdminCourse } from '@/services/api'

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

type CourseFormPageProps = {
  mode: 'create' | 'edit'
  courseId?: string
}

export function CourseFormPage({ mode, courseId }: CourseFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useNavigate()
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

  const { data: course } = useQuery({
    queryKey: ['admin-course', courseId],
    queryFn: () => getAdminCourse(courseId as string),
    enabled: isEdit && Boolean(courseId),
  })

  useEffect(() => {
    if (!isEdit || !course) return
    form.reset({
      partner_id: course.partner_id ?? course.organizer_id ?? '',
      title: course.title,
      description: course.description ?? '',
      is_public: course.is_public,
      price: course.price != null ? String(course.price) : '',
      currency: course.currency ?? '',
      language: course.language ?? '',
    })
  }, [form, isEdit, course])

  const createMutation = useMutation({
    mutationFn: createAdminCourse,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-courses'] })
      toast.success('Course created')
      navigate({ to: '/courses' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminCourse(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-courses'] })
      toast.success('Course updated')
      navigate({ to: '/courses' })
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
            {isEdit ? 'Edit Course' : 'Create Course'}
          </h2>
          {isEdit ? <EntityJsonModal entityName='Course' data={course} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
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
                await updateMutation.mutateAsync({ id: courseId as string, payload })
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

            {(['title', 'description', 'price', 'currency', 'language'] as const).map((field) => (
              <FormField
                key={field}
                control={form.control}
                name={field}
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
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/courses' })}>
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
