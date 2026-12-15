import type { ComponentProps } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { Main } from '@/components/layout/main'
import { ReadStatus } from '@/components/read-status'

type Props = ComponentProps<typeof Main> & {
  reads: ComponentProps<typeof ReadStatus>['query'][]
}

// Keep the mounted draft during a failed refresh, but never offer an empty
// edit form while its source record or linked account is missing.
export function EditorMain({ reads, children, ...props }: Props) {
  const missing = reads.some((read) => !read.data)
  const failed = reads.some((read) => read.error)
  return (
    <Main {...props}>
      {reads.map((query, index) => (
        <ReadStatus
          key={index}
          query={query}
          label={index === 0 ? 'record' : 'linked account'}
        />
      ))}
      {missing ? (
        !failed && <Skeleton className='h-40 w-full' />
      ) : (
        <div inert={failed}>{children}</div>
      )}
    </Main>
  )
}
