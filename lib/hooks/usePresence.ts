"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import type { RealtimeChannel } from "@supabase/supabase-js"

export interface PresenceState {
  user_id: string
  username: string
  status: string
  is_away: boolean
  away_message: string
  online_at: string
}

interface PresenceCallbacks {
  onUserJoin?: (userId: string, presence: PresenceState) => void
  onUserLeave?: (userId: string) => void
}

export function usePresence(
  userId: string,
  username: string,
  status: string,
  isAway: boolean,
  awayMessage: string = "",
  callbacks?: PresenceCallbacks
) {
  const [onlineUsers, setOnlineUsers] = useState<Map<string, PresenceState>>(new Map())
  const [channel, setChannel] = useState<RealtimeChannel | null>(null)
  const supabase = createClient()
  const callbacksRef = useRef(callbacks)
  const initialSyncDoneRef = useRef(false)

  useEffect(() => {
    callbacksRef.current = callbacks
  }, [callbacks])

  const updatePresence = useCallback(async (newStatus?: string, newIsAway?: boolean, newAwayMessage?: string) => {
    if (!channel) return

    await channel.track({
      user_id: userId,
      username,
      status: newStatus ?? status,
      is_away: newIsAway ?? isAway,
      away_message: newAwayMessage ?? awayMessage,
      online_at: new Date().toISOString(),
    })
  }, [channel, userId, username, status, isAway, awayMessage])

  useEffect(() => {
    if (!userId) return

    const presenceChannel = supabase.channel("presence:global", {
      config: {
        presence: {
          key: userId,
        },
      },
    })

    presenceChannel
      .on("presence", { event: "sync" }, () => {
        const state = presenceChannel.presenceState()
        const users = new Map<string, PresenceState>()

        Object.entries(state).forEach(([key, presences]) => {
          if (presences && presences.length > 0) {
            const presence = presences[0] as unknown as PresenceState
            users.set(key, presence)
          }
        })

        setOnlineUsers(users)
        initialSyncDoneRef.current = true
      })
      .on("presence", { event: "join" }, ({ key, newPresences }) => {
        if (newPresences && newPresences.length > 0) {
          const presence = newPresences[0] as unknown as PresenceState
          setOnlineUsers((prev) => {
            const next = new Map(prev)
            next.set(key, presence)
            return next
          })
          // Only trigger callback after initial sync and for other users
          if (initialSyncDoneRef.current && key !== userId) {
            callbacksRef.current?.onUserJoin?.(key, presence)
          }
        }
      })
      .on("presence", { event: "leave" }, ({ key }) => {
        setOnlineUsers((prev) => {
          const next = new Map(prev)
          next.delete(key)
          return next
        })
        // Only trigger callback for other users
        if (key !== userId) {
          callbacksRef.current?.onUserLeave?.(key)
        }
      })
      .subscribe(async (subscribeStatus) => {
        if (subscribeStatus === "SUBSCRIBED") {
          await presenceChannel.track({
            user_id: userId,
            username,
            status: status || "Online",
            is_away: isAway,
            away_message: awayMessage,
            online_at: new Date().toISOString(),
          })
        }
      })

    setChannel(presenceChannel)

    return () => {
      supabase.removeChannel(presenceChannel)
    }
  }, [userId, username, status, isAway, awayMessage, supabase])

  const isUserOnline = useCallback(
    (checkUserId: string) => onlineUsers.has(checkUserId),
    [onlineUsers]
  )

  const getUserPresence = useCallback(
    (checkUserId: string) => onlineUsers.get(checkUserId),
    [onlineUsers]
  )

  return {
    onlineUsers,
    isUserOnline,
    getUserPresence,
    updatePresence,
  }
}
