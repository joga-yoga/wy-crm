import { useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  discoverOffers,
  prepareOffer,
  extractAnnouncement,
} from '@/services/api'
import type { DirectoryListing } from '@/types/admin-directory'
import type { Kind, Lead, Source } from '@/types/directory-offer'
import { count } from '@/stores/offer-metrics'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TableCell, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Editor } from './editor'
import { LeadContext } from './lead-context'
import { find, useRows, read, patch, blank, session } from './memory'
import { sourceLink, newWork } from './model'
import { Existing } from './publication'

function Evidence({
  items,
  choose,
}: {
  items: Lead[]
  choose: (item: Lead) => void
}) {
  return items.map((item, i) => (
    <div
      key={i}
      className='my-2 min-w-0 rounded-md border p-3 [overflow-wrap:anywhere]'
    >
      <strong>
        {item.title || 'Untitled'} · {item.kind || 'Unknown type'}
      </strong>{' '}
      {item.cancelled && ' · Cancelled'}{' '}
      {item.uncertain_branch && ' · Check branch'}
      <p>
        {[item.start, item.literal_date, item.place]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <blockquote className='my-1 line-clamp-4 text-muted-foreground'>
        {item.quote}
      </blockquote>
      <Button size='sm' variant='outline' onClick={() => choose(item)}>
        Select edition
      </Button>{' '}
      <a
        className='underline'
        href={sourceLink(item.url)}
        target='_blank'
        rel='noreferrer'
      >
        {item.url}
      </a>
    </div>
  ))
}

export function OfferRow({ listing }: { listing: DirectoryListing }) {
  const id = listing.external_id
  const row = useRows((rows) => rows.get(id)) ?? read(id)
  const { source, results, work, busy } = row
  const area = useRef<HTMLTextAreaElement>(null)
  const search = useMutation({
    mutationFn: discoverOffers,
    onError: () => undefined,
    retry: false,
  })
  const extract = useMutation({
    mutationFn: (url: string) => extractAnnouncement(id, url),
    onError: () => undefined,
    retry: false,
  })
  const prepare = useMutation({
    mutationFn: (item: Source) => prepareOffer(id, item),
    onError: () => undefined,
    retry: false,
  })
  const group = (name: Lead['group']) =>
    results?.items.filter((item) => item.group === name) ?? []
  const counts = (['retreat', 'workshop', 'course'] as const)
    .map(
      (kind) =>
        kind +
        ' ' +
        group('upcoming').filter((item) => item.kind === kind).length
    )
    .join(' · ')
  const setSource = (value: Partial<Source>) =>
    patch(id, {
      source: { ...source, ...value },
      checked: false,
      error: undefined,
    })
  function choose(item: Lead) {
    if (
      busy ||
      (source.passage && !confirm('Replace the current source passage?'))
    )
      return
    count('selected')
    setSource({
      edition: item,
      mixedPage:
        (results?.items.filter((lead) => lead.url === item.url).length ?? 0) >
        1,
      kind: item.kind ?? source.kind,
      url: item.url,
      passage: '',
      cancelled: item.cancelled,
    })
    area.current?.focus()
  }
  async function start(action: 'extract' | 'prepare' | 'manual') {
    if (read(id).busy) return
    if (
      (action !== 'extract' ? work : source.passage) &&
      !confirm(
        action === 'extract'
          ? 'Replace the passage with page text?'
          : 'Replace the open editor and its changes?'
      )
    )
      return
    const active = session()
    patch(id, { busy: true, error: undefined })
    try {
      if (action === 'extract') {
        const url = source.url
        const passage = row.pages?.get(url) ?? (await extract.mutateAsync(url))
        if (active())
          patch(id, {
            source: { ...source, passage },
            checked: false,
            pages: new Map(row.pages).set(url, passage),
          })
      } else {
        const data =
          action === 'prepare' ? await prepare.mutateAsync(source) : undefined
        if (active()) patch(id, { work: newWork(listing, source, data) })
      }
    } catch {
      if (active())
        patch(id, {
          error:
            action === 'extract'
              ? 'Could not read the page. Paste the announcement below.'
              : 'Could not prepare. Check access or enter fields manually.',
        })
    } finally {
      if (active()) patch(id, { busy: false })
    }
  }
  const loading = row.search === 'loading'
  const available = listing.offer_eligible
  const website = sourceLink(listing.website ?? '')
  return (
    <TableRow className='bg-muted/20'>
      <TableCell colSpan={5} className='whitespace-normal'>
        <div className='flex max-w-[80vw] flex-wrap items-center gap-2 text-xs'>
          {website && (
            <a
              href={website}
              target='_blank'
              rel='noreferrer'
              className='max-w-52 truncate underline'
            >
              {website}
            </a>
          )}
          <Button
            size='sm'
            variant='outline'
            disabled={!available || loading || row.waiting}
            onClick={() => {
              patch(id, { open: true })
              void find(id, search.mutateAsync)
            }}
          >
            Find offers
          </Button>
          <Button
            size='sm'
            disabled={!available}
            variant='ghost'
            aria-expanded={!!row.open}
            onClick={() => patch(id, { open: !row.open })}
          >
            {row.open ? 'Close' : work ? 'Resume editor' : 'URL or text'}
          </Button>
          <span role='status'>
            {!available
              ? 'Import unavailable'
              : row.waiting
                ? 'Waiting'
                : loading
                  ? 'Searching…'
                  : row.search === 'failed'
                    ? results
                      ? 'Search failed. Previous results retained.'
                      : 'Search failed. Retry or paste one announcement.'
                    : !results
                      ? 'Not searched'
                      : results.partial
                        ? 'Partial results'
                        : !results.items.length
                          ? 'No leads'
                          : 'Search complete'}
          </span>
          {results && (
            <span>
              {counts} · Review {group('review').length} · Archive{' '}
              {group('archive').length}
            </span>
          )}
        </div>
        {available && row.open && (
          <section className='w-[min(80vw,68rem)] space-y-3 py-4 [overflow-wrap:anywhere]'>
            <h3 className='font-semibold'>
              {listing.name} · {listing.address}, {listing.city}
            </h3>
            <Existing id={id} />
            {(['upcoming', 'review', 'archive'] as const).map(
              (name) =>
                group(name).length > 0 && (
                  <details key={name} open={name !== 'archive'}>
                    <summary className='cursor-pointer capitalize'>
                      {name} ({group(name).length})
                    </summary>
                    <Evidence items={group(name)} choose={choose} />
                  </details>
                )
            )}
            <fieldset
              disabled={busy}
              className='grid min-w-0 gap-2 rounded-md border p-3'
            >
              <legend className='px-1 font-semibold'>
                Prepare one edition
              </legend>
              {source.edition && <LeadContext item={source.edition} />}
              <div className='flex flex-wrap gap-2'>
                <select
                  aria-label='Offer type'
                  className='rounded border bg-background p-2'
                  value={source.kind}
                  onChange={(e) => setSource({ kind: e.target.value as Kind })}
                >
                  <option value='workshop'>Workshop</option>
                  <option value='course'>Course</option>
                  <option value='retreat'>Retreat</option>
                </select>
                <Input
                  className='min-w-52 flex-1'
                  aria-label='Announcement URL'
                  placeholder='Public announcement URL'
                  value={source.url}
                  onChange={(e) =>
                    setSource({
                      url: e.target.value,
                      passage: '',
                      edition: undefined,
                      mixedPage: false,
                      cancelled: false,
                    })
                  }
                />
                <Button
                  variant='outline'
                  disabled={!sourceLink(source.url)}
                  onClick={() => void start('extract')}
                >
                  Read page
                </Button>
                <Button
                  variant='ghost'
                  onClick={() =>
                    setSource({
                      ...blank,
                      edition: undefined,
                      mixedPage: false,
                      cancelled: false,
                    })
                  }
                >
                  Clear source
                </Button>
              </div>
              <label>
                One edition only. Paste text or highlight a passage from the
                page.
                <Textarea
                  rows={5}
                  ref={area}
                  value={source.passage}
                  onChange={(e) => setSource({ passage: e.target.value })}
                />
              </label>
              <div>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => {
                    const el = area.current
                    if (el && el.selectionEnd > el.selectionStart)
                      setSource({
                        passage: el.value.slice(
                          el.selectionStart,
                          el.selectionEnd
                        ),
                      })
                  }}
                >
                  Keep selection
                </Button>
              </div>
              {source.mixedPage &&
                row.pages?.get(source.url) === source.passage && (
                  <p role='alert'>
                    Several editions share this page. Keep one passage or paste
                    its text.
                  </p>
                )}
              <label>
                <input
                  type='checkbox'
                  checked={!!row.checked}
                  onChange={(e) => patch(id, { checked: e.target.checked })}
                />{' '}
                I checked the branch, type and single edition.
              </label>
              <div className='flex gap-2'>
                <Button
                  disabled={
                    !row.checked ||
                    (source.mixedPage &&
                      row.pages?.get(source.url) === source.passage) ||
                    !source.passage.trim() ||
                    source.passage.length > 60000
                  }
                  onClick={() => void start('prepare')}
                >
                  Prepare
                </Button>
                <Button variant='outline' onClick={() => void start('manual')}>
                  Enter manually
                </Button>
                {busy && 'Working…'}
              </div>
              {row.error && <p role='alert'>{row.error}</p>}
            </fieldset>
            {work && (
              <fieldset disabled={busy}>
                <Editor
                  key={work.request_id}
                  listing={listing}
                  work={work}
                  onChange={(value) => patch(id, { work: value })}
                />
              </fieldset>
            )}
          </section>
        )}
      </TableCell>
    </TableRow>
  )
}
