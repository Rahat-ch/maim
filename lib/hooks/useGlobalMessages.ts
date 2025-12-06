"use client"

import { useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { saveMessage, getConversationId, type Message } from "@/lib/db/messages"

interface IncomingMessage {
  message: Message
  fromUsername: string
  fromUserId: string
}

export function useGlobalMessages(
  currentUserId: string,
  friendIds: string[],
  onMessageReceived: (msg: IncomingMessage) => void
) {
  const supabase = createClient()

  const handleIncomingMessage = useCallback(
    async (payload: Message) => {
      const message = {
        ...payload,
        timestamp: new Date(payload.timestamp),
      }

      // Only process if from someone else
      if (message.fromUserId !== currentUserId) {
        await saveMessage(message)
        onMessageReceived({
          message,
          fromUsername: message.fromUsername,
          fromUserId: message.fromUserId,
        })
      }
    },
    [currentUserId, onMessageReceived]
  )

  useEffect(() => {
    if (!currentUserId || friendIds.length === 0) return

    // Subscribe to all potential DM channels with friends
    const channels = friendIds.map((friendId) => {
      const conversationId = getConversationId(currentUserId, friendId)
      const channel = supabase.channel(`dm:${conversationId}:global`)

      channel
        .on("broadcast", { event: "message" }, ({ payload }) => {
          handleIncomingMessage(payload as Message)
        })
        .subscribe()

      return channel
    })

    return () => {
      channels.forEach((channel) => {
        supabase.removeChannel(channel)
      })
    }
  }, [currentUserId, friendIds, supabase, handleIncomingMessage])
}
