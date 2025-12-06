"use client"

import { useState } from "react"
import Window from "./Window"
import type { Friend } from "@/lib/hooks/useFriends"

interface InviteToRoomModalProps {
  roomName: string
  friends: Friend[]
  onClose: () => void
  onInvite: (friendId: string) => Promise<{ error?: string }>
  zIndex?: number
  onFocus?: () => void
}

export default function InviteToRoomModal({
  roomName,
  friends,
  onClose,
  onInvite,
  zIndex = 50,
  onFocus,
}: InviteToRoomModalProps) {
  const [inviting, setInviting] = useState<string | null>(null)
  const [invited, setInvited] = useState<Set<string>>(new Set())
  const [error, setError] = useState("")

  const handleInvite = async (friendId: string) => {
    setInviting(friendId)
    setError("")

    const result = await onInvite(friendId)
    if (result.error) {
      setError(result.error)
    } else {
      setInvited((prev) => new Set(prev).add(friendId))
    }
    setInviting(null)
  }

  return (
    <Window
      title={`Invite to ${roomName}`}
      onClose={onClose}
      width="max-w-[280px]"
      draggable
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-3">
        <p className="text-xs mb-2">Select buddies to invite:</p>

        {error && (
          <div className="text-red-600 text-xs mb-2">{error}</div>
        )}

        <div className="aim-inset max-h-[200px] overflow-y-auto">
          {friends.length === 0 ? (
            <div className="p-2 text-xs text-gray-500 text-center">
              No buddies to invite
            </div>
          ) : (
            friends.map((friend) => (
              <div
                key={friend.id}
                className="flex items-center justify-between p-1 hover:bg-blue-100"
              >
                <span className="text-xs">{friend.username}</span>
                {invited.has(friend.id) ? (
                  <span className="text-xs text-green-600">Invited!</span>
                ) : (
                  <button
                    className="aim-button text-[10px] px-2"
                    onClick={() => handleInvite(friend.id)}
                    disabled={inviting === friend.id}
                  >
                    {inviting === friend.id ? "..." : "Invite"}
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end pt-3">
          <button className="aim-button px-4" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </Window>
  )
}
