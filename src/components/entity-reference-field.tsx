import { ReadStatus } from '@/components/read-status'
import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronsUpDown, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import {
  getAdminPartners,
  getAdminRetreats,
  getAdminUsers,
  getAdminWorkshops,
  getCRMUsers,
} from '@/services/api'

type EntityType = 'admin-user' | 'crm-user' | 'event' | 'partner'

type EntityOption = {
  id: string
  label: string
  description?: string
  routeType?: 'retreat' | 'workshop'
}

type EntityReferenceFieldProps = {
  value: string
  onChange: (value: string) => void
  entityType: EntityType
  placeholder: string
  currentLabel?: string
  allowEmpty?: boolean
  disabled?: boolean
}

const emptyValue = '__none__'

function getFallbackLabel(value: string) {
  if (!value) return 'Unassigned'
  return `Selected ID: ${value}`
}

export function EntityReferenceField({
  value,
  onChange,
  entityType,
  placeholder,
  currentLabel,
  allowEmpty = false,
  disabled = false,
}: EntityReferenceFieldProps) {
  const [open, setOpen] = useState(false)

  const crmUsersQuery = useQuery({
    queryKey: ['crm-users'],
    queryFn: getCRMUsers,
    enabled: entityType === 'crm-user',
  })
  const { data: crmUsers = [] } = crmUsersQuery
  const adminUsersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: getAdminUsers,
    enabled: entityType === 'admin-user' && open,
  })
  const { data: adminUsers = [] } = adminUsersQuery
  const partnersQuery = useQuery({
    queryKey: ['admin-partners'],
    queryFn: getAdminPartners,
    enabled: entityType === 'partner',
  })
  const { data: partners = [] } = partnersQuery
  const retreatsQuery = useQuery({
    queryKey: ['admin-retreats'],
    queryFn: getAdminRetreats,
    enabled: entityType === 'event',
  })
  const { data: retreats = [] } = retreatsQuery
  const workshopsQuery = useQuery({
    queryKey: ['admin-workshops'],
    queryFn: getAdminWorkshops,
    enabled: entityType === 'event',
  })
  const { data: workshops = [] } = workshopsQuery

  const options = useMemo<EntityOption[]>(() => {
    if (entityType === 'crm-user') {
      return crmUsers.map((user) => ({
        id: user.id,
        label: user.full_name || user.email,
        description: user.email,
      }))
    }

    if (entityType === 'admin-user') {
      return adminUsers.map((user) => ({
        id: user.id,
        label: user.email,
        description: user.phone_number || undefined,
      }))
    }

    if (entityType === 'partner') {
      return partners.map((partner) => ({
        id: partner.id,
        label: partner.user_name || partner.id,
        description: partner.user_id,
      }))
    }

    return [
      ...retreats.map((event) => ({
        id: event.id,
        label: event.title,
        description: 'Retreat',
        routeType: 'retreat' as const,
      })),
      ...workshops.map((event) => ({
        id: event.id,
        label: event.title,
        description: 'Workshop',
        routeType: 'workshop' as const,
      })),
    ]
  }, [adminUsers, crmUsers, entityType, partners, retreats, workshops])

  const selectedOption = options.find((option) => option.id === value)
  const selectedLabel = selectedOption?.label ?? currentLabel ?? getFallbackLabel(value)
  const lookups = {
    'admin-user': [adminUsersQuery],
    'crm-user': [crmUsersQuery],
    partner: [partnersQuery],
    event: [retreatsQuery, workshopsQuery],
  }[entityType]
  const isLoading = lookups.some((query) => query.isLoading)
  const failed = lookups.some((query) => query.isError)

  return (
    <div className='flex gap-2'>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            aria-expanded={open}
            disabled={disabled}
            className='min-w-0 flex-1 justify-between px-3 font-normal'
          >
            <span className={cn('truncate', !value && 'text-muted-foreground')}>
              {value ? selectedLabel : placeholder}
            </span>
            <ChevronsUpDown className='ms-2 size-4 shrink-0 opacity-50' />
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-[--radix-popover-trigger-width] p-0' align='start'>
          {lookups.map((query, index) => (
            <ReadStatus key={index} label={placeholder} query={query} />
          ))}
          {!failed && (
            <Command>
              <CommandInput placeholder={placeholder} />
              <CommandList>
                <CommandEmpty>{isLoading ? 'Loading...' : 'No results found.'}</CommandEmpty>
                <CommandGroup>
                  {allowEmpty ? (
                    <CommandItem
                      value={emptyValue}
                      onSelect={() => {
                        onChange('')
                        setOpen(false)
                      }}
                    >
                      <Check className={cn('size-4', !value ? 'opacity-100' : 'opacity-0')} />
                      Unassigned
                    </CommandItem>
                  ) : null}
                  {options.map((option) => (
                    <CommandItem
                      key={option.id}
                      value={`${option.label} ${option.description ?? ''} ${option.id}`}
                      onSelect={() => {
                        onChange(option.id)
                        setOpen(false)
                      }}
                    >
                      <Check className={cn('size-4', value === option.id ? 'opacity-100' : 'opacity-0')} />
                      <span className='min-w-0 flex-1 truncate'>{option.label}</span>
                      {option.description ? (
                        <span className='text-muted-foreground truncate text-xs'>{option.description}</span>
                      ) : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          )}
        </PopoverContent>
      </Popover>
      <EntityLinkButton entityType={entityType} option={selectedOption} value={value} />
    </div>
  )
}

function EntityLinkButton({
  entityType,
  option,
  value,
}: {
  entityType: EntityType
  option?: EntityOption
  value: string
}) {
  if (!value) {
    return (
      <Button type='button' size='icon' variant='outline' disabled aria-label='Open linked entity'>
        <ExternalLink />
      </Button>
    )
  }

  if (entityType === 'crm-user') {
    return (
      <Button size='icon' variant='outline' asChild>
        <Link to='/crm-users/$userId/edit' params={{ userId: value }} aria-label='Open CRM user'>
          <ExternalLink />
        </Link>
      </Button>
    )
  }

  if (entityType === 'admin-user') {
    return (
      <Button size='icon' variant='outline' asChild>
        <Link to='/admin-users/$userId/edit' params={{ userId: value }} aria-label='Open user'>
          <ExternalLink />
        </Link>
      </Button>
    )
  }

  if (entityType === 'partner') {
    return (
      <Button size='icon' variant='outline' asChild>
        <Link to='/partners/$partnerId/edit' params={{ partnerId: value }} aria-label='Open partner'>
          <ExternalLink />
        </Link>
      </Button>
    )
  }

  if (option?.routeType === 'retreat') {
    return (
      <Button size='icon' variant='outline' asChild>
        <Link to='/retreats/$eventId/edit' params={{ eventId: value }} aria-label='Open retreat'>
          <ExternalLink />
        </Link>
      </Button>
    )
  }

  if (option?.routeType === 'workshop') {
    return (
      <Button size='icon' variant='outline' asChild>
        <Link to='/workshops/$eventId/edit' params={{ eventId: value }} aria-label='Open workshop'>
          <ExternalLink />
        </Link>
      </Button>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type='button' size='icon' variant='outline' disabled aria-label='Open event'>
          <ExternalLink />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Event type is not loaded</TooltipContent>
    </Tooltip>
  )
}
