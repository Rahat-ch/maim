"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import {
  db,
  getConversationId,
  saveMessage,
  getMessages,
  getOrCreateConversation,
  type Message,
} from "@/lib/db/messages"
import type { RealtimeChannel } from "@supabase/supabase-js"

export function useMessages(
  currentUserId: string,
  currentUsername: string,
  recipientId: string,
  recipientUsername: string
) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const supabase = createClient()

  const conversationId = getConversationId(currentUserId, recipientId)

  const loadMessages = useCallback(async () => {
    const msgs = await getMessages(conversationId)
    setMessages(msgs)
    setLoading(false)
  }, [conversationId])

  const sendMessage = useCallback(
    async (content: string) => {
      const message: Message = {
        id: crypto.randomUUID(),
        conversationId,
        fromUserId: currentUserId,
        fromUsername: currentUsername,
        content,
        timestamp: new Date(),
      }

      // Save locally
      await saveMessage(message)
      setMessages((prev) => [...prev, message])

      // Broadcast to recipient
      if (channelRef.current) {
        await channelRef.current.send({
          type: "broadcast",
          event: "message",
          payload: message,
        })
      }

      return message
    },
    [conversationId, currentUserId, currentUsername]
  )

  useEffect(() => {
    if (!currentUserId || !recipientId) return

    // Initialize conversation
    getOrCreateConversation(recipientId, recipientUsername, currentUserId)
    loadMessages()

    // Subscribe to messages
    const channel = supabase.channel(`dm:${conversationId}`)

    channel
      .on("broadcast", { event: "message" }, async ({ payload }) => {
        const message = payload as Message
        message.timestamp = new Date(message.timestamp)

        // Only save if from the other person (we already saved our own)
        if (message.fromUserId !== currentUserId) {
          await saveMessage(message)
          setMessages((prev) => [...prev, message])
        }
      })
      .subscribe()

    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [
    currentUserId,
    recipientId,
    recipientUsername,
    conversationId,
    loadMessages,
    supabase,
  ])

  const clearMessages = useCallback(async () => {
    await db.messages.where("conversationId").equals(conversationId).delete()
    setMessages([])
  }, [conversationId])

  return {
    messages,
    loading,
    sendMessage,
    clearMessages,
    refetch: loadMessages,
  }
}
