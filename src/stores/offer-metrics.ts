import { create } from 'zustand'
import { useAuthStore } from './auth-store'

export const stages = {
  search: 'Search',
  discovery: 'Responses · discovery',
  extract: 'Extract',
  writer: 'Responses · preparation',
}
export const checks = ['type', 'dates', 'price', 'branch'] as const
type Stage = keyof typeof stages
type Check = (typeof checks)[number]
type Rating = Partial<Record<Check, 'correct' | 'corrected'>>
type Stat = { calls: number; ms: number }
const empty = (): Stat => ({ calls: 0, ms: 0 })
const initial = () => ({
  timing: {
    search: empty(),
    discovery: empty(),
    extract: empty(),
    writer: empty(),
  },
  missing: 0,
  found: 0,
  checked: 0,
  unavailable: 0,
  selected: 0,
  samples: new Map<string, Rating>(),
})
export const useMetrics = create(() => initial())
useAuthStore.subscribe(({ auth }, { auth: prev }) => {
  if (prev.accessToken !== auth.accessToken || prev.user?.id !== auth.user?.id)
    useMetrics.setState(initial(), true)
})
// Best effort only. Never retain links, source content or provider responses.
export function count(
  key: 'found' | 'checked' | 'unavailable' | 'selected',
  amount = 1
) {
  useMetrics.setState((s) => ({ ...s, [key]: s[key] + amount }))
}
export function observe(header: unknown) {
  try {
    const raw = typeof header === 'string' ? header : ''
    const entries = raw
      .split(',')
      .map((value) =>
        value
          .trim()
          .match(/^(search|discovery|extract|writer);dur=(\d+(?:\.\d+)?)$/)
      )
      .filter(Boolean)
    if (!entries.length && !raw.includes('unconfigured'))
      useMetrics.setState((s) => ({ missing: s.missing + 1 }))
    for (const match of entries) {
      if (!match) continue
      const key = match[1] as Stage
      const ms = Number(match[2])
      if (Number.isFinite(ms))
        useMetrics.setState((s) => ({
          timing: {
            ...s.timing,
            [key]: {
              calls: s.timing[key].calls + 1,
              ms: s.timing[key].ms + ms,
            },
          },
        }))
    }
  } catch {
    /* Measurement cannot block preparation. */
  }
}
export function rate(id: string, key: Check, value: string) {
  const samples = new Map(useMetrics.getState().samples)
  const row = { ...samples.get(id) }
  if (value === 'correct' || value === 'corrected') row[key] = value
  else delete row[key]
  if (Object.keys(row).length) samples.set(id, row)
  else samples.delete(id)
  useMetrics.setState({ samples })
}
export function score(key: Check, samples: Map<string, Rating>) {
  const reviewed = [...samples.values()].filter((r) => r[key])
  return reviewed.length
    ? reviewed.filter((r) => r[key] === 'corrected').length +
        ' / ' +
        reviewed.length
    : 'Unrated'
}
