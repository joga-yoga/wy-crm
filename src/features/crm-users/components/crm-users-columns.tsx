import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type ColumnDef } from '@tanstack/react-table'
import { Pencil } from 'lucide-react'
import { DataTableColumnHeader } from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { type CRMUser, UserRole } from '@/types/crm-user'

type CRMUsersColumnsOptions = {
  onEdit: (user: CRMUser) => void
  onToggleStatus: (user: CRMUser, isActive: boolean) => void
  isStatusUpdating?: boolean
}

const roleBadgeClass: Record<UserRole, string> = {
  [UserRole.SUPERADMIN]:
    'border-blue-200 bg-blue-100 text-blue-700 hover:bg-blue-100',
  [UserRole.EDITOR]: 'border-green-200 bg-green-100 text-green-700 hover:bg-green-100',
  [UserRole.SUPPORT]: 'border-gray-300 bg-gray-100 text-gray-700 hover:bg-gray-100',
}

export const getCRMUsersColumns = ({
  onEdit,
  onToggleStatus,
  isStatusUpdating = false,
}: CRMUsersColumnsOptions): ColumnDef<CRMUser>[] => [
  {
    accessorKey: 'full_name',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Full Name' />
    ),
    enableHiding: false,
  },
  {
    accessorKey: 'email',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Email' />,
  },
  {
    accessorKey: 'role',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Role' />,
    cell: ({ row }) => {
      const role = row.getValue('role') as UserRole
      return (
        <Badge variant='outline' className={cn('font-medium', roleBadgeClass[role])}>
          {role}
        </Badge>
      )
    },
    filterFn: (row, id, value) => value.includes(row.getValue(id)),
    enableSorting: false,
  },
  {
    accessorKey: 'is_active',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Status' />,
    cell: ({ row }) => {
      const isActive = row.getValue('is_active') as boolean
      return (
        <div className='flex items-center gap-2'>
          <Switch
            checked={isActive}
            disabled={isStatusUpdating}
            onCheckedChange={(checked) => onToggleStatus(row.original, checked)}
          />
          <Badge variant={isActive ? 'default' : 'secondary'}>
            {isActive ? 'Active' : 'Inactive'}
          </Badge>
        </div>
      )
    },
    filterFn: (row, id, value) => value.includes(String(row.getValue(id))),
    enableSorting: false,
  },
  {
    id: 'actions',
    enableHiding: false,
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant='ghost'
            className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'
            aria-label='Open actions'
          >
            <DotsHorizontalIcon className='h-4 w-4' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-[160px]'>
          <DropdownMenuItem onClick={() => onEdit(row.original)}>
            Edit
            <DropdownMenuShortcut>
              <Pencil size={16} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },
]
