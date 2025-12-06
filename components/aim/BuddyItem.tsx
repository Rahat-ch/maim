"use client"

import Image from "next/image"

type BuddyStatus = "online" | "away" | "offline"

interface BuddyItemProps {
  username: string
  status: BuddyStatus
  statusMessage?: string
  avatarUrl?: string
  hasUnread?: boolean
  isTyping?: boolean
  onClick?: () => void
  onDoubleClick?: () => void
}

export default function BuddyItem({
  username,
  status,
  statusMessage,
  avatarUrl,
  hasUnread,
  isTyping,
  onClick,
  onDoubleClick,
}: BuddyItemProps) {
  const statusClass = {
    online: "buddy-online",
    away: "buddy-away",
    offline: "buddy-offline",
  }[status]

  return (
    <div
      className={`buddy-item flex items-center gap-2 ${statusClass} ${hasUnread ? "bg-yellow-100" : ""}`}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      {hasUnread ? (
        <span className="text-xs animate-pulse">✉️</span>
      ) : (
        <span className="text-xs">👤</span>
      )}
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={username}
          width={16}
          height={16}
          className="rounded-sm"
        />
      ) : null}
      <span className={hasUnread ? "font-bold" : ""}>{username}</span>
      {isTyping ? (
        <span className="buddy-status italic animate-pulse">- typing...</span>
      ) : statusMessage ? (
        <span className="buddy-status truncate">- {statusMessage}</span>
      ) : null}
    </div>
  )
}
