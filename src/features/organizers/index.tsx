import { useMemo, useState } from 'react'
import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, UserPen } from 'lucide-react'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ConfigDrawer } from '@/components/config-drawer'
import { DataTableColumnHeader, DataTablePagination, DataTableToolbar } from '@/components/data-table'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  createAdminOrganizer,
  deleteAdminOrganizer,
  getAdminOrganizers,
  updateAdminOrganizer,
} from '@/services/api'
import { type AdminOrganizer, type AdminOrganizerPayload } from '@/types/admin-organizer'

const QUERY_KEY = ['admin-organizers'] as const

const formSchema = z.object({
  user_id: z.string().min(1, 'User ID is required'),
  name: z.string(),
  description: z.string(),
  phone_number: z.string(),
  google_place_id: z.string(),
  phone_verified: z.boolean(),
})

type FormValues = z.infer<typeof formSchema>

export function Organizers() {
  const queryClient = useQueryClient()
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})

  const [formOpen, setFormOpen] = useState(false)
  const [currentRow, setCurrentRow] = useState<AdminOrganizer | null>(null)
  const [deleteRow, setDeleteRow] = useState<AdminOrganizer | null>(null)

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      user_id: '',
      name: '',
      description: '',
      phone_number: '',
      google_place_id: '',
      phone_verified: false,
    },
  })

  const { data = [], isLoading, isFetching } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getAdminOrganizers,
  })

  const createMutation = useMutation({
    mutationFn: createAdminOrganizer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Organizer created')
      setFormOpen(false)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: Partial<AdminOrganizerPayload>
    }) =>
      updateAdminOrganizer(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Organizer updated')
      setFormOpen(false)
      setCurrentRow(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAdminOrganizer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Organizer deleted')
      setDeleteRow(null)
    },
  })

  const columns = useMemo<ColumnDef<AdminOrganizer>[]>(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => <DataTableColumnHeader column={column} title='Name' />,
        cell: ({ row }) => row.original.name || '-',
      },
      {
        accessorKey: 'user_id',
        header: ({ column }) => <DataTableColumnHeader column={column} title='User ID' />,
      },
      {
        accessorKey: 'phone_number',
        header: ({ column }) => <DataTableColumnHeader column={column} title='Phone' />,
        cell: ({ row }) => row.original.phone_number || '-',
      },
      {
        accessorKey: 'phone_verified',
        header: ({ column }) => <DataTableColumnHeader column={column} title='Verified Phone' />,
        cell: ({ row }) => (
          <Badge variant={row.original.phone_verified ? 'default' : 'secondary'}>
            {row.original.phone_verified ? 'Verified' : 'Unverified'}
          </Badge>
        ),
        enableSorting: false,
      },
      {
        id: 'actions',
        enableHiding: false,
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='ghost' className='flex h-8 w-8 p-0'>
                <DotsHorizontalIcon className='h-4 w-4' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-[160px]'>
              <DropdownMenuItem
                onClick={() => {
                  setCurrentRow(row.original)
                  form.reset({
                    user_id: row.original.user_id,
                    name: row.original.name || '',
                    description: row.original.description || '',
                    phone_number: row.original.phone_number || '',
                    google_place_id: row.original.google_place_id || '',
                    phone_verified: row.original.phone_verified,
                  })
                  setFormOpen(true)
                }}
              >
                Edit
                <DropdownMenuShortcut>
                  <UserPen size={16} />
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className='text-red-500!'
                onClick={() => setDeleteRow(row.original)}
              >
                Delete
                <DropdownMenuShortcut>
                  <Trash2 size={16} />
                </DropdownMenuShortcut>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [form]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  return (
    <>
      <Header fixed>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Organizers</h2>
            <p className='text-muted-foreground'>SUPERADMIN CRUD for organizers.</p>
          </div>
          <Button
            className='space-x-1'
            onClick={() => {
              setCurrentRow(null)
              form.reset({
                user_id: '',
                name: '',
                description: '',
                phone_number: '',
                google_place_id: '',
                phone_verified: false,
              })
              setFormOpen(true)
            }}
          >
            <span>Add Organizer</span>
            <Plus size={18} />
          </Button>
        </div>

        <div className='flex flex-1 flex-col gap-4'>
          <DataTableToolbar table={table} searchKey='name' searchPlaceholder='Filter organizers...' />
          <div className='overflow-hidden rounded-md border'>
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {isLoading || isFetching ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <TableRow key={idx}>
                      {columns.map((column, colIdx) => (
                        <TableCell key={`${column.id ?? colIdx}-${idx}`}>
                          <Skeleton className='h-5 w-full max-w-[180px]' />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : table.getRowModel().rows.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length} className='h-24 text-center'>
                      No organizers found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <DataTablePagination table={table} className='mt-auto' />
        </div>
      </Main>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader className='text-start'>
            <DialogTitle>{currentRow ? 'Edit Organizer' : 'Create Organizer'}</DialogTitle>
            <DialogDescription>
              {currentRow ? 'Update organizer fields.' : 'Create organizer profile.'}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              id='organizer-form'
              className='space-y-3'
              onSubmit={form.handleSubmit(async (values) => {
                const payload = {
                  user_id: values.user_id,
                  name: values.name || null,
                  description: values.description || null,
                  phone_number: values.phone_number || null,
                  google_place_id: values.google_place_id || null,
                  phone_verified: values.phone_verified,
                }

                if (currentRow) {
                  await updateMutation.mutateAsync({ id: currentRow.id, payload })
                  return
                }
                await createMutation.mutateAsync(payload)
              })}
            >
              <FormField
                control={form.control}
                name='user_id'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>User ID</FormLabel>
                    <FormControl>
                      <Input placeholder='UUID of user' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder='Organizer name' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='description'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input placeholder='Short description' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='phone_number'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input placeholder='+123456789' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='google_place_id'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Google Place ID</FormLabel>
                    <FormControl>
                      <Input placeholder='Optional place id' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='phone_verified'
                render={({ field }) => (
                  <FormItem className='flex items-center justify-between rounded-md border p-3'>
                    <FormLabel>Phone Verified</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </form>
          </Form>
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button
              type='submit'
              form='organizer-form'
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteRow)}
        onOpenChange={(open) => {
          if (!open) setDeleteRow(null)
        }}
        title='Delete Organizer'
        desc={
          deleteRow
            ? `Delete organizer ${deleteRow.name || deleteRow.id}? This action cannot be undone.`
            : 'Delete this organizer?'
        }
        destructive
        confirmText='Delete'
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (!deleteRow) return
          deleteMutation.mutate(deleteRow.id)
        }}
      />
    </>
  )
}
