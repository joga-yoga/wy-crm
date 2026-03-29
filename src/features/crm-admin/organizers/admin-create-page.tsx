import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { createAdminOrganizerAsAdmin } from '@/services/api'

const schema = z.object({
  email: z.email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone_number: z.string().min(1, 'Phone is required'),
  name: z.string().min(1, 'Name is required'),
  description: z.string(),
})

type Values = z.infer<typeof schema>

export function OrganizerAdminCreatePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      phone_number: '',
      name: '',
      description: '',
    },
  })

  const createMutation = useMutation({
    mutationFn: createAdminOrganizerAsAdmin,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-organizers'] })
      toast.success('Organizer admin account created')
      navigate({ to: '/organizers' })
    },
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

      <Main className='max-w-2xl'>
        <div className='mb-4'>
          <h2 className='text-2xl font-bold tracking-tight'>Add Organizer as Admin</h2>
          <p className='text-muted-foreground'>
            Creates a verified user and organizer profile with phone already verified.
          </p>
        </div>

        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit(async (values) => {
              await createMutation.mutateAsync({
                email: values.email,
                password: values.password,
                phone_number: values.phone_number,
                name: values.name,
                description: values.description || null,
              })
            })}
          >
            <FormField
              control={form.control}
              name='email'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input {...field} type='email' autoComplete='email' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='password'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input {...field} type='password' autoComplete='new-password' />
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
                    <Input {...field} autoComplete='tel' />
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
                    <Input {...field} />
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
                    <Textarea {...field} value={field.value} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className='flex gap-2'>
              <Button type='button' variant='outline' onClick={() => navigate({ to: '/organizers' })}>
                Cancel
              </Button>
              <Button type='submit' disabled={createMutation.isPending}>
                Create
              </Button>
            </div>
          </form>
        </Form>
      </Main>
    </>
  )
}
