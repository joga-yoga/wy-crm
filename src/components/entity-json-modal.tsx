'use client'

import { useMemo, useState } from 'react'
import { Braces, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type EntityJsonModalProps = {
  entityName: string
  data: unknown
}

export function EntityJsonModal({ entityName, data }: EntityJsonModalProps) {
  const [open, setOpen] = useState(false)

  const json = useMemo(() => {
    if (data == null) return ''
    return JSON.stringify(data, null, 2)
  }, [data])

  const handleCopy = async () => {
    if (!json) return

    try {
      await navigator.clipboard.writeText(json)
      toast.success('JSON copied')
    } catch (error) {
      console.error('Failed to copy JSON:', error)
      toast.error('Failed to copy JSON')
    }
  }

  return (
    <>
      <Button type='button' variant='outline' onClick={() => setOpen(true)} disabled={!data}>
        <Braces size={16} />
        <span>View JSON</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='max-w-4xl'>
          <DialogHeader>
            <DialogTitle>{entityName} JSON</DialogTitle>
            <DialogDescription>
              Raw backend payload returned for this entity.
            </DialogDescription>
          </DialogHeader>

          <div className='max-h-[65vh] overflow-auto rounded-md border bg-muted/30 p-4'>
            {json ? (
              <pre className='whitespace-pre-wrap break-all font-mono text-xs leading-5'>{json}</pre>
            ) : (
              <p className='text-sm text-muted-foreground'>No data available.</p>
            )}
          </div>

          <DialogFooter>
            <Button type='button' variant='outline' onClick={handleCopy} disabled={!json}>
              <Copy size={16} />
              <span>Copy JSON</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
