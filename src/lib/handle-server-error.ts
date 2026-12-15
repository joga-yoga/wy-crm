import { isAxiosError, isCancel } from 'axios'
import { toast } from 'sonner'

export function handleServerError(error: unknown) {
  if (isCancel(error)) return
  const status = isAxiosError(error) ? error.response?.status : undefined
  if (status === 401) return
  toast.error(
    status === 403
      ? 'You do not have permission for this action.'
      : 'Could not confirm the change. Check the record before trying again.'
  )
}
