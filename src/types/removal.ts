export type RemovalTarget =
  | {
      scope:
        | 'account'
        | 'partner'
        | 'studio'
        | 'instructor'
        | 'room'
        | 'location'
        | 'retreat'
        | 'workshop'
        | 'course'
        | 'class'
      id: string
    }
  | { scope: 'membership'; id: string; studio_id: string }

export interface RemovalPreview {
  target: RemovalTarget
  revision: string
  label: string
  account_id: string | null
  partner_id: string | null
  owners: string[]
  remove: Record<string, number>
  detach: Record<string, number>
  keep: Record<string, number>
  impact: Record<string, number>
  notes: string[]
  blockers: string[]
  media_count: number
}
