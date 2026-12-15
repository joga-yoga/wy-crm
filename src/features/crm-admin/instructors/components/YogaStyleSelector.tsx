import { ReadStatus } from '@/components/read-status'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { X, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { getYogaStyles } from '@/services/api'
import type { InstructorYogaStyleIn, YogaStyle } from '@/types/admin-core'

interface YogaStyleSelectorProps {
  value: InstructorYogaStyleIn[]
  onChange: (value: InstructorYogaStyleIn[]) => void
}

export function YogaStyleSelector({ value, onChange }: YogaStyleSelectorProps) {
  const [customName, setCustomName] = useState('')
  const [showCustom, setShowCustom] = useState(false)

  const catalogQuery = useQuery({
    queryKey: ['yoga-styles'],
    queryFn: getYogaStyles,
  })
  const { data: catalog = [] } = catalogQuery

  const selectedIds = value
    .filter((v) => v.yoga_style_id)
    .map((v) => v.yoga_style_id as string)

  const toggleStyle = (style: YogaStyle) => {
    if (selectedIds.includes(style.id)) {
      onChange(value.filter((v) => v.yoga_style_id !== style.id))
    } else {
      onChange([...value, { yoga_style_id: style.id, description: '' }])
    }
  }

  const addCustom = () => {
    if (!customName.trim()) return
    onChange([...value, { yoga_style_id: null, custom_name: customName.trim(), description: '' }])
    setCustomName('')
    setShowCustom(false)
  }

  const removeItem = (index: number) => {
    onChange(value.filter((_, i) => i !== index))
  }

  return (
    <div className='space-y-3'>
      <ReadStatus query={catalogQuery} label='yoga styles' />
      <div inert={catalogQuery.isError} className='flex flex-wrap gap-2'>
        {catalog.map((style) => (
          <Badge
            key={style.id}
            variant={selectedIds.includes(style.id) ? 'default' : 'outline'}
            className='cursor-pointer'
            onClick={() => toggleStyle(style)}
          >
            {style.name}
          </Badge>
        ))}
      </div>

      {value.map((item, i) => (
        <div key={i} className='rounded-md border p-3 space-y-2'>
          <div className='flex items-center justify-between'>
            <span className='text-sm font-medium'>
              {item.yoga_style_id
                ? catalog.find((s) => s.id === item.yoga_style_id)?.name ?? 'Style'
                : item.custom_name}
              {!item.yoga_style_id && (
                <Badge variant='outline' className='ml-2 text-xs'>custom</Badge>
              )}
            </span>
            <button type='button' onClick={() => removeItem(i)}>
              <X size={14} />
            </button>
          </div>
          <Textarea
            placeholder='Description (optional)'
            value={item.description ?? ''}
            onChange={(e) =>
              onChange(value.map((v, idx) => (idx === i ? { ...v, description: e.target.value } : v)))
            }
            rows={2}
            className='text-sm'
          />
        </div>
      ))}

      {showCustom ? (
        <div className='flex gap-2'>
          <Input
            placeholder='Custom style name'
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
          />
          <Button type='button' size='sm' onClick={addCustom}>Add</Button>
          <Button type='button' size='sm' variant='outline' onClick={() => setShowCustom(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={() => setShowCustom(true)}
        >
          <Plus size={14} className='mr-1' /> Add custom style
        </Button>
      )}
    </div>
  )
}
