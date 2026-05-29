import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { CertificateItem } from '@/types/admin-core'

interface CertificatesFieldProps {
  value: CertificateItem[]
  onChange: (value: CertificateItem[]) => void
}

export function CertificatesField({ value, onChange }: CertificatesFieldProps) {
  const add = () => onChange([...value, { name: '', image_id: null }])

  const update = (index: number, patch: Partial<CertificateItem>) => {
    onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  const remove = (index: number) => onChange(value.filter((_, i) => i !== index))

  return (
    <div className='space-y-2'>
      {value.map((cert, i) => (
        <div key={i} className='flex gap-2 items-start rounded-md border p-2'>
          <div className='flex-1 space-y-1'>
            <Input
              placeholder='Certificate name'
              value={cert.name}
              onChange={(e) => update(i, { name: e.target.value })}
            />
            <Input
              placeholder='Image ID (optional)'
              value={cert.image_id ?? ''}
              onChange={(e) => update(i, { image_id: e.target.value || null })}
            />
          </div>
          <Button
            type='button'
            variant='ghost'
            size='sm'
            onClick={() => remove(i)}
            className='text-destructive hover:text-destructive'
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ))}
      <Button type='button' variant='outline' size='sm' onClick={add}>
        <Plus size={14} className='mr-1' /> Add certificate
      </Button>
    </div>
  )
}
