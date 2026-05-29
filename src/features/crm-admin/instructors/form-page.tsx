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
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { createAdminInstructor, getAdminInstructor, updateAdminInstructor } from '@/services/api'
import { LanguageMultiSelect } from './components/LanguageMultiSelect'
import { CitySearchField } from './components/CitySearchField'
import { YogaStyleSelector } from './components/YogaStyleSelector'
import { CertificatesField } from './components/CertificatesField'
import type { CityItem, CertificateItem, InstructorYogaStyleIn } from '@/types/admin-core'

const schema = z.object({
  partner_id: z.string().min(1, 'Partner ID is required'),
  name: z.string().min(1, 'Name is required'),
  slug: z.string().optional(),
  description: z.string().optional(),
  short_bio: z.string().max(300, 'Max 300 characters').optional(),
  image_id: z.string().optional(),
  languages: z.array(z.string()).optional(),
  cities: z.array(z.any()).optional(),
  photo_ids: z.array(z.string()).optional(),
  certificates: z.array(z.any()).optional(),
  yoga_styles: z.array(z.any()).optional(),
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
      slug: '',
      description: '',
      short_bio: '',
      image_id: '',
      languages: [],
      cities: [],
      photo_ids: [],
      certificates: [],
      yoga_styles: [],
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
      partner_id: instructor.partner_id ?? '',
      name: instructor.name,
      slug: instructor.slug ?? '',
      description: instructor.description ?? '',
      short_bio: instructor.short_bio ?? '',
      image_id: instructor.image_id ?? '',
      languages: instructor.languages ?? [],
      cities: (instructor.cities ?? []) as CityItem[],
      photo_ids: instructor.photo_ids ?? [],
      certificates: (instructor.certificates ?? []) as CertificateItem[],
      yoga_styles: instructor.yoga_styles.map((ys) => ({
        yoga_style_id: ys.yoga_style_id ?? null,
        custom_name: ys.custom_name ?? null,
        custom_icon_id: ys.custom_icon_id ?? null,
        description: ys.description ?? null,
      })) as InstructorYogaStyleIn[],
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
            className='space-y-6'
            onSubmit={form.handleSubmit(async (values) => {
              const payload = {
                partner_id: values.partner_id,
                name: values.name,
                slug: values.slug?.trim() || null,
                description: values.description || null,
                short_bio: values.short_bio || null,
                image_id: values.image_id || null,
                languages: (values.languages ?? []).length ? values.languages : null,
                cities: (values.cities ?? []).length ? values.cities : null,
                photo_ids: (values.photo_ids ?? []).length ? values.photo_ids : null,
                certificates: (values.certificates ?? []).length ? values.certificates : null,
                yoga_styles: values.yoga_styles ?? [],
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
                  <FormLabel>Partner</FormLabel>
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

            <FormField
              control={form.control}
              name='slug'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Slug</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder='anna-nowak' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='image_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Profile Image ID (Cloudinary)</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder='cloudinary_public_id' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            <FormField
              control={form.control}
              name='short_bio'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Short Bio <span className='text-muted-foreground text-xs'>(max 300 chars)</span></FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={3} />
                  </FormControl>
                  <div className='text-xs text-muted-foreground text-right'>
                    {(field.value?.length ?? 0)}/300
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Description</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={6} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            <FormField
              control={form.control}
              name='languages'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Languages</FormLabel>
                  <FormControl>
                    <LanguageMultiSelect value={field.value ?? []} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='cities'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cities</FormLabel>
                  <FormControl>
                    <CitySearchField
                      value={field.value as CityItem[]}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            <FormField
              control={form.control}
              name='yoga_styles'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Yoga Styles</FormLabel>
                  <FormControl>
                    <YogaStyleSelector
                      value={field.value as InstructorYogaStyleIn[]}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            <FormField
              control={form.control}
              name='certificates'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Certificates</FormLabel>
                  <FormControl>
                    <CertificatesField
                      value={field.value as CertificateItem[]}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className='flex gap-2 pt-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/instructors' })}>
                Cancel
              </Button>
              <Button type='submit' disabled={createMutation.isPending || updateMutation.isPending}>
                {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </form>
        </Form>
      </Main>
    </>
  )
}
