import { useState } from 'react'
import { isAxiosError } from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  checkDirectoryOrganizer,
  createDirectoryOrganizer,
  getDirectoryCategories,
} from '@/services/api'
import type {
  DirectoryOrganizer,
  OrganizerCheck,
} from '@/types/admin-directory'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  DIRECTORY_LISTINGS_KEY,
  DIRECTORY_CATEGORIES_KEY,
  DIRECTORY_CITIES_KEY,
} from './lib'

function OrganizerForm({ close }: { close: () => void }) {
  const [key] = useState(() => crypto.randomUUID())
  const cache = useQueryClient()
  const navigate = useNavigate()
  const [decision, setDecision] = useState<{
    data: DirectoryOrganizer
    result: OrganizerCheck
  }>()
  const categories = useQuery({
    queryKey: DIRECTORY_CATEGORIES_KEY,
    queryFn: ({ signal }) => getDirectoryCategories({ signal }),
  })
  const check = useMutation({
    mutationFn: checkDirectoryOrganizer,
    onSuccess: (result, data) => setDecision({ data, result }),
  })
  const create = useMutation({
    mutationFn: createDirectoryOrganizer,
    onSuccess: async (row) => {
      for (const queryKey of [
        DIRECTORY_LISTINGS_KEY,
        DIRECTORY_CITIES_KEY,
        DIRECTORY_CATEGORIES_KEY,
      ]) {
        void cache.invalidateQueries({ queryKey })
      }
      close()
      await navigate({
        to: '/directory/$externalId',
        params: { externalId: row.external_id },
      })
    },
  })
  const busy = check.isPending || create.isPending
  const error = check.error ?? create.error
  const choices = (categories.data ?? []).filter((c) => c.publishable)
  return (
    <form
      className='space-y-4'
      onChange={() => {
        setDecision(undefined)
        check.reset()
        create.reset()
      }}
      onSubmit={(event) => {
        event.preventDefault()
        if (busy || decision) return
        const fd = new FormData(event.currentTarget)
        const field = (k: string) => String(fd.get(k) ?? '').trim()
        const cat = choices[Number(field('category'))]
        if (!cat) return
        check.mutate({
          request_id: key,
          kind: field('kind') as DirectoryOrganizer['kind'],
          name: field('name'),
          description: field('description'),
          city: field('city'),
          address: field('address') || null,
          website: field('website') || null,
          email: field('email') || null,
          phone: field('phone') || null,
          categories: [{ kind: cat.kind, slug: cat.slug }],
        })
      }}
    >
      <fieldset disabled={busy} className='grid gap-3 text-sm sm:grid-cols-2'>
        <label>
          Organizer type
          <select
            name='kind'
            className='block h-9 w-full rounded-md border border-input bg-background px-2'
          >
            <option value='school'>Yoga school</option>
            <option value='teacher'>Independent teacher</option>
            <option value='ayurveda'>Ayurveda school</option>
          </select>
        </label>
        <label>
          Practice
          <select
            name='category'
            className='block h-9 w-full rounded-md border border-input bg-background px-2'
            required
            defaultValue=''
          >
            <option value='' disabled>
              Select practice
            </option>
            {choices.map((c, i) => (
              <option key={c.kind + '/' + c.slug} value={i}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className='sm:col-span-2'>
          Public name
          <Input name='name' minLength={2} maxLength={150} required />
        </label>
        <label>
          City in Poland
          <Input name='city' required minLength={2} />
        </label>
        <label>
          Street (optional)
          <Input name='address' />
        </label>
        <label className='sm:col-span-2'>
          About the organizer
          <Textarea
            required
            minLength={10}
            maxLength={3500}
            name='description'
          />
        </label>
        <p className='text-muted-foreground sm:col-span-2'>
          Provide at least one public contact. Leave the street empty for an
          online or travelling teacher.
        </p>
        <label className='sm:col-span-2'>
          Website
          <Input type='url' name='website' />
        </label>
        <label>
          Public email
          <Input type='email' name='email' />
        </label>
        <label>
          Public phone
          <Input name='phone' type='tel' />
        </label>
      </fieldset>
      {categories.isError && <p role='alert'>Could not load practices.</p>}
      {error && (
        <p role='alert'>
          {isAxiosError(error) && error.response?.status === 409
            ? 'The organizer may already exist. Check the directory again.'
            : 'Check your entries and at least one public contact, or retry the request.'}
        </p>
      )}
      {decision &&
        (decision.result.matches.length ? (
          <div role='status' className='rounded-md border p-3 text-sm'>
            Possible matches. Review these before adding anyone.
            {decision.result.matches.map((m, i) => (
              <div key={i}>
                {m.external_id ? (
                  <Link
                    className='underline'
                    to='/directory/$externalId'
                    params={{ externalId: m.external_id }}
                  >
                    {m.name}
                  </Link>
                ) : (
                  m.name
                )}{' '}
                · {m.reason}
              </div>
            ))}
          </div>
        ) : (
          <p role='status' className='text-sm'>
            No matches. This will publish /studio/{decision.result.slug}{' '}
            immediately. No account or offer will be created.
          </p>
        ))}
      <div className='flex justify-end gap-2'>
        <Button type='button' variant='outline' disabled={busy} onClick={close}>
          Cancel
        </Button>
        {!decision && (
          <Button disabled={busy || !choices.length}>Check directory</Button>
        )}
        {decision && decision.result.matches.length === 0 && (
          <Button
            type='button'
            disabled={busy}
            onClick={() => create.mutate(decision.data)}
          >
            Publish organizer
          </Button>
        )}
      </div>
    </form>
  )
}

export function AddOrganizer() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          Add organizer
        </Button>
      </DialogTrigger>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>Add organizer</DialogTitle>
          <DialogDescription>
            Create a public directory profile for an unclaimed organizer.
          </DialogDescription>
        </DialogHeader>
        {open && <OrganizerForm close={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  )
}
