import { useEffect } from 'react'
import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  createAdminLocation,
  getAdminLocation,
  updateAdminLocation,
} from '@/services/api'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { ConfigDrawer } from '@/components/config-drawer'
import { EntityJsonModal } from '@/components/entity-json-modal'
import { EntityReferenceField } from '@/components/entity-reference-field'
import { Header } from '@/components/layout/header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { EditorMain } from '../editor-main'
import { useEditorNavigate } from '../use-editor-navigate'
import { MapPoint, VenueFinder } from './venue-map'

const addressFields = [
  'address_line1',
  'city',
  'state_province',
  'postal_code',
  'country',
  'country_code',
] as const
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
  const resolving = useIsMutating({ mutationKey: ['venue-pin'] }) > 0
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

  const values = useWatch({ control: form.control })
  const address = [
    values.address_line1,
    values.postal_code,
    values.city,
    values.state_province,
    values.country || values.country_code,
  ]
    .filter(Boolean)
    .join(', ')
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
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: Record<string, unknown>
    }) => updateAdminLocation(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['admin-location', locationId],
        refetchType: 'none',
      })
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
          {isEdit ? (
            <EntityJsonModal entityName='Location' data={location} />
          ) : null}
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => {
              if (resolving) return
              const hasAddressChange =
                !isEdit ||
                addressFields.some((k) => values[k] !== (location?.[k] ?? ''))
              const lat = values.latitude.trim()
              const lng = values.longitude.trim()
              if (
                lat ||
                lng ||
                values.google_place_id ||
                (hasAddressChange && address)
              ) {
                if (
                  !lat ||
                  !lng ||
                  !(Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180)
                ) {
                  form.setError(
                    'latitude',
                    {
                      message:
                        'Select a map address or enter a valid latitude and longitude.',
                    },
                    { shouldFocus: true }
                  )
                  return
                }
              }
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
                latitude: lat ? Number(lat) : null,
                longitude: lng ? Number(lng) : null,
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

            <VenueFinder
              key={JSON.stringify([
                locationId,
                ...addressFields.map((k) => values[k]),
              ])}
              address={address}
              onSelect={(place) => {
                for (const k of [
                  ...addressFields,
                  'latitude',
                  'longitude',
                  'google_place_id',
                ] as const)
                  form.setValue(k, String(place[k]), { shouldDirty: true })
                form.clearErrors('latitude')
              }}
            />
            <MapPoint
              latitude={values.latitude ? Number(values.latitude) : null}
              longitude={values.longitude ? Number(values.longitude) : null}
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
                      <Input
                        {...field}
                        value={field.value}
                        readOnly={fieldName === 'google_place_id'}
                        onChange={(e) => {
                          field.onChange(e)
                          if (addressFields.some((k) => k === fieldName)) {
                            form.setValue('latitude', '', { shouldDirty: true })
                            form.setValue('longitude', '', {
                              shouldDirty: true,
                            })
                            form.setValue('google_place_id', '', {
                              shouldDirty: true,
                            })
                          } else if (
                            fieldName === 'latitude' ||
                            fieldName === 'longitude'
                          ) {
                            form.setValue('google_place_id', '', {
                              shouldDirty: true,
                            })
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}

            <div className='flex gap-2'>
              <Button
                type='button'
                variant='outline'
                onClick={() => navigate({ to: '/locations' })}
              >
                Cancel
              </Button>
              <Button
                type='submit'
                disabled={
                  resolving ||
                  createMutation.isPending ||
                  updateMutation.isPending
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
