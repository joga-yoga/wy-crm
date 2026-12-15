export type RemovalTarget =
  | {
      scope:
        | 'account'
        | 'partner'
        | 'studio'
        | 'room'
        | 'location'
        | 'retreat'
        | 'workshop'
        | 'course'
        | 'class'
      id: string
    }
  | { scope: 'instructor'; id: string; detach_teaching?: boolean }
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
  can_detach_teaching: boolean
  media_count: number
}
