"use client"

import { ReactNode, useState } from "react"

interface BuddyGroupProps {
  name: string
  count: { online: number; total: number }
  children: ReactNode
  defaultExpanded?: boolean
}

export default function BuddyGroup({
  name,
  count,
  children,
  defaultExpanded = true,
}: BuddyGroupProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)

  return (
    <div>
      <div
        className="buddy-group-header flex items-center gap-1"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="text-xs">{expanded ? "▼" : "▶"}</span>
        <span>
          {name} ({count.online}/{count.total})
        </span>
      </div>
      {expanded && <div>{children}</div>}
    </div>
  )
}
