import { useEffect, useRef, useState } from 'react'
import type { Kind, Photo } from '@/types/directory-offer'
import { Images } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { galleryLimit, localPhoto } from './photo-file'
import { PhotoLibrary } from './photo-library'

export function Picture({ photo }: { photo: Photo }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (!photo.file || !ref.current) return
    const src = URL.createObjectURL(photo.file)
    ref.current.src = src
    return () => URL.revokeObjectURL(src)
  }, [photo.file])
  return (
    <img
      className='h-28 w-36 max-w-full rounded object-contain'
      ref={ref}
      src={photo.file ? undefined : photo.url}
      alt={photo.file?.name || 'Reviewed image'}
    />
  )
}
export function Gallery({
  photos,
  change,
  kind,
  portrait = false,
  onReading,
}: {
  photos: Photo[]
  change: (photos: Photo[]) => void
  portrait?: boolean
  kind?: Kind
  onReading: (value: boolean) => void
}) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [collection, showCollection] = useState<Photo[]>([])
  const [picker, setPicker] = useState<{ photos: Photo[]; index?: number }>()
  const reading = useRef(false)
  async function add(files: File[], index?: number, reviewOnly = false) {
    if (!files.length || reading.current) return
    reading.current = true
    onReading(true)
    const next = reviewOnly ? [] : [...photos]
    setLoading(true)
    setError('')
    for (const file of files) {
      if (index === undefined && next.length >= galleryLimit) {
        setError('Choose up to 30 images per batch or gallery.')
        break
      }
      try {
        const photo = await localPhoto(file)
        if (next.some((p) => p.digest === photo.digest))
          throw Error('Duplicate photo.')
        if (index !== undefined) next[index] = photo
        else next.push(photo)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Cannot read photo.')
      }
    }
    if (reviewOnly) showCollection(next)
    else if (next.some((photo, i) => photo !== photos[i])) change(next)
    reading.current = false
    setLoading(false)
    onReading(false)
  }
  function input(index?: number) {
    return (
      <label>
        {index === undefined ? 'Choose permitted files' : 'Replace'}
        <Input
          className='max-w-56'
          type='file'
          accept='image/jpeg,image/png,image/webp'
          multiple={!portrait && index === undefined}
          onChange={(e) => {
            void add(Array.from(e.target.files ?? []), index)
            e.target.value = ''
          }}
        />
      </label>
    )
  }
  return (
    <fieldset
      disabled={loading}
      className='min-w-0 space-y-3 rounded border p-3'
    >
      <legend className='px-1 font-medium'>
        {portrait
          ? 'Optional authorized portrait'
          : `Gallery · ${photos.length} / ${galleryLimit}`}
      </legend>
      {!portrait && kind && (
        <div className='flex flex-wrap items-center gap-2'>
          <Button
            type='button'
            variant='outline'
            disabled={photos.length >= galleryLimit}
            onClick={() => {
              setError('')
              setPicker({ photos })
            }}
          >
            <Images /> Browse photo library
          </Button>
          <span className='text-xs text-muted-foreground'>
            At least 5 photos required
          </span>
          {picker?.photos === photos && (
            <PhotoLibrary
              kind={kind}
              photos={photos}
              index={picker.index}
              change={change}
              close={() => setPicker(undefined)}
            />
          )}
        </div>
      )}
      {!portrait || !photos.length ? input() : null}
      {!portrait && (
        <details className='space-y-2'>
          <summary className='cursor-pointer'>
            Choose from prepared files
          </summary>
          <p>Review files from this device and choose each photo separately.</p>
          <Input
            aria-label='Review prepared files'
            className='max-w-56'
            type='file'
            multiple
            accept='image/jpeg,image/png,image/webp'
            onChange={(e) => {
              void add(Array.from(e.target.files ?? []), undefined, true)
              e.target.value = ''
            }}
          />
          <div className='flex flex-wrap gap-2'>
            {collection.map((photo) => {
              const selected = photos.some((p) => p.digest === photo.digest)
              return (
                <div key={photo.digest}>
                  <Picture photo={photo} />
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={selected || photos.length >= galleryLimit}
                    onClick={() => change([...photos, photo])}
                  >
                    {selected ? 'In gallery' : 'Add to gallery'}
                  </Button>
                </div>
              )
            })}
          </div>
        </details>
      )}
      {loading && <p role='status'>Checking files…</p>}
      {error && <p role='alert'>{error}</p>}
      <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3'>
        {photos.map((p, i) => (
          <div
            key={p.digest}
            className='min-w-0 space-y-2 rounded-md border p-2'
          >
            <div className='relative flex justify-center rounded bg-muted'>
              {!portrait && (
                <span className='absolute start-1 top-1 rounded bg-black/70 px-2 py-1 text-xs text-white'>
                  {i === 0 ? 'Cover' : i + 1}
                </span>
              )}
              <Picture photo={p} />
            </div>
            <div className='flex flex-wrap gap-1'>
              {i > 0 && (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => change([p, ...photos.filter((x) => x !== p)])}
                >
                  Make cover
                </Button>
              )}
              {i > 0 && (
                <Button
                  size='sm'
                  variant='ghost'
                  onClick={() => {
                    const next = [...photos]
                    next.splice(i, 1)
                    next.splice(i - 1, 0, p)
                    change(next)
                  }}
                >
                  Earlier
                </Button>
              )}
              <Button
                size='sm'
                variant='ghost'
                onClick={() => change(photos.filter((x) => x !== p))}
              >
                Remove
              </Button>
            </div>
            {input(i)}
            {!portrait && kind && (
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => {
                  setError('')
                  setPicker({ photos, index: i })
                }}
              >
                <Images /> Replace from library
              </Button>
            )}
          </div>
        ))}
      </div>
    </fieldset>
  )
}
