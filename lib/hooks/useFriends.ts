"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"

export interface Friend {
  id: string
  username: string
  avatar_url: string | null
  status: string
  is_away: boolean
  away_message: string
}

export interface FriendRequest {
  id: string
  from_user: string
  to_user: string
  status: "pending" | "accepted" | "rejected"
  created_at: string
  from_profile?: {
    username: string
    avatar_url: string | null
  }
  to_profile?: {
    username: string
    avatar_url: string | null
  }
}

export function useFriends(userId: string, onNewRequest?: () => void) {
  const [friends, setFriends] = useState<Friend[]>([])
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([])
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequest[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()
  const onNewRequestRef = useRef(onNewRequest)

  useEffect(() => {
    onNewRequestRef.current = onNewRequest
  }, [onNewRequest])

  const fetchFriends = useCallback(async () => {
    const { data, error } = await supabase
      .from("friends")
      .select(`
        friend_id,
        friend:users!friends_friend_id_fkey (
          id,
          username,
          avatar_url,
          status,
          is_away,
          away_message
        )
      `)
      .eq("user_id", userId)

    if (!error && data) {
      const friendsList = data
        .map((f) => f.friend as unknown as Friend)
        .filter(Boolean)
      setFriends(friendsList)
    }
  }, [supabase, userId])

  const fetchRequests = useCallback(async () => {
    // Incoming requests
    const { data: incoming } = await supabase
      .from("friend_requests")
      .select(`
        *,
        from_profile:users!friend_requests_from_user_fkey (
          username,
          avatar_url
        )
      `)
      .eq("to_user", userId)
      .eq("status", "pending")

    if (incoming) {
      setIncomingRequests(incoming as FriendRequest[])
    }

    // Outgoing requests
    const { data: outgoing } = await supabase
      .from("friend_requests")
      .select(`
        *,
        to_profile:users!friend_requests_to_user_fkey (
          username,
          avatar_url
        )
      `)
      .eq("from_user", userId)
      .eq("status", "pending")

    if (outgoing) {
      setOutgoingRequests(outgoing as FriendRequest[])
    }
  }, [supabase, userId])

  const sendFriendRequest = async (toUsername: string) => {
    // Look up user by username
    const { data: targetUser, error: lookupError } = await supabase
      .from("users")
      .select("id")
      .ilike("username", toUsername)
      .single()

    if (lookupError || !targetUser) {
      return { error: "User not found" }
    }

    if (targetUser.id === userId) {
      return { error: "You cannot add yourself" }
    }

    // Check if already friends
    const { data: existing } = await supabase
      .from("friends")
      .select("friend_id")
      .eq("user_id", userId)
      .eq("friend_id", targetUser.id)
      .single()

    if (existing) {
      return { error: "Already friends" }
    }

    // Check if request already exists
    const { data: existingRequest } = await supabase
      .from("friend_requests")
      .select("id")
      .eq("from_user", userId)
      .eq("to_user", targetUser.id)
      .single()

    if (existingRequest) {
      return { error: "Request already sent" }
    }

    // Send request
    const { error } = await supabase.from("friend_requests").insert({
      from_user: userId,
      to_user: targetUser.id,
    })

    if (error) {
      return { error: error.message }
    }

    // Broadcast notification to recipient
    const notifyChannel = supabase.channel(`friend-request:${targetUser.id}`)
    await notifyChannel.subscribe()
    await notifyChannel.send({
      type: "broadcast",
      event: "new_request",
      payload: { from_user: userId },
    })
    supabase.removeChannel(notifyChannel)

    await fetchRequests()
    return { success: true }
  }

  const acceptFriendRequest = async (requestId: string, fromUserId: string) => {
    // Update request status
    const { error: updateError } = await supabase
      .from("friend_requests")
      .update({ status: "accepted" })
      .eq("id", requestId)

    if (updateError) {
      console.error("Error updating request:", updateError)
    }

    // Create friendship for current user (RLS allows this)
    const { error: insertError1 } = await supabase.from("friends").insert({
      user_id: userId,
      friend_id: fromUserId,
    })

    if (insertError1) {
      console.error("Error inserting friend (self):", insertError1)
    }

    // Create reverse friendship - this needs a DB function or different RLS
    // For now, we'll use a workaround by calling an RPC function
    const { error: insertError2 } = await supabase.rpc("add_friend_pair", {
      user1: userId,
      user2: fromUserId,
    })

    if (insertError2) {
      // Fallback: try direct insert (may fail due to RLS)
      console.error("RPC failed, trying direct insert:", insertError2)
      await supabase.from("friends").insert({
        user_id: fromUserId,
        friend_id: userId,
      })
    }

    // Notify the original sender that their request was accepted
    const notifyChannel = supabase.channel(`friend-accepted:${fromUserId}`)
    await notifyChannel.subscribe()
    await notifyChannel.send({
      type: "broadcast",
      event: "accepted",
      payload: { by_user: userId },
    })
    supabase.removeChannel(notifyChannel)

    await fetchFriends()
    await fetchRequests()
  }

  const rejectFriendRequest = async (requestId: string) => {
    await supabase
      .from("friend_requests")
      .update({ status: "rejected" })
      .eq("id", requestId)

    await fetchRequests()
  }

  const removeFriend = async (friendId: string) => {
    await supabase
      .from("friends")
      .delete()
      .or(`and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`)

    await fetchFriends()
  }

  useEffect(() => {
    if (!userId) return

    const init = async () => {
      setLoading(true)
      await Promise.all([fetchFriends(), fetchRequests()])
      setLoading(false)
    }

    init()

    // Subscribe to friend request broadcasts
    const notifyChannel = supabase
      .channel(`friend-request:${userId}`)
      .on("broadcast", { event: "new_request" }, () => {
        fetchRequests()
        onNewRequestRef.current?.()
      })
      .subscribe()

    // Subscribe to friend acceptance broadcasts
    const acceptedChannel = supabase
      .channel(`friend-accepted:${userId}`)
      .on("broadcast", { event: "accepted" }, () => {
        fetchFriends()
        fetchRequests()
      })
      .subscribe()

    // Subscribe to friends changes (for when friendship is accepted)
    const friendsChannel = supabase
      .channel("friends_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friends",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          fetchFriends()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(notifyChannel)
      supabase.removeChannel(acceptedChannel)
      supabase.removeChannel(friendsChannel)
    }
  }, [userId, fetchFriends, fetchRequests, supabase])

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    loading,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    refetch: () => Promise.all([fetchFriends(), fetchRequests()]),
  }
}
