"use client"

import { useState } from "react"
import Window from "./Window"

interface CreateRoomModalProps {
  onClose: () => void
  onCreate: (name: string) => Promise<{ error?: string }>
  zIndex?: number
  onFocus?: () => void
}

export default function CreateRoomModal({
  onClose,
  onCreate,
  zIndex = 50,
  onFocus,
}: CreateRoomModalProps) {
  const [name, setName] = useState("")
  const [error, setError] = useState("")
  const [creating, setCreating] = useState(false)

  const handleCreate = async () => {
    if (!name.trim()) {
      setError("Room name is required")
      return
    }

    setCreating(true)
    setError("")

    const result = await onCreate(name.trim())
    if (result.error) {
      setError(result.error)
      setCreating(false)
    } else {
      onClose()
    }
  }

  return (
    <Window
      title="Create Chat Room"
      onClose={onClose}
      width="max-w-[300px]"
      draggable
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-3 space-y-3">
        <div>
          <label className="block text-xs font-bold mb-1">Room Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            className="aim-input w-full"
            placeholder="90s Kids Only"
            maxLength={50}
            autoFocus
          />
        </div>

        {error && (
          <div className="text-red-600 text-xs">{error}</div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button className="aim-button px-4" onClick={onClose}>
            Cancel
          </button>
          <button
            className="aim-button aim-button-primary px-4"
            onClick={handleCreate}
            disabled={creating}
          >
            {creating ? "Creating..." : "Create"}
          </button>
        </div>
      </div>
    </Window>
  )
}
