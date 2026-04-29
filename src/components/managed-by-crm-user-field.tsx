import { AlertTriangle } from 'lucide-react'
import { EntityReferenceField } from '@/components/entity-reference-field'
import { cn } from '@/lib/utils'

type ManagedByCrmUserFieldProps = {
  value: string
  onChange: (value: string) => void
}

export function ManagedByCrmUserField({
  value,
  onChange,
}: ManagedByCrmUserFieldProps) {
  const isManaged = Boolean(value)

  return (
    <div
      className={cn(
        'space-y-2 rounded-md border p-3',
        isManaged && 'border-destructive bg-destructive/10'
      )}
    >
      {isManaged ? (
        <div className='flex items-start gap-2 text-destructive'>
          <AlertTriangle className='mt-0.5 size-4 shrink-0' />
          <p className='text-sm font-medium'>
            Emails for this user are sent to the assigned CRM manager.
          </p>
        </div>
      ) : null}
      <EntityReferenceField
        value={value}
        onChange={onChange}
        entityType='crm-user'
        placeholder='Select CRM manager'
        allowEmpty
      />
    </div>
  )
}
