import { useEffect, useEffectEvent } from 'react'
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { listOffers, sendOfferEmail } from '@/services/api'
import type { Published } from '@/types/directory-offer'
import { useAuthStore } from '@/stores/auth-store'
import { hasSuperadminRole } from '@/lib/auth'
import { session } from './memory'

const tab = Math.random()

export function useOutreach(id: string) {
  const visible = useAuthStore((s) => hasSuperadminRole(s.auth.user?.role))
  const client = useQueryClient()
  const key = ['directory-offers', id]
  const mutationKey = ['send-offer-email', id]
  const busy = useIsMutating({ mutationKey }) > 0
  const channelName = 'directory-outreach:' + id

  // Keep the publication editor independent. Failed refreshes leave the
  // action disabled until a successful read, without replacing editor data.
  function disable() {
    client.setQueryData<Published[]>(key, (items) =>
      items?.map((item) => ({ ...item, can_send_email: false }))
    )
  }
  async function refresh() {
    const active = session()
    const items = await listOffers(id, new AbortController().signal).catch(
      () => []
    )
    if (!active()) return
    client.setQueryData<Published[]>(key, (previous) =>
      previous?.map((item) => ({
        ...item,
        can_send_email: items.some(
          (candidate) =>
            candidate.id === item.id &&
            candidate.revision === item.revision &&
            candidate.can_send_email === true
        ),
      }))
    )
  }

  const receive = useEffectEvent((data: { sender: number; phase: string }) => {
    if (data.sender === tab) return
    if (data.phase === 'start') disable()
    if (data.phase === 'finish') void refresh()
  })
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(channelName)
    channel.onmessage = ({ data }) => receive(data)
    return () => channel.close()
  }, [channelName])

  const mutation = useMutation({
    mutationKey,
    retry: false,
    networkMode: 'always',
    onError: () => undefined,
    mutationFn: async (item: Published) => {
      const active = session()
      async function submit() {
        if (!active()) return
        const channel =
          typeof BroadcastChannel === 'undefined'
            ? null
            : new BroadcastChannel(channelName)
        try {
          disable()
          channel?.postMessage({ sender: tab, phase: 'start' })
          await sendOfferEmail(id, item).catch(() => undefined)
          if (active()) await refresh()
        } finally {
          channel?.postMessage({ sender: tab, phase: 'finish' })
          channel?.close()
        }
      }
      if (!navigator.locks) return submit()
      await navigator.locks.request(
        channelName,
        { ifAvailable: true },
        async (lock) => {
          if (lock) await submit()
        }
      )
    },
  })
  function send(item: Published) {
    if (!visible || !item.can_send_email || client.isMutating({ mutationKey }))
      return
    mutation.mutate(item)
  }
  return { visible, busy, send }
}
