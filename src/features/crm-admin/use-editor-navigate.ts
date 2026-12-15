import { useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'

// A save may finish after the editor has been closed. Still invalidate the
// affected data, but don't navigate away from the staff member's next task.
export function useEditorNavigate(): ReturnType<typeof useNavigate> {
  const navigate = useNavigate()
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return (options) => (mounted.current ? navigate(options) : Promise.resolve())
}
