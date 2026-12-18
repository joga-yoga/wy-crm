import { useEffect, useRef, useState } from 'react'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { getOfferPhoto, listOfferPhotos } from '@/services/api'
import type { Kind, LibraryPhoto, Photo } from '@/types/directory-offer'
import { Check, LoaderCircle, ZoomIn } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { galleryLimit, localPhoto } from './photo-file'

function photoQuery(
  { id, name, digest }: LibraryPhoto,
  size: 'thumb' | 'full'
) {
  return queryOptions({
    queryKey: ['offer-photos', id, digest, name, size],
    queryFn: async ({ signal }) => {
      const blob = await getOfferPhoto(id, size, signal)
      const file = new File([blob], name + '.webp', { type: blob.type })
      if (size === 'full' && (await localPhoto(file)).digest !== digest)
        throw Error('Photo changed.')
      return file
    },
    staleTime: Infinity,
    retry: false,
  })
}

function LibraryImage({
  item,
  onReady,
}: {
  item: LibraryPhoto
  onReady?: () => void
}) {
  const box = useRef<HTMLSpanElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const [visible, setVisible] = useState(false)
  const full = !!onReady
  useEffect(() => {
    if (full || !box.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [full])
  const { data, isError } = useQuery({
    ...photoQuery(item, full ? 'full' : 'thumb'),
    enabled: full || visible,
  })
  useEffect(() => {
    if (!data || !image.current) return
    const url = URL.createObjectURL(data)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [data])
  return (
    <span
      ref={box}
      className={cn(
        'grid grid-cols-1 grid-rows-1 place-items-center overflow-hidden bg-muted text-sm text-muted-foreground',
        full ? 'h-[min(48dvh,32rem)] rounded-md' : 'aspect-[8/5]'
      )}
    >
      {isError ? (
        'Photo unavailable'
      ) : data ? (
        <img
          ref={image}
          alt={item.name}
          onLoad={onReady}
          className='size-full min-h-0 min-w-0 object-contain'
        />
      ) : (
        <LoaderCircle
          aria-label='Loading photo'
          className='size-5 animate-spin'
        />
      )}
    </span>
  )
}

const filters = ['Recommended', 'Courses', 'Retreats', 'All photos'] as const
type Filter = (typeof filters)[number]

export function PhotoLibrary({
  kind,
  photos,
  index,
  change,
  close,
}: {
  kind: Kind
  photos: Photo[]
  index?: number
  change: (next: Photo[]) => void
  close: () => void
}) {
  const client = useQueryClient()
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['offer-photos'],
    queryFn: ({ signal }) => listOfferPhotos(signal),
    retry: false,
  })
  const [filter, setFilter] = useState<Filter>('Recommended')
  const [selected, setSelected] = useState<LibraryPhoto[]>([])
  const [preview, setPreview] = useState<LibraryPhoto>()
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const pending = useRef(false)
  useEffect(
    () => () => {
      pending.current = false
    },
    []
  )

  const replacing = index !== undefined
  const limit = replacing ? 1 : galleryLimit - photos.length
  const used = (item: LibraryPhoto) =>
    photos.some(
      (p) =>
        p.digest === item.digest ||
        p.digest === item.source_digest ||
        p.source_digest === item.source_digest
    )
  const position = (item: LibraryPhoto) =>
    selected.findIndex((p) => p.digest === item.digest)
  const disabled = (item: LibraryPhoto) =>
    saving ||
    used(item) ||
    (!replacing && selected.length >= limit && position(item) < 0)

  function openPreview(item: LibraryPhoto) {
    setReady(false)
    setPreview(item)
  }
  function toggle(item: LibraryPhoto) {
    if (disabled(item)) return
    setFailed(false)
    if (position(item) >= 0)
      setSelected(selected.filter((p) => p.digest !== item.digest))
    else if (item.inspect && !(preview === item && ready))
      return openPreview(item)
    else setSelected(replacing ? [item] : [...selected, item])
    setPreview(undefined)
  }
  function dismiss() {
    pending.current = false
    close()
  }
  async function apply() {
    if (
      pending.current ||
      !selected.length ||
      selected.length > limit ||
      selected.some(used)
    )
      return
    pending.current = true
    setSaving(true)
    setFailed(false)
    try {
      const additions: Photo[] = []
      for (const item of selected) {
        if (!pending.current) return
        additions.push({
          file: await client.fetchQuery(photoQuery(item, 'full')),
          digest: item.digest,
        })
      }
      if (!pending.current) return
      const next = [...photos]
      if (replacing) next[index] = additions[0]
      else next.push(...additions)
      change(next)
      dismiss()
    } catch {
      if (!pending.current) return
      pending.current = false
      setSaving(false)
      setFailed(true)
    }
  }

  const items = data?.filter((item) => {
    if (filter === 'Recommended')
      return (
        !item.inspect &&
        (kind === 'workshop' ? item.workshop : item.category === kind)
      )
    if (filter === 'Courses') return item.category === 'course'
    if (filter === 'Retreats') return item.category === 'retreat'
    return true
  })

  return (
    <Dialog open onOpenChange={dismiss}>
      <DialogContent className='flex max-h-[92dvh] flex-col gap-3 overflow-y-auto p-4 sm:max-w-4xl sm:p-5'>
        <DialogHeader className='gap-1 pe-6 text-start'>
          <DialogTitle>
            Photo library{' '}
            {replacing &&
              (index === 0
                ? '· Replace cover'
                : `· Replace photo ${index + 1}`)}
          </DialogTitle>
          <DialogDescription>
            Illustrative photos only. They do not show the actual venue or
            people.
          </DialogDescription>
        </DialogHeader>
        {isPending ? (
          <p role='status'>Loading photos…</p>
        ) : isError || !data?.length ? (
          <div className='space-y-2'>
            <p role='alert'>
              The photo library is unavailable. You can still upload files from
              your device.
            </p>
            <Button variant='outline' onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : preview ? (
          <div className='space-y-3 overflow-y-auto'>
            <LibraryImage item={preview} onReady={() => setReady(true)} />
            <strong>{preview.name}</strong>
            {preview.inspect && (
              <p className='text-sm'>
                Check the pose and limb positions before selecting this photo.
              </p>
            )}
            <div className='flex flex-wrap justify-between gap-2'>
              <Button variant='outline' onClick={() => setPreview(undefined)}>
                Back to photos
              </Button>
              <Button
                disabled={!ready || disabled(preview)}
                onClick={() => toggle(preview)}
              >
                {used(preview)
                  ? 'In gallery'
                  : position(preview) >= 0
                    ? 'Deselect'
                    : preview.inspect
                      ? 'Pose checked · Select'
                      : 'Select photo'}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div
              className='flex flex-wrap gap-1'
              role='group'
              aria-label='Photo filters'
            >
              {filters.map((value) => (
                <Button
                  size='sm'
                  key={value}
                  variant={filter === value ? 'secondary' : 'ghost'}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {value === 'Recommended' ? `For this ${kind}` : value}
                </Button>
              ))}
            </div>
            <div
              key={filter}
              className='grid min-h-32 auto-rows-max grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-3'
            >
              {items?.map((item) => {
                const order = position(item)
                const review = item.inspect && order < 0 && !used(item)
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'relative overflow-hidden rounded-lg border',
                      order >= 0 && 'ring-2 ring-primary ring-offset-1'
                    )}
                  >
                    <button
                      type='button'
                      className='block w-full text-start focus-visible:outline-offset-[-3px] disabled:opacity-70'
                      aria-label={`${used(item) ? 'In gallery' : review ? 'Check pose' : 'Select'} ${item.name}`}
                      aria-pressed={order >= 0}
                      disabled={disabled(item)}
                      onClick={() => toggle(item)}
                    >
                      <LibraryImage item={item} />
                      <span className='block p-2 text-sm leading-tight font-medium'>
                        {item.name}
                      </span>
                      <span
                        className={cn(
                          'absolute start-1.5 top-2 flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium empty:hidden',
                          review
                            ? 'bg-amber-100 text-amber-950'
                            : 'bg-black/75 text-white'
                        )}
                      >
                        {used(item) ? (
                          'In gallery'
                        ) : order >= 0 ? (
                          <>
                            <Check className='size-3.5' />
                            {order + 1}
                          </>
                        ) : review ? (
                          'Check pose'
                        ) : item.pick ? (
                          'Top pick'
                        ) : null}
                      </span>
                    </button>
                    <Button
                      size='icon'
                      variant='secondary'
                      className='absolute end-2 top-2 size-8 rounded-full shadow-sm'
                      aria-label={`Preview ${item.name}`}
                      disabled={saving}
                      onClick={() => openPreview(item)}
                    >
                      <ZoomIn />
                    </Button>
                  </div>
                )
              })}
            </div>
            {failed && (
              <p role='alert' className='text-sm text-destructive'>
                Could not load the selection. Your gallery is unchanged. Retry
                or upload files from your device.
              </p>
            )}
            <div className='flex flex-wrap items-center justify-between gap-2 border-t pt-3'>
              <span role='status' className='text-sm text-muted-foreground'>
                {saving
                  ? 'Loading selection…'
                  : `${selected.length} of ${limit} selected`}
              </span>
              <div className='flex gap-2'>
                <Button variant='outline' onClick={dismiss}>
                  Cancel
                </Button>
                <Button
                  disabled={saving || !selected.length}
                  onClick={() => void apply()}
                >
                  {replacing
                    ? 'Replace photo'
                    : `Add ${selected.length} to gallery`}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
