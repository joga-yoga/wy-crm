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
import { createAdminLocation, getAdminLocation, updateAdminLocation } from '@/services/api'
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'

const schema = z.object({
  partner_id: z.string().min(1, 'Partner ID is required'),
  title: z.string(),
  address_line1: z.string(),
  address_line2: z.string(),
  city: z.string(),
  state_province: z.string(),
  postal_code: z.string(),
  country: z.string(),
  country_code: z.string(),
  latitude: z.string(),
  longitude: z.string(),
  google_place_id: z.string(),
})

type Values = z.infer<typeof schema>

type LocationFormPageProps = {
  mode: 'create' | 'edit'
  locationId?: string
}

export function LocationFormPage({ mode, locationId }: LocationFormPageProps) {
  const isEdit = mode === 'edit'
  const navigate = useEditorNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      partner_id: '',
      title: '',
      address_line1: '',
      address_line2: '',
      city: '',
      state_province: '',
      postal_code: '',
      country: '',
      country_code: '',
      latitude: '',
      longitude: '',
      google_place_id: '',
    },
  })

  const locationQuery = useQuery({
    queryKey: ['admin-location', locationId],
    queryFn: ({ signal }) => getAdminLocation(locationId as string, signal),
    enabled: isEdit && Boolean(locationId),
  })
  const location = locationQuery.data

  const { isDirty } = form.formState
  useEffect(() => {
    if (isDirty || !isEdit || !location) return
    form.reset({
      partner_id: location.partner_id ?? location.organizer_id ?? '',
      title: location.title || '',
      address_line1: location.address_line1 || '',
      address_line2: location.address_line2 || '',
      city: location.city || '',
      state_province: location.state_province || '',
      postal_code: location.postal_code || '',
      country: location.country || '',
      country_code: location.country_code || '',
      latitude: location.latitude != null ? String(location.latitude) : '',
      longitude: location.longitude != null ? String(location.longitude) : '',
      google_place_id: location.google_place_id || '',
    })
  }, [isDirty, form, isEdit, location])

  const createMutation = useMutation({
    mutationFn: createAdminLocation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-locations'] })
      toast.success('Location created')
      navigate({ to: '/locations' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      updateAdminLocation(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-location', locationId], refetchType: 'none' })
      await queryClient.invalidateQueries({ queryKey: ['admin-locations'] })
      toast.success('Location updated')
      navigate({ to: '/locations' })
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

      <EditorMain className='max-w-3xl' reads={isEdit ? [locationQuery] : []}>
        <div className='mb-4 flex items-start justify-between gap-3'>
          <h2 className='text-2xl font-bold tracking-tight'>
            {isEdit ? 'Edit Location' : 'Create Location'}
          </h2>
          {isEdit ? <EntityJsonModal entityName='Location' data={location} /> : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => {
              const payload = {
                partner_id: values.partner_id,
                title: values.title || null,
                address_line1: values.address_line1 || null,
                address_line2: values.address_line2 || null,
                city: values.city || null,
                state_province: values.state_province || null,
                postal_code: values.postal_code || null,
                country: values.country || null,
                country_code: values.country_code || null,
                latitude: values.latitude ? Number(values.latitude) : null,
                longitude: values.longitude ? Number(values.longitude) : null,
                google_place_id: values.google_place_id || null,
              }

              if (isEdit) {
                updateMutation.mutate({ id: locationId as string, payload })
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

            {(
              [
                'title',
                'address_line1',
                'address_line2',
                'city',
                'state_province',
                'postal_code',
                'country',
                'country_code',
                'latitude',
                'longitude',
                'google_place_id',
              ] as const
            ).map((fieldName) => (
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
            ))}

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/locations' })}>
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
