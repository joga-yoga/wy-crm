import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import {
  attachEmailToAdminInstructor,
  createAdminInstructor,
  getAdminInstructor,
  resolveAdminInstructor,
  updateAdminInstructor,
} from '@/services/api'
import { LanguageMultiSelect } from './components/LanguageMultiSelect'
import { CitySearchField } from './components/CitySearchField'
import { YogaStyleSelector } from './components/YogaStyleSelector'
import { CertificatesField } from './components/CertificatesField'
import type { CityItem, CertificateItem, InstructorYogaStyleIn } from '@/types/admin-core'
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'

const CLAIM_STATUS_LABELS: Record<string, string> = {
  claimed: 'Claimed',
  invited: 'Invited',
  invitable: 'Invitable',
  legacy: 'Legacy',
}

const CLAIM_STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  claimed: 'default',
  invited: 'secondary',
  invitable: 'outline',
  legacy: 'outline',
}

function ClaimStatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) return null
  return (
    <Badge variant={CLAIM_STATUS_VARIANTS[status] ?? 'outline'}>
      {CLAIM_STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

const schema = z.object({
  partner_id: z.string().min(1, 'Partner ID is required'),
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email').or(z.literal('')).optional(),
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

// The PATCH contract edits profile fields only. Ownership is read-only.
const editSchema = schema.extend({ partner_id: z.string() })

type Values = z.infer<typeof schema>

type InstructorFormPageProps = {
  mode: 'create' | 'edit'
  instructorId?: string
}

export function InstructorFormPage({ mode, instructorId }: InstructorFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useEditorNavigate()
  const queryClient = useQueryClient()

  const [attachEmailValue, setAttachEmailValue] = useState('')
  const [showAttachEmail, setShowAttachEmail] = useState(false)

  const form = useForm<Values>({
    resolver: zodResolver(isEdit ? editSchema : schema),
    defaultValues: {
      partner_id: '',
      name: '',
      email: '',
      slug: '',
      description: '',
      short_bio: '',
      image_id: '',
      // WY-69: Polski is preselected on create so the common case needs no action. The edit
      // branch stays empty and is overwritten by `form.reset(...)` from the loaded instructor
      // a few lines below — seeding it there would show Polski for an instructor who has
      // none, and save it if the admin touched anything else.
      languages: isEdit ? [] : ['pl'],
      cities: [],
      photo_ids: [],
      certificates: [],
      yoga_styles: [],
    },
  })

  const instructorQuery = useQuery({
    queryKey: ['admin-instructor', instructorId],
    queryFn: ({ signal }) => getAdminInstructor(instructorId as string, signal),
    enabled: isEdit && Boolean(instructorId),
  })
  const instructor = instructorQuery.data

  const { isDirty } = form.formState
  useEffect(() => {
    if (isDirty || !isEdit || !instructor) return
    form.reset({
      partner_id: instructor.partner_id ?? '',
      name: instructor.name,
      email: instructor.email ?? '',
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
  }, [isDirty, form, instructor, isEdit])

  const resolveMutation = useMutation({
    mutationFn: resolveAdminInstructor,
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-instructors'] })
      toast.success(`Instructor resolved — status: ${data.claim_status}`)
      navigate({ to: '/instructors/$instructorId/edit', params: { instructorId: data.instructor_id } })
    },
    onError: () => {
      toast.error('Failed to resolve instructor')
    },
  })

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
      await queryClient.invalidateQueries({ queryKey: ['admin-instructor', instructorId], refetchType: 'none' })
      await queryClient.invalidateQueries({ queryKey: ['admin-instructors'] })
      toast.success('Instructor updated')
      navigate({ to: '/instructors' })
    },
  })

  const attachEmailMutation = useMutation({
    mutationFn: ({ id, email }: { id: string; email: string }) =>
      attachEmailToAdminInstructor(id, email),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-instructors'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-instructor', instructorId] })
      toast.success('Email attached')
      setShowAttachEmail(false)
      setAttachEmailValue('')
    },
    onError: () => {
      toast.error('Failed to attach email')
    },
  })

  const isClaimed = instructor?.claim_status === 'claimed'
  const hasEmail = Boolean(instructor?.email)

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

      <EditorMain className='max-w-2xl' reads={isEdit ? [instructorQuery] : []}>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <div className='flex items-center gap-3'>
            <h2 className='text-2xl font-bold tracking-tight'>
              {isEdit ? 'Edit Instructor' : 'Create Instructor'}
            </h2>
            {isEdit && instructor && (
              <ClaimStatusBadge status={instructor.claim_status} />
            )}
          </div>
          {isEdit ? <EntityJsonModal entityName='Instructor' data={instructor} /> : null}
        </div>

        {isEdit && isClaimed && (
          <p className='mb-4 text-sm text-muted-foreground'>
            This instructor has claimed their profile. Profile edits require their authorization.
          </p>
        )}

        {isEdit && !hasEmail && (
          <div className='mb-6 rounded-md border p-4 space-y-3'>
            <p className='text-sm font-medium'>Attach Email (legacy instructor)</p>
            <p className='text-xs text-muted-foreground'>
              This instructor has no email. Attach one to enable invitation sending.
            </p>
            {showAttachEmail ? (
              <div className='flex gap-2'>
                <Input
                  type='email'
                  placeholder='instructor@example.com'
                  value={attachEmailValue}
                  onChange={(e) => setAttachEmailValue(e.target.value)}
                  className='flex-1'
                />
                <Button
                  type='button'
                  size='sm'
                  disabled={!attachEmailValue || attachEmailMutation.isPending}
                  onClick={() => {
                    if (instructorId && attachEmailValue) {
                      attachEmailMutation.mutate({ id: instructorId, email: attachEmailValue })
                    }
                  }}
                >
                  {attachEmailMutation.isPending ? 'Saving...' : 'Attach'}
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  onClick={() => setShowAttachEmail(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => setShowAttachEmail(true)}
              >
                Attach Email
              </Button>
            )}
          </div>
        )}

        <Form {...form}>
          <form
            className='space-y-6'
            onSubmit={form.handleSubmit((values) => {
              const emailVal = values.email?.trim() || null

              if (!isEdit && emailVal) {
                // Email-first create: use resolve endpoint (deduplicates, sends invite if new)
                resolveMutation.mutate({
                  email: emailVal,
                  name: values.name || null,
                  partner_id: values.partner_id,
                  event_id: null,
                })
                return
              }

              const payload = {
                name: values.name,
                email: emailVal,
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
                updateMutation.mutate({ id: instructorId as string, payload })
                return
              }
              createMutation.mutate({ ...payload, partner_id: values.partner_id })
            })}
          >
            <FormField
              control={form.control}
              name='partner_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Partner</FormLabel>
                  <FormControl>
                    {isEdit && !field.value ? (
                      <p className='text-muted-foreground text-sm'>No direct partner</p>
                    ) : (
                      <EntityReferenceField
                        value={field.value}
                        onChange={field.onChange}
                        entityType='partner'
                        placeholder='Select partner'
                        disabled={isEdit}
                      />
                    )}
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
              name='email'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Email{' '}
                    {!isEdit && (
                      <span className='text-muted-foreground text-xs font-normal'>
                        (optional — if provided, resolves or links existing instructor)
                      </span>
                    )}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type='email'
                      placeholder='instructor@example.com'
                      readOnly={isEdit && isClaimed}
                    />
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
              <Button
                type='submit'
                disabled={
                  createMutation.isPending ||
                  updateMutation.isPending ||
                  resolveMutation.isPending
                }
              >
                {createMutation.isPending || updateMutation.isPending || resolveMutation.isPending
                  ? 'Saving...'
                  : 'Save'}
              </Button>
            </div>
          </form>
        </Form>
      </EditorMain>
    </>
  )
}
