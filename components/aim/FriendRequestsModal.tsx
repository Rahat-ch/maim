"use client"

import Window from "./Window"
import type { FriendRequest } from "@/lib/hooks/useFriends"

interface FriendRequestsModalProps {
  requests: FriendRequest[]
  onClose: () => void
  onAccept: (requestId: string, fromUserId: string) => Promise<void>
  onReject: (requestId: string) => Promise<void>
  zIndex?: number
  onFocus?: () => void
}

export default function FriendRequestsModal({
  requests,
  onClose,
  onAccept,
  onReject,
  zIndex = 50,
  onFocus,
}: FriendRequestsModalProps) {
  return (
    <Window
      title="Friend Requests"
      onClose={onClose}
      width="max-w-[320px]"
      draggable
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-4">
        {requests.length === 0 ? (
          <p className="text-xs text-gray-500 text-center py-4">
            No pending friend requests
          </p>
        ) : (
          <div className="space-y-2">
            {requests.map((request) => (
              <div
                key={request.id}
                className="aim-inset p-2 flex items-center justify-between"
              >
                <div>
                  <p className="font-bold text-xs">
                    {request.from_profile?.username}
                  </p>
                  <p className="text-xs text-gray-500">
                    wants to be your buddy
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    className="aim-button text-xs px-2 py-1"
                    onClick={() => onAccept(request.id, request.from_user)}
                  >
                    ✓
                  </button>
                  <button
                    className="aim-button text-xs px-2 py-1"
                    onClick={() => onReject(request.id)}
                  >
                    ✗
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end mt-4">
          <button className="aim-button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Window>
  )
}
