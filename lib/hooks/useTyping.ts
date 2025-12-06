"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { getConversationId } from "@/lib/db/messages"

export function useTyping(
  currentUserId: string,
  currentUsername: string,
  recipientId: string
) {
  const [isRecipientTyping, setIsRecipientTyping] = useState(false)
  const supabase = createClient()
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const stopTypingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const conversationId = getConversationId(currentUserId, recipientId)

  useEffect(() => {
    const channel = supabase.channel(`typing:${conversationId}`)

    channel
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.userId !== currentUserId) {
          setIsRecipientTyping(true)

          if (stopTypingTimeoutRef.current) {
            clearTimeout(stopTypingTimeoutRef.current)
          }
          stopTypingTimeoutRef.current = setTimeout(() => {
            setIsRecipientTyping(false)
          }, 3000)
        }
      })
      .on("broadcast", { event: "stop_typing" }, ({ payload }) => {
        if (payload.userId !== currentUserId) {
          setIsRecipientTyping(false)
        }
      })
      .subscribe()

    channelRef.current = channel

    return () => {
      if (stopTypingTimeoutRef.current) {
        clearTimeout(stopTypingTimeoutRef.current)
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
      supabase.removeChannel(channel)
    }
  }, [conversationId, currentUserId, supabase])

  const sendTyping = useCallback(() => {
    if (!channelRef.current) return

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    const payload = { userId: currentUserId, username: currentUsername }

    channelRef.current.send({
      type: "broadcast",
      event: "typing",
      payload,
    })

    typingTimeoutRef.current = setTimeout(() => {
      channelRef.current?.send({
        type: "broadcast",
        event: "stop_typing",
        payload: { userId: currentUserId },
      })
    }, 2000)
  }, [currentUserId, currentUsername])

  const sendStopTyping = useCallback(() => {
    if (!channelRef.current) return

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = null
    }

    channelRef.current.send({
      type: "broadcast",
      event: "stop_typing",
      payload: { userId: currentUserId },
    })
  }, [currentUserId])

  return {
    isRecipientTyping,
    sendTyping,
    sendStopTyping,
  }
}
