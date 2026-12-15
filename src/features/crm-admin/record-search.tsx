import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Props = {
  value: string
  onChange: (value: string) => void
  fields: string
  count: number
  total: number
}

export function RecordSearch({ value, onChange, fields, count, total }: Props) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Input
        type='search'
        className='max-w-sm'
        autoComplete='off'
        aria-label={`Search by ${fields}`}
        placeholder={`Search by ${fields}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <Button type='button' variant='outline' onClick={() => onChange('')}>
          Clear search
        </Button>
      )}
      <span role='status' className='text-sm text-muted-foreground'>
        {count} of {total}
      </span>
    </div>
  )
}
