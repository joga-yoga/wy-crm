import type {
  Discovery,
  Source,
  Work,
  Preview,
  Published,
} from '@/types/directory-offer'
import { create } from 'zustand'
import { useAuthStore } from '@/stores/auth-store'
import { count } from '@/stores/offer-metrics'

export type Row = {
  open?: boolean
  waiting?: boolean
  search?: 'loading' | 'failed' | 'done'
  results?: Discovery
  source: Source
  checked?: boolean
  error?: string
  busy?: boolean
  work?: Work
  preview?: { work: Work; result: Preview }
  published?: Published
  uncertain?: boolean
  pages?: Map<string, string>
}
export const blank: Source = { kind: 'workshop', passage: '', url: '' }
const initial: Row = { source: blank }
export const useRows = create<Map<string, Row>>(() => new Map())
export const read = (id: string) => useRows.getState().get(id) ?? initial
export function patch(id: string, values: Partial<Row>) {
  useRows.setState(
    new Map(useRows.getState()).set(id, {
      ...read(id),
      ...('work' in values
        ? {
            preview: undefined,
            uncertain:
              values.work?.request_id === read(id).work?.request_id &&
              read(id).uncertain,
          }
        : {}),
      ...values,
    }),
    true
  )
}
let epoch = 0
export function session() {
  const current = epoch
  return () => current === epoch
}
useAuthStore.subscribe(({ auth }, { auth: previous }) => {
  if (
    previous.accessToken !== auth.accessToken ||
    previous.user?.id !== auth.user?.id
  ) {
    epoch++
    useCity.setState(
      { city: undefined, running: false, done: 0, total: 0, error: false },
      true
    )
    useRows.setState(new Map(), true)
  }
})
export async function find(
  id: string,
  run: (id: string) => Promise<Discovery>
) {
  if (read(id).search === 'loading') return
  const active = session()
  patch(id, { search: 'loading' })
  try {
    const results = await run(id)
    if (active()) {
      patch(id, { results, search: 'done' })
      count('found', new Set(results.items.map((item) => item.url)).size)
    }
  } catch {
    if (active()) patch(id, { search: 'failed' })
  }
}

type Run = {
  city?: string
  running: boolean
  done: number
  total: number
  error: boolean
}
export const useCity = create<Run>(() => ({
  running: false,
  done: 0,
  total: 0,
  error: false,
}))

export async function scanCity(
  city: string,
  page: (offset: number) => Promise<{
    total: number
    items: {
      external_id: string
      offer_eligible: boolean
      city_slug: string | null
    }[]
  }>,
  run: (id: string) => Promise<Discovery>
) {
  if (!city || useCity.getState().running) return
  const active = session()
  const ids = new Set<string>()
  useCity.setState({ city, running: true, done: 0, total: 0, error: false })
  try {
    let offset = 0
    for (;;) {
      const result = await page(offset)
      if (!active()) return
      for (const item of result.items) {
        if (
          item.city_slug === city &&
          item.offer_eligible &&
          read(item.external_id).search !== 'loading'
        )
          ids.add(item.external_id)
      }
      offset += result.items.length
      if (offset >= result.total) break
      if (!result.items.length) throw Error('Missing directory page')
    }
    useCity.setState({ total: ids.size })
    for (const id of ids) patch(id, { waiting: true })
    for (const id of ids) {
      if (!active()) return
      patch(id, { waiting: false })
      await find(id, run)
      if (!active()) return
      useCity.setState(({ done }) => ({ done: done + 1 }))
    }
  } catch {
    if (active()) useCity.setState({ error: true })
  } finally {
    if (active()) useCity.setState({ running: false })
  }
}
