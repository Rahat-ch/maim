"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import useSound from "use-sound"
import {
  Window,
  MenuBar,
  BuddyGroup,
  BuddyItem,
  AddBuddyModal,
  FriendRequestsModal,
  ChatWindow,
  StatusEditor,
  CreateRoomModal,
  RoomChatWindow,
  InviteToRoomModal,
} from "@/components/aim"
import { useFriends } from "@/lib/hooks/useFriends"
import { usePresence } from "@/lib/hooks/usePresence"
import { useRooms, type Room } from "@/lib/hooks/useRooms"
import { getConversationId, saveMessage, saveRoomMessage, type Message } from "@/lib/db/messages"
import { useGlobalTyping } from "@/lib/hooks/useGlobalTyping"
import type { RoomMessage } from "@/lib/hooks/useRoomMessages"

interface BuddyListClientProps {
  userId: string
  username: string
  status: string
  isAway: boolean
  awayMessage: string
}

interface OpenChat {
  recipientId: string
  recipientUsername: string
}

type WindowType = "buddylist" | "addbuddy" | "requests" | "status" | "createroom" | "invite" | `chat-${string}` | `room-${string}`

export default function BuddyListClient({
  userId,
  username,
  status: initialStatus,
  isAway: initialIsAway,
  awayMessage: initialAwayMessage,
}: BuddyListClientProps) {
  const router = useRouter()
  const supabase = createClient()
  const [showAddBuddy, setShowAddBuddy] = useState(false)
  const [showRequests, setShowRequests] = useState(false)
  const [showStatusEditor, setShowStatusEditor] = useState(false)
  const [showCreateRoom, setShowCreateRoom] = useState(false)
  const [openChats, setOpenChats] = useState<OpenChat[]>([])
  const [openRooms, setOpenRooms] = useState<Room[]>([])
  const [invitingToRoom, setInvitingToRoom] = useState<Room | null>(null)
  const [unreadFrom, setUnreadFrom] = useState<Set<string>>(new Set())
  const [unreadRooms, setUnreadRooms] = useState<Set<string>>(new Set())

  // Z-index management for window focus
  const [focusedWindow, setFocusedWindow] = useState<WindowType>("buddylist")
  const [windowOrder, setWindowOrder] = useState<WindowType[]>(["buddylist"])

  const bringToFront = useCallback((windowId: WindowType) => {
    setFocusedWindow(windowId)
    setWindowOrder((prev) => {
      const filtered = prev.filter((id) => id !== windowId)
      return [...filtered, windowId]
    })
  }, [])

  const getZIndex = useCallback((windowId: WindowType) => {
    const index = windowOrder.indexOf(windowId)
    return 10 + (index === -1 ? 0 : index)
  }, [windowOrder])

  const [currentStatus, setCurrentStatus] = useState(initialStatus)
  const [currentIsAway, setCurrentIsAway] = useState(initialIsAway)
  const [currentAwayMessage, setCurrentAwayMessage] = useState(initialAwayMessage)
  const awayStateRef = useRef({ isAway: initialIsAway, message: initialAwayMessage })
  const autoRepliedToRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    awayStateRef.current = { isAway: currentIsAway, message: currentAwayMessage }
    if (!currentIsAway) {
      autoRepliedToRef.current.clear()
    }
  }, [currentIsAway, currentAwayMessage])

  const idleTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const wasAutoAwayRef = useRef(false)

  const [soundsMuted, setSoundsMuted] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("maim-sounds-muted") === "true"
    }
    return false
  })

  useEffect(() => {
    localStorage.setItem("maim-sounds-muted", String(soundsMuted))
  }, [soundsMuted])

  const [playReceive] = useSound("/sounds/message-receive.wav", { volume: 0.5, soundEnabled: !soundsMuted })
  const [playSend] = useSound("/sounds/message-send.wav", { volume: 0.5, soundEnabled: !soundsMuted })
  const [playDoorOpen] = useSound("/sounds/door-open.wav", { volume: 0.5, soundEnabled: !soundsMuted })
  const [playDoorClose] = useSound("/sounds/door-close.wav", { volume: 0.5, soundEnabled: !soundsMuted })
  const playDoorOpenRef = useRef(playDoorOpen)
  const playDoorCloseRef = useRef(playDoorClose)

  useEffect(() => {
    playDoorOpenRef.current = playDoorOpen
  }, [playDoorOpen])

  useEffect(() => {
    playDoorCloseRef.current = playDoorClose
  }, [playDoorClose])
  const originalTitle = useRef("MAIM")
  const flashIntervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const stopFlashing = () => {
      if (flashIntervalRef.current) {
        clearInterval(flashIntervalRef.current)
        flashIntervalRef.current = null
        document.title = originalTitle.current
      }
    }
    window.addEventListener("focus", stopFlashing)
    return () => window.removeEventListener("focus", stopFlashing)
  }, [])

  const flashTab = useCallback((fromUsername: string) => {
    if (document.hasFocus()) return
    if (flashIntervalRef.current) clearInterval(flashIntervalRef.current)

    let isOriginal = false
    flashIntervalRef.current = setInterval(() => {
      document.title = isOriginal ? originalTitle.current : `💬 ${fromUsername} messaged you!`
      isOriginal = !isOriginal
    }, 1000)
  }, [])

  const handleNewFriendRequest = useCallback(() => {
    playDoorOpenRef.current()
  }, [])

  const {
    friends,
    incomingRequests,
    loading,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
  } = useFriends(userId, handleNewFriendRequest)

  const friendsRef = useRef(friends)
  useEffect(() => {
    friendsRef.current = friends
  }, [friends])

  const presenceCallbacks = useMemo(() => ({
    onUserJoin: (joinedUserId: string) => {
      if (friendsRef.current.some((f) => f.id === joinedUserId)) {
        playDoorOpenRef.current()
      }
    },
    onUserLeave: (leftUserId: string) => {
      if (friendsRef.current.some((f) => f.id === leftUserId)) {
        playDoorCloseRef.current()
      }
    },
  }), [])

  const { isUserOnline, getUserPresence, updatePresence } = usePresence(userId, username, currentStatus, currentIsAway, currentAwayMessage, presenceCallbacks)
  const { isUserTyping } = useGlobalTyping(userId, friends.map((f) => f.id))
  const { rooms, createRoom, inviteToRoom } = useRooms(userId)

  const openRoom = (room: Room) => {
    setUnreadRooms((prev) => {
      const next = new Set(prev)
      next.delete(room.id)
      return next
    })
    setOpenRooms((prev) => {
      if (prev.find((r) => r.id === room.id)) return prev
      return [...prev, room]
    })
    const windowId = `room-${room.id}` as WindowType
    bringToFront(windowId)
  }

  const closeRoom = (roomId: string) => {
    setOpenRooms((prev) => prev.filter((r) => r.id !== roomId))
    setWindowOrder((prev) => prev.filter((id) => id !== `room-${roomId}`))
  }

  useEffect(() => {
    const IDLE_TIMEOUT = 5 * 60 * 1000

    const resetIdleTimer = () => {
      if (idleTimeoutRef.current) {
        clearTimeout(idleTimeoutRef.current)
      }

      if (wasAutoAwayRef.current && currentIsAway) {
        wasAutoAwayRef.current = false
        setCurrentIsAway(false)
        updatePresence(currentStatus, false, "")
        supabase.from("users").update({ is_away: false }).eq("id", userId)
      }

      idleTimeoutRef.current = setTimeout(() => {
        if (!currentIsAway) {
          wasAutoAwayRef.current = true
          setCurrentIsAway(true)
          const awayMsg = currentAwayMessage || "I'm away from my computer"
          if (!currentAwayMessage) {
            setCurrentAwayMessage(awayMsg)
          }
          updatePresence(currentStatus, true, awayMsg)
          supabase.from("users").update({
            is_away: true,
            away_message: awayMsg,
          }).eq("id", userId)
        }
      }, IDLE_TIMEOUT)
    }

    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart"]
    events.forEach((event) => window.addEventListener(event, resetIdleTimer))
    resetIdleTimer()

    return () => {
      events.forEach((event) => window.removeEventListener(event, resetIdleTimer))
      if (idleTimeoutRef.current) {
        clearTimeout(idleTimeoutRef.current)
      }
    }
  }, [userId, currentIsAway, currentAwayMessage, currentStatus, updatePresence, supabase])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push("/")
  }

  const handleSaveStatus = async (newStatus: string, newAwayMessage: string, newIsAway: boolean) => {
    await supabase
      .from("users")
      .update({
        status: newStatus,
        away_message: newAwayMessage,
        is_away: newIsAway,
      })
      .eq("id", userId)

    setCurrentStatus(newStatus)
    setCurrentAwayMessage(newAwayMessage)
    setCurrentIsAway(newIsAway)
    updatePresence(newStatus, newIsAway, newAwayMessage)
  }

  const openChat = useCallback((friendId: string, friendUsername: string) => {
    setUnreadFrom((prev) => {
      const next = new Set(prev)
      next.delete(friendId)
      return next
    })
    setOpenChats((prev) => {
      if (prev.find((c) => c.recipientId === friendId)) {
        return prev
      }
      return [...prev, { recipientId: friendId, recipientUsername: friendUsername }]
    })
    const windowId = `chat-${friendId}` as WindowType
    bringToFront(windowId)
  }, [bringToFront])

  const closeChat = (recipientId: string) => {
    setOpenChats((prev) => prev.filter((c) => c.recipientId !== recipientId))
    setWindowOrder((prev) => prev.filter((id) => id !== `chat-${recipientId}`))
  }

  useEffect(() => {
    if (!userId || friends.length === 0) return

    const channels = friends.map((friend) => {
      const conversationId = getConversationId(userId, friend.id)
      const channel = supabase.channel(`dm:${conversationId}`)

      channel
        .on("broadcast", { event: "message" }, async ({ payload }) => {
          const message = payload as Message

          if (message.fromUserId !== userId) {
            await saveMessage({
              ...message,
              timestamp: new Date(message.timestamp),
            })

            playReceive()

            const chatOpen = openChats.some((c) => c.recipientId === message.fromUserId)
            if (!chatOpen) {
              setUnreadFrom((prev) => new Set(prev).add(message.fromUserId))
              flashTab(message.fromUsername)
            }

            const { isAway, message: awayMsg } = awayStateRef.current
            if (isAway && awayMsg && !autoRepliedToRef.current.has(message.fromUserId)) {
              autoRepliedToRef.current.add(message.fromUserId)
              const autoReply: Message = {
                id: crypto.randomUUID(),
                conversationId: message.conversationId,
                fromUserId: userId,
                fromUsername: username,
                content: `[Auto-Reply] ${awayMsg}`,
                timestamp: new Date(),
                isAutoReply: true,
              }
              await saveMessage(autoReply)
              channel.send({
                type: "broadcast",
                event: "message",
                payload: autoReply,
              })
            }
          }
        })
        .subscribe()

      return channel
    })

    return () => {
      channels.forEach((channel) => {
        supabase.removeChannel(channel)
      })
    }
  }, [userId, friends, supabase, openChats, playReceive, flashTab])

  const openRoomsRef = useRef(openRooms)
  const roomsRef = useRef(rooms)

  useEffect(() => {
    openRoomsRef.current = openRooms
  }, [openRooms])

  useEffect(() => {
    roomsRef.current = rooms
  }, [rooms])

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel("room-messages-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "room_messages",
        },
        async (payload) => {
          const row = payload.new as {
            id: string
            room_id: string
            from_user_id: string
            from_username: string
            content: string
            created_at: string
          }

          if (row.from_user_id === userId) return

          const message: RoomMessage = {
            id: row.id,
            roomId: row.room_id,
            fromUserId: row.from_user_id,
            fromUsername: row.from_username,
            content: row.content,
            timestamp: new Date(row.created_at),
          }

          await saveRoomMessage(message)
          playReceive()

          const roomOpen = openRoomsRef.current.some((r) => r.id === row.room_id)
          if (!roomOpen) {
            setUnreadRooms((prev) => new Set(prev).add(row.room_id))
            const room = roomsRef.current.find((r) => r.id === row.room_id)
            flashTab(room?.name || "Chat Room")
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, supabase, playReceive, flashTab])

  const menuItems = [
    {
      label: "Status",
      shortcut: "S",
      onClick: () => {
        setShowStatusEditor(true)
        bringToFront("status")
      },
    },
    {
      label: "Add",
      shortcut: "A",
      onClick: () => {
        setShowAddBuddy(true)
        bringToFront("addbuddy")
      },
    },
  ]

  const onlineFriends = friends.filter((f) => isUserOnline(f.id))
  const offlineFriends = friends.filter((f) => !isUserOnline(f.id))

  const getBuddyStatus = (friendId: string, friendIsAway: boolean): "online" | "away" | "offline" => {
    if (!isUserOnline(friendId)) return "offline"
    const presence = getUserPresence(friendId)
    if (presence?.is_away || friendIsAway) return "away"
    return "online"
  }

  return (
    <div className="min-h-screen p-4">
      <Window
        title={`${username}'s Buddy List`}
        icon="/images/assets/logo.png"
        onClose={handleSignOut}
        draggable
        zIndex={getZIndex("buddylist")}
        onFocus={() => bringToFront("buddylist")}
      >
        <MenuBar items={menuItems} />

        {incomingRequests.length > 0 && (
          <div
            className="bg-yellow-100 border-b border-yellow-400 p-1 text-xs text-center cursor-pointer hover:bg-yellow-200"
            onClick={() => {
              setShowRequests(true)
              bringToFront("requests")
            }}
          >
            🔔 {incomingRequests.length} friend request{incomingRequests.length > 1 ? "s" : ""}
          </div>
        )}

        <div className="flex border-b border-gray-400 mx-2">
          <button className="aim-tab aim-tab-active">Online</button>
        </div>

        <div className="aim-inset m-2 h-[250px] overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-gray-500 text-xs">
              Loading...
            </div>
          ) : friends.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
              <p>No buddies yet!</p>
              <p className="text-xs mt-2">
                Click Add and type your buddy's username.
              </p>
            </div>
          ) : (
            <>
              <BuddyGroup
                name="Buddies"
                count={{ online: onlineFriends.length, total: friends.length }}
              >
                {onlineFriends.map((friend) => {
                  const presence = getUserPresence(friend.id)
                  const isAway = presence?.is_away || friend.is_away
                  const displayMessage = isAway
                    ? (presence?.away_message || friend.away_message || "Away")
                    : (presence?.status || friend.status)
                  return (
                    <BuddyItem
                      key={friend.id}
                      username={friend.username}
                      status={getBuddyStatus(friend.id, friend.is_away)}
                      statusMessage={displayMessage}
                      avatarUrl={friend.avatar_url || undefined}
                      hasUnread={unreadFrom.has(friend.id)}
                      isTyping={isUserTyping(friend.id)}
                      onDoubleClick={() => openChat(friend.id, friend.username)}
                    />
                  )
                })}
                {offlineFriends.map((friend) => (
                  <BuddyItem
                    key={friend.id}
                    username={friend.username}
                    status="offline"
                    avatarUrl={friend.avatar_url || undefined}
                    hasUnread={unreadFrom.has(friend.id)}
                    onDoubleClick={() => openChat(friend.id, friend.username)}
                  />
                ))}
              </BuddyGroup>

              {rooms.length > 0 && (
                <BuddyGroup name="Chat Rooms" count={{ online: rooms.length, total: rooms.length }}>
                  {rooms.map((room) => {
                    const hasUnread = unreadRooms.has(room.id)
                    return (
                      <div
                        key={room.id}
                        className={`buddy-item flex items-center gap-2 cursor-pointer hover:bg-blue-100 ${hasUnread ? "bg-yellow-100" : ""}`}
                        onDoubleClick={() => openRoom(room)}
                      >
                        {hasUnread ? (
                          <span className="text-xs">✉️</span>
                        ) : (
                          <span className="text-xs">💬</span>
                        )}
                        <span className={`font-bold ${hasUnread ? "text-blue-600" : ""}`}>{room.name}</span>
                      </div>
                    )
                  })}
                </BuddyGroup>
              )}
            </>
          )}
        </div>

        <div className="flex justify-center gap-2 p-2 border-t border-gray-400">
          <button
            className="aim-button text-xs px-3"
            onClick={() => {
              setShowCreateRoom(true)
              bringToFront("createroom")
            }}
          >
            Chat
          </button>
          <button
            className={`aim-button text-xs px-3 ${soundsMuted ? "bg-red-200" : ""}`}
            onClick={() => setSoundsMuted(!soundsMuted)}
            title={soundsMuted ? "Unmute sounds" : "Mute sounds"}
          >
            {soundsMuted ? "🔇" : "🔊"}
          </button>
        </div>
      </Window>

      {showAddBuddy && (
        <AddBuddyModal
          onClose={() => setShowAddBuddy(false)}
          onAddBuddy={sendFriendRequest}
          zIndex={getZIndex("addbuddy")}
          onFocus={() => bringToFront("addbuddy")}
        />
      )}

      {showRequests && (
        <FriendRequestsModal
          requests={incomingRequests}
          onClose={() => setShowRequests(false)}
          onAccept={acceptFriendRequest}
          onReject={rejectFriendRequest}
          zIndex={getZIndex("requests")}
          onFocus={() => bringToFront("requests")}
        />
      )}

      {showStatusEditor && (
        <StatusEditor
          currentStatus={currentStatus}
          currentAwayMessage={currentAwayMessage}
          isAway={currentIsAway}
          onSave={handleSaveStatus}
          onClose={() => setShowStatusEditor(false)}
          zIndex={getZIndex("status")}
          onFocus={() => bringToFront("status")}
        />
      )}

      {openChats.map((chat) => {
        const windowId = `chat-${chat.recipientId}` as WindowType
        return (
          <ChatWindow
            key={chat.recipientId}
            currentUserId={userId}
            currentUsername={username}
            recipientId={chat.recipientId}
            recipientUsername={chat.recipientUsername}
            onClose={() => closeChat(chat.recipientId)}
            zIndex={getZIndex(windowId)}
            onFocus={() => bringToFront(windowId)}
          />
        )
      })}

      {showCreateRoom && (
        <CreateRoomModal
          onClose={() => setShowCreateRoom(false)}
          onCreate={createRoom}
          zIndex={getZIndex("createroom")}
          onFocus={() => bringToFront("createroom")}
        />
      )}

      {openRooms.map((room) => {
        const windowId = `room-${room.id}` as WindowType
        return (
          <RoomChatWindow
            key={room.id}
            roomId={room.id}
            roomName={room.name}
            currentUserId={userId}
            currentUsername={username}
            onClose={() => closeRoom(room.id)}
            onInvite={() => {
              setInvitingToRoom(room)
              bringToFront("invite")
            }}
            zIndex={getZIndex(windowId)}
            onFocus={() => bringToFront(windowId)}
          />
        )
      })}

      {invitingToRoom && (
        <InviteToRoomModal
          roomName={invitingToRoom.name}
          friends={friends}
          onClose={() => setInvitingToRoom(null)}
          onInvite={(friendId) => inviteToRoom(invitingToRoom.id, friendId)}
          zIndex={getZIndex("invite")}
          onFocus={() => bringToFront("invite")}
        />
      )}
    </div>
  )
}
