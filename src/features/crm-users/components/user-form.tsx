import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { type CRMUser, UserRole } from '@/types/crm-user'

const formSchema = z.object({
  full_name: z.string().trim().min(1, 'Full name is required.'),
  email: z
    .email({
      error: (issue) => (issue.input === '' ? 'Email is required.' : undefined),
    })
    .trim(),
  role: z.nativeEnum(UserRole),
  is_active: z.boolean(),
})

type UserFormValues = z.infer<typeof formSchema>

type UserFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentUser: CRMUser | null
  isSubmitting: boolean
  onSubmit: (values: UserFormValues) => Promise<void>
}

export function UserForm({
  open,
  onOpenChange,
  currentUser,
  isSubmitting,
  onSubmit,
}: UserFormProps) {
  const form = useForm<UserFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      full_name: currentUser?.full_name ?? '',
      email: currentUser?.email ?? '',
      role: currentUser?.role ?? UserRole.SUPPORT,
      is_active: currentUser?.is_active ?? true,
    },
  })

  useEffect(() => {
    if (!open) {
      form.reset({
        full_name: '',
        email: '',
        role: UserRole.SUPPORT,
        is_active: true,
      })
      return
    }

    form.reset({
      full_name: currentUser?.full_name ?? '',
      email: currentUser?.email ?? '',
      role: currentUser?.role ?? UserRole.SUPPORT,
      is_active: currentUser?.is_active ?? true,
    })
  }, [currentUser, form, open])

  const isEdit = Boolean(currentUser)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>{isEdit ? 'Edit CRM User' : 'Create CRM User'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update staff details and save changes.'
              : 'Create a new staff user account.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id='crm-user-form'
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              await onSubmit(values)
              form.reset({
                full_name: '',
                email: '',
                role: UserRole.SUPPORT,
                is_active: true,
              })
            })}
          >
            <FormField
              control={form.control}
              name='full_name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder='Jane Doe'
                      autoComplete='off'
                      disabled={isEdit}
                      {...field}
                    />
                  </FormControl>
                  {isEdit && (
                    <p className='text-muted-foreground text-xs'>
                      Full name is immutable for now (backend supports role/status update only).
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='email'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type='email'
                      placeholder='jane.doe@company.com'
                      autoComplete='off'
                      disabled={isEdit}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='role'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={(value) => field.onChange(value as UserRole)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder='Select role' />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(UserRole).map((role) => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='is_active'
              render={({ field }) => (
                <FormItem className='flex items-center justify-between rounded-md border p-3'>
                  <div className='space-y-0.5'>
                    <FormLabel>Status</FormLabel>
                    <p className='text-muted-foreground text-sm'>
                      Active users can request OTP and access CRM.
                    </p>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label='Toggle active status'
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </form>
        </Form>

        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type='submit' form='crm-user-form' disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
