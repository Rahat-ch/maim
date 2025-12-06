"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"

export interface Room {
  id: string
  name: string
  created_by: string
  created_at: string
}

export interface RoomMember {
  room_id: string
  user_id: string
  invited_by: string
  joined_at: string
  user?: {
    username: string
    avatar_url: string | null
  }
}

export function useRooms(userId: string) {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()
  const fetchRoomsRef = useRef<() => Promise<void>>(undefined)

  const fetchRooms = useCallback(async () => {
    const { data, error } = await supabase
      .from("room_members")
      .select(`
        room_id,
        room:rooms (
          id,
          name,
          created_by,
          created_at
        )
      `)
      .eq("user_id", userId)

    if (!error && data) {
      const roomList = data
        .map((rm) => rm.room as unknown as Room)
        .filter(Boolean)
      setRooms(roomList)
    }
    setLoading(false)
  }, [supabase, userId])

  useEffect(() => {
    fetchRoomsRef.current = fetchRooms
  }, [fetchRooms])

  const createRoom = async (name: string) => {
    const { data: room, error: createError } = await supabase
      .from("rooms")
      .insert({ name, created_by: userId })
      .select()
      .single()

    if (createError) {
      return { error: createError.message }
    }

    // Add creator as member
    const { error: memberError } = await supabase
      .from("room_members")
      .insert({
        room_id: room.id,
        user_id: userId,
        invited_by: userId,
      })

    if (memberError) {
      return { error: memberError.message }
    }

    await fetchRooms()
    return { room }
  }

  const inviteToRoom = async (roomId: string, inviteeId: string) => {
    const { error } = await supabase
      .from("room_members")
      .insert({
        room_id: roomId,
        user_id: inviteeId,
        invited_by: userId,
      })

    if (error) {
      if (error.code === "23505") {
        return { error: "User already in room" }
      }
      return { error: error.message }
    }

    // Notify invitee via broadcast
    const notifyChannel = supabase.channel(`room-invite:${inviteeId}`)
    await notifyChannel.subscribe()
    await notifyChannel.send({
      type: "broadcast",
      event: "invited",
      payload: { room_id: roomId },
    })
    supabase.removeChannel(notifyChannel)

    return { success: true }
  }

  const leaveRoom = async (roomId: string) => {
    await supabase
      .from("room_members")
      .delete()
      .eq("room_id", roomId)
      .eq("user_id", userId)

    await fetchRooms()
  }

  const getRoomMembers = async (roomId: string): Promise<RoomMember[]> => {
    const { data } = await supabase
      .from("room_members")
      .select(`
        room_id,
        user_id,
        invited_by,
        joined_at,
        user:users (
          username,
          avatar_url
        )
      `)
      .eq("room_id", roomId)

    return (data as unknown as RoomMember[]) || []
  }

  useEffect(() => {
    if (!userId) return
    fetchRooms()

    // Listen for room invites
    const inviteChannel = supabase
      .channel(`room-invite:${userId}`)
      .on("broadcast", { event: "invited" }, () => {
        fetchRoomsRef.current?.()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(inviteChannel)
    }
  }, [userId, fetchRooms, supabase])

  return {
    rooms,
    loading,
    createRoom,
    inviteToRoom,
    leaveRoom,
    getRoomMembers,
    refetch: fetchRooms,
  }
}
