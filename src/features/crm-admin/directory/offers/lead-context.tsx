import type { Lead } from '@/types/directory-offer'

export function LeadContext({ item }: { item: Lead }) {
  return (
    <aside className='space-y-1 rounded bg-muted p-3'>
      <strong>
        {[item.title, item.literal_date || item.start, item.place]
          .filter(Boolean)
          .join(' · ') || 'Selected edition'}
      </strong>
      {item.cancelled && <p>Cancelled</p>}
      <blockquote className='max-h-32 overflow-auto whitespace-pre-wrap'>
        {item.quote}
      </blockquote>
    </aside>
  )
}
