import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Edit, Plus, Trash2 } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ReadStatus } from '@/components/read-status'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  createAdminAmenity,
  createAdminSportCard,
  createAdminStudio,
  deleteAdminAmenity,
  deleteAdminSportCard,
  deleteAdminStudio,
  getAdminAmenities,
  getAdminSportCards,
  getAdminStudios,
  updateAdminAmenity,
  updateAdminSportCard,
  updateAdminStudio,
} from '@/services/api'
import type {
  AdminAmenity,
  AdminAmenityPayload,
  AdminSportCard,
  AdminSportCardPayload,
  AdminStudio,
  AdminStudioPayload,
} from '@/types/admin-studio'
import { RecordTable } from '../record-table'

const STUDIOS_KEY = ['admin-studios'] as const
const SPORT_CARDS_KEY = ['admin-sport-cards'] as const
const AMENITIES_KEY = ['admin-amenities'] as const

type StudioFormState = {
  owner_partner_id: string
  name: string
  slug: string
  address: string
  description: string
  image_id: string
  drop_in_price: string
  currency: string
  accepts_sport_cards: boolean | null
}

const emptyStudioForm: StudioFormState = {
  owner_partner_id: '',
  name: '',
  slug: '',
  address: '',
  description: '',
  image_id: '',
  drop_in_price: '',
  currency: 'PLN',
  accepts_sport_cards: null,
}

function statusVariant(status: string): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (status === 'claimed') return 'default'
  if (status === 'stub') return 'secondary'
  if (status === 'archived') return 'destructive'
  return 'outline'
}

function studioToForm(studio: AdminStudio): StudioFormState {
  return {
    owner_partner_id: studio.owner_partner_id ?? '',
    name: studio.name,
    slug: studio.slug ?? '',
    address: studio.address ?? '',
    description: studio.description ?? '',
    image_id: studio.image_id ?? '',
    drop_in_price: studio.drop_in_price == null ? '' : String(studio.drop_in_price),
    currency: studio.currency ?? 'PLN',
    accepts_sport_cards: studio.accepts_sport_cards,
  }
}

function studioPayload(values: StudioFormState): AdminStudioPayload {
  return {
    owner_partner_id: values.owner_partner_id.trim() || null,
    name: values.name.trim(),
    slug: values.slug.trim() || null,
    address: values.address.trim() || null,
    description: values.description.trim() || null,
    image_id: values.image_id.trim() || null,
    drop_in_price: values.drop_in_price ? Number(values.drop_in_price) : null,
    currency: values.currency.trim() || 'PLN',
    accepts_sport_cards: values.accepts_sport_cards,
  }
}

function StudioDialog({
  open,
  onOpenChange,
  value,
  onChange,
  onSubmit,
  isPending,
  editing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: StudioFormState
  onChange: (value: StudioFormState) => void
  onSubmit: () => void
  isPending: boolean
  editing: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit studio' : 'Create studio'}</DialogTitle>
        </DialogHeader>
        <div className='grid gap-4 md:grid-cols-2'>
          <label className='space-y-1'>
            <Label>Name</Label>
            <Input value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
          </label>
          <label className='space-y-1'>
            <Label>Owner partner ID</Label>
            <Input
              value={value.owner_partner_id}
              onChange={(e) => onChange({ ...value, owner_partner_id: e.target.value })}
            />
          </label>
          <label className='space-y-1'>
            <Label>Slug</Label>
            <Input value={value.slug} onChange={(e) => onChange({ ...value, slug: e.target.value })} />
          </label>
          <label className='space-y-1'>
            <Label>Address</Label>
            <Input value={value.address} onChange={(e) => onChange({ ...value, address: e.target.value })} />
          </label>
          <label className='space-y-1'>
            <Label>Logo image ID</Label>
            <Input
              value={value.image_id}
              onChange={(e) => onChange({ ...value, image_id: e.target.value })}
            />
          </label>
          <div className='grid grid-cols-[1fr_96px] gap-2'>
            <label className='space-y-1'>
              <Label>Drop-in price</Label>
              <Input
                type='number'
                value={value.drop_in_price}
                onChange={(e) => onChange({ ...value, drop_in_price: e.target.value })}
              />
            </label>
            <label className='space-y-1'>
              <Label>Currency</Label>
              <Input
                value={value.currency}
                onChange={(e) => onChange({ ...value, currency: e.target.value })}
              />
            </label>
          </div>
          <label className='space-y-1 md:col-span-2'>
            <Label>Description</Label>
            <Textarea
              value={value.description}
              onChange={(e) => onChange({ ...value, description: e.target.value })}
            />
          </label>
          <div className='flex items-center gap-3 md:col-span-2'>
            <Switch
              checked={value.accepts_sport_cards === true}
              onCheckedChange={(checked) =>
                onChange({ ...value, accepts_sport_cards: checked ? true : false })
              }
            />
            <span className='text-sm'>Accepts sport cards</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={isPending || !value.name.trim()} onClick={onSubmit}>
            {isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DetailRows({ studio }: { studio: AdminStudio }) {
  return (
    <div className='grid gap-4 rounded-md border bg-muted/20 p-4 md:grid-cols-3'>
      <div>
        <p className='mb-2 text-sm font-medium'>Passes</p>
        <div className='space-y-1 text-xs text-muted-foreground'>
          {studio.passes.length ? (
            studio.passes.map((pass) => (
              <p key={pass.id}>
                {pass.name} · {pass.price} {pass.currency ?? studio.currency ?? 'PLN'}
              </p>
            ))
          ) : (
            <p>No passes</p>
          )}
        </div>
      </div>
      <div>
        <p className='mb-2 text-sm font-medium'>Sport cards</p>
        <div className='space-y-1 text-xs text-muted-foreground'>
          {studio.sport_card_acceptances.length ? (
            studio.sport_card_acceptances.map((card) => (
              <p key={card.id}>
                {card.sport_card?.name ?? card.name ?? 'Custom card'} · fee {card.fee ?? 0}
              </p>
            ))
          ) : (
            <p>No accepted cards</p>
          )}
        </div>
      </div>
      <div>
        <p className='mb-2 text-sm font-medium'>Links</p>
        <div className='space-y-1 text-xs text-muted-foreground'>
          <p>Partners: {studio.partner_links.length}</p>
          <p>Instructors: {studio.instructor_links.length}</p>
          <p>Pending claims: {studio.pending_claim_invitation_count}</p>
        </div>
      </div>
    </div>
  )
}

function CataloguePanel<T extends { id: string; name: string; slug: string }>(props: {
  title: string
  items: T[]
  isLoading: boolean
  onCreate: (payload: { name: string; slug?: string | null; meta?: string | null }) => void
  onUpdate: (id: string, payload: { name?: string; slug?: string | null; meta?: string | null }) => void
  onDelete: (id: string) => void
  metaLabel: string
  metaValue: (item: T) => string
}) {
  const [editing, setEditing] = useState<T | null>(null)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [meta, setMeta] = useState('')

  const reset = () => {
    setEditing(null)
    setName('')
    setSlug('')
    setMeta('')
  }

  return (
    <div className='space-y-3 rounded-md border p-4'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='font-semibold'>{props.title}</h3>
        <Button
          size='sm'
          variant='outline'
          onClick={() => {
            reset()
            setEditing({ id: '', name: '', slug: '' } as T)
          }}
        >
          <Plus size={14} />
          Add
        </Button>
      </div>
      {editing && (
        <div className='grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]'>
          <Input placeholder='Name' value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder='Slug' value={slug} onChange={(e) => setSlug(e.target.value)} />
          <Input placeholder={props.metaLabel} value={meta} onChange={(e) => setMeta(e.target.value)} />
          <Button
            size='sm'
            disabled={!name.trim()}
            onClick={() => {
              const payload = { name: name.trim(), slug: slug.trim() || null, meta: meta.trim() || null }
              if (editing.id) props.onUpdate(editing.id, payload)
              else props.onCreate(payload)
              reset()
            }}
          >
            Save
          </Button>
        </div>
      )}
      <div className='overflow-hidden rounded-md border'>
        <RecordTable>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>{props.metaLabel}</TableHead>
              <TableHead className='w-28'>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {props.isLoading ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <Skeleton className='h-5 w-full' />
                </TableCell>
              </TableRow>
            ) : props.items.length ? (
              props.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.name}</TableCell>
                  <TableCell className='text-xs text-muted-foreground'>{item.slug}</TableCell>
                  <TableCell className='text-xs text-muted-foreground'>{props.metaValue(item) || '—'}</TableCell>
                  <TableCell>
                    <div className='flex gap-1'>
                      <Button
                        aria-label={`Edit ${item.name}`}
                        size='icon'
                        variant='ghost'
                        onClick={() => {
                          setEditing(item)
                          setName(item.name)
                          setSlug(item.slug)
                          setMeta(props.metaValue(item))
                        }}
                      >
                        <Edit size={14} />
                      </Button>
                      <Button aria-label={`Delete ${item.name}`} size='icon' variant='destructive' onClick={() => props.onDelete(item.id)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className='h-20 text-center'>
                  No records.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </RecordTable>
      </div>
    </div>
  )
}

export function StudiosListPage() {
  const queryClient = useQueryClient()
  const [studioDialogOpen, setStudioDialogOpen] = useState(false)
  const [studioForm, setStudioForm] = useState<StudioFormState>(emptyStudioForm)
  const [editingStudio, setEditingStudio] = useState<AdminStudio | null>(null)
  const [toDelete, setToDelete] = useState<AdminStudio | null>(null)

  const studiosQuery = useQuery({
    queryKey: STUDIOS_KEY,
    queryFn: getAdminStudios,
  })
  const { data: studios = [], isLoading: studiosLoading } = studiosQuery
  const sportCardsQuery = useQuery({
    queryKey: SPORT_CARDS_KEY,
    queryFn: getAdminSportCards,
  })
  const { data: sportCards = [], isLoading: sportCardsLoading } = sportCardsQuery
  const amenitiesQuery = useQuery({
    queryKey: AMENITIES_KEY,
    queryFn: getAdminAmenities,
  })
  const { data: amenities = [], isLoading: amenitiesLoading } = amenitiesQuery

  const createStudioMutation = useMutation({
    mutationFn: createAdminStudio,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: STUDIOS_KEY })
      toast.success('Studio created')
      setStudioDialogOpen(false)
    },
  })
  const updateStudioMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AdminStudioPayload }) =>
      updateAdminStudio(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: STUDIOS_KEY })
      toast.success('Studio updated')
      setStudioDialogOpen(false)
    },
  })
  const deleteStudioMutation = useMutation({
    mutationFn: deleteAdminStudio,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: STUDIOS_KEY })
      toast.success('Studio deleted')
      setToDelete(null)
    },
  })

  const sportCardMutations = {
    create: useMutation({
      mutationFn: createAdminSportCard,
      onSuccess: async () => queryClient.invalidateQueries({ queryKey: SPORT_CARDS_KEY }),
    }),
    update: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: AdminSportCardPayload }) =>
        updateAdminSportCard(id, payload),
      onSuccess: async () => queryClient.invalidateQueries({ queryKey: SPORT_CARDS_KEY }),
    }),
    delete: useMutation({
      mutationFn: deleteAdminSportCard,
      onSuccess: async () => queryClient.invalidateQueries({ queryKey: SPORT_CARDS_KEY }),
    }),
  }

  const amenityMutations = {
    create: useMutation({
      mutationFn: createAdminAmenity,
      onSuccess: async () => queryClient.invalidateQueries({ queryKey: AMENITIES_KEY }),
    }),
    update: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: AdminAmenityPayload }) =>
        updateAdminAmenity(id, payload),
      onSuccess: async () => queryClient.invalidateQueries({ queryKey: AMENITIES_KEY }),
    }),
    delete: useMutation({
      mutationFn: deleteAdminAmenity,
      onSuccess: async () => queryClient.invalidateQueries({ queryKey: AMENITIES_KEY }),
    }),
  }

  const stats = useMemo(
    () => ({
      stubs: studios.filter((studio) => studio.status === 'stub').length,
      pending: studios.reduce((sum, studio) => sum + studio.pending_claim_invitation_count, 0),
    }),
    [studios]
  )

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

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Studios</h2>
            <p className='text-muted-foreground'>
              SUPERADMIN surfacing for studios, passes, sport cards, stubs, and catalogues.
            </p>
          </div>
          <Button
            onClick={() => {
              setEditingStudio(null)
              setStudioForm(emptyStudioForm)
              setStudioDialogOpen(true)
            }}
          >
            <Plus size={16} />
            Add Studio
          </Button>
        </div>

        <div className='grid gap-3 md:grid-cols-3'>
          <div className='rounded-md border p-4'>
            <p className='text-sm text-muted-foreground'>Total studios</p>
            <p className='text-2xl font-semibold'>{studios.length}</p>
          </div>
          <div className='rounded-md border p-4'>
            <p className='text-sm text-muted-foreground'>Stub studios</p>
            <p className='text-2xl font-semibold'>{stats.stubs}</p>
          </div>
          <div className='rounded-md border p-4'>
            <p className='text-sm text-muted-foreground'>Pending claims</p>
            <p className='text-2xl font-semibold'>{stats.pending}</p>
          </div>
        </div>

        <Tabs defaultValue='studios' className='space-y-4'>
          <TabsList>
            <TabsTrigger value='studios'>Studios</TabsTrigger>
            <TabsTrigger value='catalogues'>Catalogues</TabsTrigger>
          </TabsList>
          <TabsContent value='studios' className='space-y-4'>
            <ReadStatus query={studiosQuery} label='studios' />
            <div hidden={studiosQuery.isError && !studiosQuery.data} inert={studiosQuery.isError} className='overflow-hidden rounded-md border'>
              <RecordTable>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Passes</TableHead>
                    <TableHead>Sport cards</TableHead>
                    <TableHead>Pending</TableHead>
                    <TableHead className='w-28'>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {studiosLoading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell colSpan={7}>
                          <Skeleton className='h-5 w-full' />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : studios.length ? (
                    studios.map((studio) => (
                      <Fragment key={studio.id}>
                        <TableRow key={studio.id}>
                          <TableCell>
                            <div>
                              <p className='font-medium'>{studio.name}</p>
                              <p className='text-xs text-muted-foreground'>{studio.address || studio.slug || '—'}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusVariant(studio.status)}>{studio.status}</Badge>
                          </TableCell>
                          <TableCell className='text-xs'>{studio.owner_partner_id || '—'}</TableCell>
                          <TableCell>{studio.passes.length}</TableCell>
                          <TableCell>{studio.sport_card_acceptances.length}</TableCell>
                          <TableCell>{studio.pending_claim_invitation_count}</TableCell>
                          <TableCell>
                            <div className='flex gap-2'>
                              <Button
                                aria-label={`Edit ${studio.name}`}
                                size='icon'
                                variant='outline'
                                onClick={() => {
                                  setEditingStudio(studio)
                                  setStudioForm(studioToForm(studio))
                                  setStudioDialogOpen(true)
                                }}
                              >
                                <Edit size={16} />
                              </Button>
                              <Button aria-label={`Delete ${studio.name}`} size='icon' variant='destructive' onClick={() => setToDelete(studio)}>
                                <Trash2 size={16} />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                        <TableRow key={`${studio.id}-detail`}>
                          <TableCell colSpan={7}>
                            <DetailRows studio={studio} />
                          </TableCell>
                        </TableRow>
                      </Fragment>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className='h-24 text-center'>
                        No studios found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </RecordTable>
            </div>
          </TabsContent>
          <TabsContent value='catalogues' className='grid gap-4 xl:grid-cols-2'>
            <div>
              <ReadStatus query={sportCardsQuery} label='sport cards' />
              <div inert={sportCardsQuery.isError} hidden={sportCardsQuery.isError && !sportCardsQuery.data}>
                <CataloguePanel<AdminSportCard>
                  title='SportCard catalogue'
                  items={sportCards}
                  isLoading={sportCardsLoading}
                  metaLabel='Photo'
                  metaValue={(item) => item.photo ?? ''}
                  onCreate={(payload) =>
                    sportCardMutations.create.mutate({
                      name: payload.name,
                      slug: payload.slug,
                      photo: payload.meta,
                    })
                  }
                  onUpdate={(id, payload) =>
                    sportCardMutations.update.mutate({
                      id,
                      payload: { name: payload.name, slug: payload.slug, photo: payload.meta },
                    })
                  }
                  onDelete={(id) => sportCardMutations.delete.mutate(id)}
                />
              </div>
            </div>
            <div>
              <ReadStatus query={amenitiesQuery} label='amenities' />
              <div inert={amenitiesQuery.isError} hidden={amenitiesQuery.isError && !amenitiesQuery.data}>
                <CataloguePanel<AdminAmenity>
                  title='Amenity catalogue'
                  items={amenities}
                  isLoading={amenitiesLoading}
                  metaLabel='Icon ID'
                  metaValue={(item) => item.icon_id ?? ''}
                  onCreate={(payload) =>
                    amenityMutations.create.mutate({
                      name: payload.name,
                      slug: payload.slug,
                      icon_id: payload.meta,
                    })
                  }
                  onUpdate={(id, payload) =>
                    amenityMutations.update.mutate({
                      id,
                      payload: { name: payload.name, slug: payload.slug, icon_id: payload.meta },
                    })
                  }
                  onDelete={(id) => amenityMutations.delete.mutate(id)}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </Main>

      <StudioDialog
        open={studioDialogOpen && (!studiosQuery.isError || !!studiosQuery.data)}
        onOpenChange={setStudioDialogOpen}
        value={studioForm}
        onChange={setStudioForm}
        editing={Boolean(editingStudio)}
        isPending={studiosQuery.isError || createStudioMutation.isPending || updateStudioMutation.isPending}
        onSubmit={() => {
          const payload = studioPayload(studioForm)
          if (editingStudio) updateStudioMutation.mutate({ id: editingStudio.id, payload })
          else createStudioMutation.mutate(payload)
        }}
      />

      <ConfirmDialog
        open={!studiosQuery.isError && Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) setToDelete(null)
        }}
        title='Delete Studio'
        desc={toDelete ? `Delete ${toDelete.name}?` : 'Delete studio?'}
        destructive
        confirmText='Delete'
        isLoading={deleteStudioMutation.isPending}
        handleConfirm={() => {
          if (toDelete) deleteStudioMutation.mutate(toDelete.id)
        }}
      />
    </>
  )
}
