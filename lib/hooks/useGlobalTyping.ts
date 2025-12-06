"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { getConversationId } from "@/lib/db/messages"

export function useGlobalTyping(currentUserId: string, friendIds: string[]) {
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set())
  const supabase = createClient()
  const timeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map())

  useEffect(() => {
    if (!currentUserId || friendIds.length === 0) return

    const channels = friendIds.map((friendId) => {
      const conversationId = getConversationId(currentUserId, friendId)
      const channel = supabase.channel(`typing:${conversationId}`)

      channel
        .on("broadcast", { event: "typing" }, ({ payload }) => {
          if (payload.userId !== currentUserId) {
            setTypingUsers((prev) => new Set(prev).add(payload.userId))

            // Clear existing timeout
            const existingTimeout = timeoutsRef.current.get(payload.userId)
            if (existingTimeout) clearTimeout(existingTimeout)

            // Auto-clear after 3 seconds
            const timeout = setTimeout(() => {
              setTypingUsers((prev) => {
                const next = new Set(prev)
                next.delete(payload.userId)
                return next
              })
              timeoutsRef.current.delete(payload.userId)
            }, 3000)
            timeoutsRef.current.set(payload.userId, timeout)
          }
        })
        .on("broadcast", { event: "stop_typing" }, ({ payload }) => {
          if (payload.userId !== currentUserId) {
            setTypingUsers((prev) => {
              const next = new Set(prev)
              next.delete(payload.userId)
              return next
            })
            const existingTimeout = timeoutsRef.current.get(payload.userId)
            if (existingTimeout) {
              clearTimeout(existingTimeout)
              timeoutsRef.current.delete(payload.userId)
            }
          }
        })
        .subscribe()

      return channel
    })

    return () => {
      channels.forEach((channel) => supabase.removeChannel(channel))
      timeoutsRef.current.forEach((timeout) => clearTimeout(timeout))
      timeoutsRef.current.clear()
    }
  }, [currentUserId, friendIds, supabase])

  const isUserTyping = useCallback(
    (userId: string) => typingUsers.has(userId),
    [typingUsers]
  )

  return { typingUsers, isUserTyping }
}
