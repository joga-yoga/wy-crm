import { useState } from 'react'
import { isAxiosError } from 'axios'
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  listOffers,
  previewOffer,
  publicationStatus,
  publishOffer,
  readOffer,
  setRetreatAvailability,
  withdrawOffer,
} from '@/services/api'
import type { Preview, Published, Work } from '@/types/directory-offer'
import { Button } from '@/components/ui/button'
import { MapPoint } from '../../locations/venue-map'
import { DIRECTORY_LISTINGS_KEY, PUBLIC_SITE_URL } from '../lib'
import { Picture } from './gallery'
import { patch, read, session, useRows } from './memory'
import { workshopPlan } from './model'
import { useOutreach } from './use-outreach'

function message(error: unknown) {
  const detail = isAxiosError(error) ? error.response?.data?.detail : null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail))
    return detail.map((x) => [x.loc?.join(' '), x.msg].join(' ')).join(' · ')
  return 'Request failed. Check access and refresh the list.'
}
function Link({ item }: { item: Published }) {
  return item.path ? (
    <a
      className='underline'
      target='_blank'
      rel='noreferrer'
      href={PUBLIC_SITE_URL + item.path}
    >
      {item.title} ↗
    </a>
  ) : (
    <span>{item.title} · Withdrawn</span>
  )
}
const key = (id: string) => ['directory-offers', id]
export function Existing({ id }: { id: string }) {
  const row = useRows((rows) => rows.get(id))
  const list = useQuery({
    queryKey: key(id),
    queryFn: ({ signal }) => listOffers(id, signal),
    retry: false,
  })
  const outreach = useOutreach(id)
  const opening = useMutation({
    mutationFn: (item: Published) => readOffer(id, item),
    onError: () => undefined,
    retry: false,
  })
  const withdrawing = useMutation({
    mutationFn: (item: Published) => withdrawOffer(id, item),
    onError: () => undefined,
    retry: false,
  })
  const availability = useMutation({
    mutationFn: (item: Published) => setRetreatAvailability(id, item),
    retry: false,
  })
  async function changeAvailability(item: Published) {
    if (read(id).busy || read(id).work?.event_id === item.id) return
    const action = !item.public
      ? 'Restore the public link for “' +
        item.title +
        '” as sold out? It will stay out of listings.'
      : item.is_sold_out
        ? 'Return “' + item.title + '” to active listings?'
        : 'Mark “' + item.title + '” as sold out? Its link will remain public.'
    if (!confirm(action)) return
    const active = session()
    patch(id, { busy: true, error: undefined })
    try {
      const published = await availability.mutateAsync(item)
      if (active()) patch(id, { published })
    } catch (e) {
      if (active()) patch(id, { error: message(e) })
    } finally {
      if (active()) {
        await list.refetch()
        if (active()) patch(id, { busy: false })
      }
    }
  }
  async function run(item: Published, withdraw: boolean) {
    if (read(id).busy) return
    if (
      withdraw
        ? !confirm('Withdraw “' + item.title + '” from all public pages?')
        : read(id).work &&
          !confirm('Discard current edits and open this record?')
    )
      return
    const active = session()
    patch(id, { busy: true, error: undefined })
    try {
      if (withdraw) {
        const published = await withdrawing.mutateAsync(item)
        if (active()) {
          patch(id, {
            published,
            ...(read(id).work?.event_id === item.id ? { work: undefined } : {}),
          })
          await list.refetch()
        }
      } else {
        const work = await opening.mutateAsync(item)
        if (active()) patch(id, { work })
      }
    } catch (e) {
      if (active()) patch(id, { error: message(e) })
    } finally {
      if (active()) patch(id, { busy: false })
    }
  }
  return (
    <div className='space-y-2'>
      {row?.published &&
        !list.data?.some((item) => item.id === row.published?.id) &&
        list.isFetching && <p role='status'>Refreshing publications…</p>}
      <div className='flex items-center gap-2'>
        <strong>Branch publications</strong>
        <Button size='sm' variant='ghost' onClick={() => void list.refetch()}>
          Refresh
        </Button>
      </div>
      {list.isError && <p role='alert'>Cannot read branch publications.</p>}
      {list.data?.map((item) => (
        <div key={item.id} className='flex flex-wrap items-center gap-3'>
          {row?.published?.revision === item.revision &&
            row.published.id === item.id && (
              <span role='status' className='text-xs text-muted-foreground'>
                {row.published.replayed
                  ? 'Previously submitted'
                  : 'Last change'}
              </span>
            )}
          <Link item={item} />
          {item.is_sold_out && (
            <span className='rounded-full bg-muted px-3 py-1 text-sm font-medium'>
              Brak miejsc
            </span>
          )}
          {item.kind === 'retreat' && typeof item.is_sold_out === 'boolean' && (
            <Button
              type='button'
              size='sm'
              variant='outline'
              disabled={
                row?.busy ||
                row?.work?.event_id === item.id ||
                list.isFetching ||
                list.isError ||
                outreach.busy
              }
              onClick={() => void changeAvailability(item)}
            >
              {!item.public
                ? 'Restore as sold out'
                : item.is_sold_out
                  ? 'Return to listings'
                  : 'Mark as sold out'}
            </Button>
          )}
          {item.public && !item.is_sold_out && outreach.visible && (
            <Button
              type='button'
              size='sm'
              variant='outline'
              disabled={
                row?.busy ||
                list.isFetching ||
                list.isError ||
                outreach.busy ||
                item.can_send_email !== true
              }
              onClick={() => outreach.send(item)}
            >
              Send email
            </Button>
          )}
          · {item.kind} · {item.start?.slice(0, 10)}
          <Button
            size='sm'
            disabled={row?.busy}
            variant='outline'
            onClick={() => void run(item, false)}
          >
            Edit offer
          </Button>
          {item.public && (
            <Button
              size='sm'
              disabled={row?.busy}
              variant='outline'
              onClick={() => void run(item, true)}
            >
              Withdraw
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}
function Values({ value }: { value: unknown }) {
  if (value == null || value === '') return null
  if (Array.isArray(value))
    return (
      <ol className='list-inside list-decimal'>
        {value.map((v, i) => (
          <li key={i}>
            <Values value={v} />
          </li>
        ))}
      </ol>
    )
  if (typeof value === 'object')
    return (
      <dl>
        {Object.entries(value)
          .filter(
            ([, v]) => v != null && v !== '' && (!Array.isArray(v) || v.length)
          )
          .map(([k, v]) => (
            <div
              key={k}
              className='grid gap-1 border-b py-1 sm:grid-cols-[10rem_1fr]'
            >
              <dt className='text-muted-foreground capitalize'>
                {k.replace(/_/g, ' ')}
              </dt>
              <dd className='whitespace-pre-wrap'>
                <Values value={v} />
              </dd>
            </div>
          ))}
      </dl>
    )
  return (
    <>
      {typeof value === 'boolean'
        ? value
          ? 'Yes'
          : 'No'
        : String(value).replace(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d):00Z$/, '$1 $2')}
    </>
  )
}
function Review({ result, work }: { result: Preview; work: Work }) {
  const { view, related } = result
  const { venue, teacher } = view
  const { facts } = view.data
  const portrait = teacher.portrait?.url
    ? teacher.portrait
    : work.teacher.portrait
  return (
    <article className='space-y-3 rounded border p-4'>
      <h3 className='text-xl font-semibold'>
        Review · {view.data.facts.title}
      </h3>
      <p>
        Organizer ·{' '}
        <a
          target='_blank'
          rel='noreferrer'
          className='underline'
          href={PUBLIC_SITE_URL + '/studio/' + view.slug}
        >
          {view.name}
        </a>{' '}
        · {view.address}, {view.city}
      </p>
      <p>
        Venue ·{' '}
        {venue
          ? [
              venue.title,
              venue.address_line1,
              venue.postal_code,
              venue.city,
              venue.state_province,
              venue.country,
              venue.country_code,
            ]
              .filter(Boolean)
              .join(', ')
          : 'Online'}
      </p>
      {venue && <MapPoint {...venue} />}
      <p>
        First start ·{' '}
        {work.facts.kind === 'workshop'
          ? view.start.slice(0, 16).replace('T', ' ')
          : view.start.slice(0, 10)}{' '}
        · {work.timezone}
        {work.local_time && (
          <span>
            {' '}
            · Verified start {work.local_time} (only calendar dates are
            published)
          </span>
        )}
      </p>
      <p>Information only. No reservation requests or booking before claim.</p>
      <div className='flex flex-wrap gap-2'>
        {work.gallery.map((p) => (
          <Picture key={p.digest} photo={p} />
        ))}
      </div>
      <Values
        value={
          facts.kind === 'workshop'
            ? {
                ...facts,
                occurrences: undefined,
                program: undefined,
                sessions: workshopPlan(facts).rows,
              }
            : facts
        }
      />
      <h4>
        Instructor · {teacher.name}
        {!work.teacher.id && ' · new public profile without invitation'}
      </h4>
      {portrait && <Picture photo={portrait} />}
      <p>{teacher.short_bio}</p>
      <p>{teacher.description}</p>
      {!!related.length && (
        <aside>
          Check other editions before publishing{' '}
          {related.map((item) => (
            <p key={item.id}>
              <Link item={item} /> · {item.start?.slice(0, 10)}
            </p>
          ))}
        </aside>
      )}
    </article>
  )
}
export function Confirmation({ id, work }: { id: string; work: Work }) {
  const row = useRows((rows) => rows.get(id))
  const client = useQueryClient()
  const preview = useMutation({
    mutationFn: () => previewOffer(id, work),
    onError: () => undefined,
    retry: false,
  })
  const publish = useMutation({
    mutationFn: (token: string) => publishOffer(id, work, token),
    onError: () => undefined,
    retry: false,
  })
  const status = useMutation({
    mutationFn: () => publicationStatus(id, work),
    onError: () => undefined,
    retry: false,
  })
  const [checked, check] = useState<Work>()
  const [error, setError] = useState('')
  const reviewed = row?.preview?.work === work ? row.preview.result : undefined
  async function run(action: 'preview' | 'publish' | 'check') {
    if (read(id).busy || read(id).work !== work) return
    const active = session()
    patch(id, { busy: true })
    setError('')
    try {
      if (action === 'preview') {
        const result = await preview.mutateAsync()
        if (active() && read(id).work === work)
          patch(id, { preview: { work, result } })
        return
      }
      const published =
        action === 'publish'
          ? await publish.mutateAsync(reviewed!.token)
          : await status.mutateAsync()
      if (!active()) return
      if (published) {
        patch(id, { published, work: undefined, checked: false })
        await client.invalidateQueries({ queryKey: key(id) })
        await client.invalidateQueries({ queryKey: DIRECTORY_LISTINGS_KEY })
      } else patch(id, { uncertain: false })
    } catch (e) {
      if (!active()) return
      if (
        action === 'publish' &&
        (!isAxiosError(e) || !e.response || e.response.status >= 500)
      ) {
        patch(id, { uncertain: true })
        setError('Unknown publication result. Check status before retrying.')
      } else {
        if (action === 'check')
          await client.invalidateQueries({ queryKey: key(id) })
        setError(
          action === 'check'
            ? 'Could not verify this version. Review the refreshed branch publications before editing again.'
            : message(e)
        )
      }
    } finally {
      if (active()) patch(id, { busy: false })
    }
  }
  const blocked =
    work.gallery.length < 5 ||
    !work.teacher.name.trim() ||
    !work.facts.title?.trim() ||
    !!work.source.cancelled
  const resolving = useIsMutating({ mutationKey: ['venue-pin'] }) > 0
  const missingPin =
    (work.facts.kind === 'retreat' || work.facts.is_onsite) &&
    (!work.venue.id || !work.event_id) &&
    (work.venue.latitude == null || work.venue.longitude == null)
  const sessionProblem =
    work.facts.kind === 'workshop' && workshopPlan(work.facts).problem
  return (
    <div className='space-y-3'>
      {work.source.cancelled && (
        <p role='alert'>
          Cancelled edition. Verify a new source before preparing another
          edition.
        </p>
      )}
      {blocked && (
        <p>Preview needs a title, an instructor and five different photos.</p>
      )}
      {missingPin && (
        <p role='alert'>
          Select a map address or enter the venue coordinates before preview.
        </p>
      )}
      {sessionProblem && <p role='alert'>{sessionProblem}</p>}
      <label>
        <input
          type='checkbox'
          checked={checked === work}
          onChange={(e) => check(e.target.checked ? work : undefined)}
        />{' '}
        I verified this edition, start,{' '}
        {work.facts.kind === 'workshop' && 'session descriptions, '}venue and
        instructor.
      </label>
      {error && (
        <p role='alert' className='text-destructive'>
          {error}
        </p>
      )}
      {row?.uncertain ? (
        <Button onClick={() => void run('check')}>
          Check publication status
        </Button>
      ) : reviewed && checked === work ? (
        <>
          <Review result={reviewed} work={work} />
          <Button
            disabled={resolving || !!sessionProblem}
            onClick={() => void run('publish')}
          >
            {work.event_id
              ? 'Confirm and publish changes'
              : 'Publish this edition'}
          </Button>
        </>
      ) : (
        <Button
          disabled={
            resolving ||
            blocked ||
            missingPin ||
            !!sessionProblem ||
            checked !== work
          }
          onClick={() => void run('preview')}
        >
          Preview
        </Button>
      )}
    </div>
  )
}
