import type { DirectoryListing } from '@/types/admin-directory'
import type {
  Block,
  Facts,
  Prepared,
  Session,
  Source,
  Work,
  Workshop,
} from '@/types/directory-offer'

type SessionRow = Session & { description: string }

export function workshopPlan(facts: Workshop) {
  const program = facts.program ?? []
  const rows = (facts.occurrences ?? []).map((session, i) => ({
    ...session,
    description: program[i]?.description ?? '',
  }))
  const extra = program.slice(rows.length)
  const starts = rows.map((row) => row.start_time)
  let problem = ''
  if (extra.length)
    problem = 'Add a session for each extra program description or remove it.'
  else if (!rows.length || rows.some((row) => !row.start_time || !row.end_time))
    problem = 'Enter a start and end for each session.'
  else if (new Set(starts).size !== starts.length)
    problem = 'Use distinct session start times to keep descriptions in order.'
  else if (rows.some((row) => !row.description.trim()))
    problem = 'Enter a verified program description for each session.'
  return { rows, extra, problem }
}

export function withSessions(
  facts: Workshop,
  rows: SessionRow[],
  extra: Block[]
): Workshop {
  return {
    ...facts,
    occurrences: rows.map(({ start_time, end_time }) => ({
      start_time,
      end_time,
    })),
    program: [...rows.map(({ description }) => ({ description })), ...extra],
  }
}

export function newWork(
  branch: DirectoryListing,
  source: Source,
  prepared?: Prepared
): Work {
  const facts = { ...prepared?.values, kind: source.kind } as Facts
  const away =
    facts.kind === 'retreat' ||
    prepared?.location_title ||
    prepared?.location_city
  if (
    facts.kind !== 'retreat' &&
    facts.is_onsite === undefined &&
    !facts.is_online
  )
    facts.is_onsite = true
  return {
    prepared: !!prepared,
    request_id: crypto.randomUUID(),
    source,
    facts,
    teacher: { name: '' },
    gallery: [],
    timezone: 'Europe/Warsaw',
    venue: away
      ? {
          title: prepared?.location_title ?? '',
          city: prepared?.location_city ?? '',
          address_line1: '',
        }
      : {
          title: branch.name,
          address_line1: branch.address ?? '',
          city: branch.city ?? '',
        },
  }
}

export function sourceLink(value: string) {
  try {
    const url = new URL(value)
    if (
      !/^https?:\/\//i.test(value) ||
      /[\s\\]/.test(value) ||
      url.username ||
      url.password ||
      url.port ||
      !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(url.hostname) ||
      /(^|\.)(szkolyjogi\.pl|internal|local|localhost|home|lan|arpa)$/.test(
        url.hostname
      )
    )
      return
    return url.href
  } catch {
    return
  }
}
