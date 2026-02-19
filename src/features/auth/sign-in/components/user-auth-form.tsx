import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, LogIn, Mail } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { getCRMMe, requestCRMOTP, verifyCRMOTP } from '@/services/api'
import { Button } from '@/components/ui/button'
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
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '@/components/ui/input-otp'

const emailSchema = z.object({
  email: z.email({
    error: (issue) =>
      issue.input === '' ? 'Please enter your work email' : 'Invalid email',
  }),
})

const otpSchema = z.object({
  code: z.string().length(6, 'Please enter the 6-digit code'),
})

interface UserAuthFormProps extends React.HTMLAttributes<HTMLFormElement> {
  redirectTo?: string
}

export function UserAuthForm({ redirectTo, ...props }: UserAuthFormProps) {
  const navigate = useNavigate()
  const { auth } = useAuthStore()

  const [requestedEmail, setRequestedEmail] = useState('')
  const [isRequestingOtp, setIsRequestingOtp] = useState(false)
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false)

  const emailForm = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  })

  const otpForm = useForm<z.infer<typeof otpSchema>>({
    resolver: zodResolver(otpSchema),
    defaultValues: { code: '' },
  })

  const requestOtp = async (values: z.infer<typeof emailSchema>) => {
    setIsRequestingOtp(true)
    try {
      await requestCRMOTP(values.email)
      setRequestedEmail(values.email)
      otpForm.reset({ code: '' })
      toast.success('OTP sent to your email')
    } finally {
      setIsRequestingOtp(false)
    }
  }

  const verifyOtp = async (values: z.infer<typeof otpSchema>) => {
    setIsVerifyingOtp(true)
    try {
      const response = await verifyCRMOTP(requestedEmail, values.code)
      auth.setAccessToken(response.access_token)

      const me = await getCRMMe()

      auth.setUser({
        id: me.id,
        accountNo: 'CRM',
        email: me.email,
        role: [me.role],
        exp: Date.now() + 24 * 60 * 60 * 1000,
      })

      navigate({ to: redirectTo || '/', replace: true })
      toast.success('Signed in successfully')
    } finally {
      setIsVerifyingOtp(false)
    }
  }

  return requestedEmail ? (
    <Form {...otpForm}>
      <form
        onSubmit={otpForm.handleSubmit(verifyOtp)}
        className='grid gap-3'
        {...props}
      >
        <p className='text-muted-foreground text-sm'>
          Enter the 6-digit OTP sent to <strong>{requestedEmail}</strong>
        </p>
        <FormField
          control={otpForm.control}
          name='code'
          render={({ field }) => (
            <FormItem>
              <FormLabel className='sr-only'>OTP code</FormLabel>
              <FormControl>
                <InputOTP
                  maxLength={6}
                  value={field.value}
                  onChange={field.onChange}
                  containerClassName='justify-between sm:[&>[data-slot="input-otp-group"]>div]:w-12'
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                  </InputOTPGroup>
                  <InputOTPSeparator />
                  <InputOTPGroup>
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                  </InputOTPGroup>
                  <InputOTPSeparator />
                  <InputOTPGroup>
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className='flex gap-2'>
          <Button
            type='button'
            variant='outline'
            className='flex-1'
            onClick={() => setRequestedEmail('')}
            disabled={isVerifyingOtp}
          >
            Back
          </Button>
          <Button
            className='flex-1'
            disabled={isVerifyingOtp || otpForm.watch('code').length !== 6}
          >
            {isVerifyingOtp ? <Loader2 className='animate-spin' /> : <LogIn />}
            Verify OTP
          </Button>
        </div>

        <Button
          type='button'
          variant='ghost'
          className='mt-1'
          disabled={isRequestingOtp || isVerifyingOtp}
          onClick={emailForm.handleSubmit(requestOtp)}
        >
          {isRequestingOtp ? <Loader2 className='animate-spin' /> : <Mail />}
          Resend code
        </Button>
      </form>
    </Form>
  ) : (
    <Form {...emailForm}>
      <form
        onSubmit={emailForm.handleSubmit(requestOtp)}
        className='grid gap-3'
        {...props}
      >
        <FormField
          control={emailForm.control}
          name='email'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Work Email</FormLabel>
              <FormControl>
                <Input placeholder='name@company.com' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button className='mt-2' disabled={isRequestingOtp}>
          {isRequestingOtp ? <Loader2 className='animate-spin' /> : <Mail />}
          Send OTP
        </Button>
      </form>
    </Form>
  )
}
