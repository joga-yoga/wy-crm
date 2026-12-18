import assert from 'node:assert/strict'
import {
  useCity,
  scanCity,
  find,
  patch,
  read,
  blank,
} from '../src/features/crm-admin/directory/offers/memory'
import {
  newWork,
  sourceLink,
  withSessions,
  workshopPlan,
} from '../src/features/crm-admin/directory/offers/model'
import { useAuthStore } from '../src/stores/auth-store'
import type { DirectoryListing } from '../src/types/admin-directory'

const listing = {
  name: 'Room',
  city: 'Kraków',
  address: 'Main 1',
} as DirectoryListing
const work = newWork(listing, blank, {
  values: {
    occurrences: [
      { start_time: '2099-01-03T11:00:00Z' },
      { end_time: '2099-01-04T11:00:00Z' },
    ],
  },
})
assert.equal(work.venue.city, 'Kraków')
assert.equal(
  work.facts.kind === 'workshop' && work.facts.occurrences?.length,
  2
)
assert.ok(work.facts.kind === 'workshop')
assert.equal(work.facts.program, undefined)
assert.deepEqual(
  workshopPlan(work.facts).rows.map((r) => r.description),
  ['', '']
)
const later = {
  start_time: '2099-01-03T11:00:00Z',
  end_time: '2099-01-03T12:00:00Z',
}
const earlier = {
  start_time: '2099-01-02T10:00:00Z',
  end_time: '2099-01-02T11:00:00Z',
}
const sessions = { ...work.facts, occurrences: [later, earlier] }
const balance = { description: 'Balance practice' }
const breath = { description: 'Breath work' }
const other = { description: 'Unmatched source text' }
for (const program of [
  undefined,
  [],
  [balance],
  [balance, { description: '  ' }],
]) {
  assert.match(workshopPlan({ ...sessions, program }).problem, /description/)
}
const prepared = newWork(listing, blank, {
  values: {
    occurrences: sessions.occurrences,
    program: [balance, breath, other],
  },
})
assert.ok(prepared.facts.kind === 'workshop')
const { rows, extra, problem } = workshopPlan(prepared.facts)
assert.match(problem, /extra/)
assert.deepEqual(extra, [other])
assert.deepEqual(rows, [
  { ...later, ...balance },
  { ...earlier, ...breath },
])
const removed = withSessions(prepared.facts, rows.slice(1), extra)
assert.deepEqual(removed.occurrences, [earlier])
assert.deepEqual(removed.program, [breath, other])
assert.deepEqual(workshopPlan(removed).extra, [other])
const added = withSessions(
  removed,
  [...rows.slice(1), { description: '' }],
  extra
)
assert.deepEqual(added.program, [breath, { description: '' }, other])
assert.deepEqual(workshopPlan(added).extra, [other])
const complete = withSessions(sessions, rows, [])
assert.equal(workshopPlan(complete).problem, '')
assert.deepEqual(complete.occurrences, [later, earlier])
assert.deepEqual(complete.program, [balance, breath])
assert.match(
  workshopPlan({ ...complete, occurrences: [later, later] }).problem,
  /distinct/
)
assert.equal(
  workshopPlan({ ...complete, program: [breath, breath] }).problem,
  ''
)
assert.equal(newWork(listing, { ...blank, kind: 'retreat' }).venue.city, '')
assert.equal(
  newWork(listing, blank, { values: {}, location_city: 'Sopot' }).venue.city,
  'Sopot'
)
const course = newWork(
  listing,
  { ...blank, kind: 'course' },
  { values: { training_hours: 40, deposit_amount: 100 } }
)
assert.equal(course.facts.kind === 'course' && course.facts.training_hours, 40)
assert.equal(course.facts.price, undefined)
for (const bad of [
  'javascript:1',
  'https://127.0.0.1',
  'https://szkolyjogi.pl/',
  'http://[::1]',
  'https://user@example.com',
  'file:///file',
  'https://0x7f000001',
  'https://name.local',
])
  assert.equal(sourceLink(bad), undefined)
const branch = (
  external_id: string,
  offer_eligible = true,
  city_slug = 'c'
) => ({ external_id, offer_eligible, city_slug })
const calls: string[] = []
let concurrent = 0
async function discover(id: string) {
  calls.push(id)
  assert.equal(++concurrent, 1)
  await Promise.resolve()
  concurrent--
  if (id === 'bad') throw Error()
  return { items: [], partial: id === 'partial' }
}
patch('a', { work })
const page = async (offset: number) => ({
  total: 7,
  items: offset
    ? [branch('a'), branch('other', true, 'd'), branch('partial')]
    : [branch('a'), branch('bad'), branch('hidden', false), branch('empty')],
})
await Promise.all([
  scanCity('c', page, discover),
  scanCity('c', page, discover),
])
assert.deepEqual(calls, ['a', 'bad', 'empty', 'partial'])
assert.equal(read('bad').search, 'failed')
assert.equal(read('empty').search, 'done')
assert.equal(read('partial').results?.partial, true)
assert.equal(read('a').work, work)
assert.equal(useCity.getState().done, 4)
await find('bad', async () => ({ items: [], partial: false }))
assert.equal(read('bad').search, 'done')
const pending = find('slow', discover)
useAuthStore.setState((s) => ({ auth: { ...s.auth, accessToken: 'other' } }))
await pending
assert.equal(read('a').work, undefined)
assert.equal(read('slow').search, undefined)
assert.equal(useCity.getState().city, undefined)

const { useMetrics, rate, score, observe } =
  await import('../src/stores/offer-metrics')
assert.equal(score('price', useMetrics.getState().samples), 'Unrated')
observe('search;dur=10.12, discovery;dur=41')
observe('search;dur=3, unconfigured')
observe('extract;dur=7')
observe('writer;dur=5')
observe(undefined)
assert.equal(useMetrics.getState().missing, 1)
assert.deepEqual(useMetrics.getState().timing.search, { calls: 2, ms: 13.12 })
assert.equal(useMetrics.getState().timing.discovery.calls, 1)
rate(work.request_id, 'price', 'correct')
rate(work.request_id, 'price', 'corrected')
rate(course.request_id, 'price', 'correct')
assert.equal(score('price', useMetrics.getState().samples), '1 / 2')
patch('one', { open: true })
patch('one', { open: false })
patch('one', { open: true })
assert.equal(useMetrics.getState().timing.search.calls, 2)
assert.equal(useMetrics.getState().samples.size, 2)
useAuthStore.setState((s) => ({ auth: { ...s.auth, accessToken: 'next' } }))
assert.equal(useMetrics.getState().samples.size, 0)
assert.equal(useMetrics.getState().timing.writer.calls, 0)
