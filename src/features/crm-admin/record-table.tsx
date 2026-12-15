import type { PropsWithChildren } from 'react'
import { Table } from '@/components/ui/table'

// Keep the action column reachable while the other columns scroll on small screens.
export function RecordTable({ children }: PropsWithChildren) {
  return (
    <Table className='min-w-[42rem] table-fixed [&_td]:[overflow-wrap:anywhere] [&_td]:whitespace-normal [&_th]:whitespace-normal [&_tr>*:last-child:not([colspan])]:sticky [&_tr>*:last-child:not([colspan])]:end-0 [&_tr>*:last-child:not([colspan])]:bg-background'>
      {children}
    </Table>
  )
}
