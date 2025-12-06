"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { saveRoomMessage, getRoomMessages } from "@/lib/db/messages"

export interface RoomMessage {
  id: string
  roomId: string
  fromUserId: string
  fromUsername: string
  content: string
  timestamp: Date
}

export function useRoomMessages(
  roomId: string,
  currentUserId: string,
  currentUsername: string
) {
  const [messages, setMessages] = useState<RoomMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const supabase = createClient()
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const membersRef = useRef<string[]>([])

  useEffect(() => {
    if (!roomId || !currentUserId) return

    // Load existing messages from IndexedDB
    getRoomMessages(roomId).then((msgs) => {
      setMessages(msgs)
      setLoading(false)
    })

    // Fetch room members BEFORE subscribing to channel
    const initRoom = async () => {
      const { data } = await supabase
        .from("room_members")
        .select("user_id")
        .eq("room_id", roomId)

      if (data) {
        membersRef.current = data.map((m) => m.user_id)
      }
    }
    initRoom()

    const channel = supabase.channel(`room:${roomId}`)

    channel
      .on("broadcast", { event: "message" }, async ({ payload }) => {
        const msg = payload as RoomMessage
        const msgWithDate = { ...msg, timestamp: new Date(msg.timestamp) }
        // Save to IndexedDB
        await saveRoomMessage(msgWithDate)
        setMessages((prev) => [...prev, msgWithDate])
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          channelRef.current = channel
          // Small delay to ensure other subscribers are ready
          await new Promise((resolve) => setTimeout(resolve, 500))
          setReady(true)
        }
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [roomId, currentUserId, supabase])

  const sendMessage = useCallback(async (content: string) => {
    if (!channelRef.current || !content.trim()) return

    const message: RoomMessage = {
      id: crypto.randomUUID(),
      roomId,
      fromUserId: currentUserId,
      fromUsername: currentUsername,
      content: content.trim(),
      timestamp: new Date(),
    }

    // Save to IndexedDB
    await saveRoomMessage(message)
    setMessages((prev) => [...prev, message])

    await channelRef.current.send({
      type: "broadcast",
      event: "message",
      payload: message,
    })

    // Fetch members if not loaded yet
    if (membersRef.current.length === 0) {
      const { data } = await supabase
        .from("room_members")
        .select("user_id")
        .eq("room_id", roomId)
      if (data) {
        membersRef.current = data.map((m) => m.user_id)
      }
    }

    // Store message in Supabase for reliable delivery via Postgres realtime
    await supabase.from("room_messages").insert({
      id: message.id,
      room_id: roomId,
      from_user_id: currentUserId,
      from_username: currentUsername,
      content: message.content,
    })
  }, [roomId, currentUserId, currentUsername, supabase])

  return {
    messages,
    loading,
    ready,
    sendMessage,
  }
}
