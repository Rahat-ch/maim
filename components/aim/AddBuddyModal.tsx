"use client"

import { useState } from "react"
import Window from "./Window"

interface AddBuddyModalProps {
  onClose: () => void
  onAddBuddy: (username: string) => Promise<{ error?: string; success?: boolean }>
  zIndex?: number
  onFocus?: () => void
}

export default function AddBuddyModal({
  onClose,
  onAddBuddy,
  zIndex = 50,
  onFocus,
}: AddBuddyModalProps) {
  const [username, setUsername] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess(false)
    setLoading(true)

    const result = await onAddBuddy(username)

    if (result.error) {
      setError(result.error)
    } else {
      setSuccess(true)
      setUsername("")
    }

    setLoading(false)
  }

  return (
    <Window
      title="Add a Buddy"
      onClose={onClose}
      width="max-w-[300px]"
      draggable
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <form onSubmit={handleSubmit} className="p-4">
        <p className="text-xs mb-3">
          Enter the Screen Name of the buddy you want to add:
        </p>

        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="aim-input w-full mb-3"
          placeholder="Screen Name"
          autoFocus
        />

        {error && (
          <div className="mb-3 p-2 bg-red-100 border border-red-400 text-red-700 text-xs">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-3 p-2 bg-green-100 border border-green-400 text-green-700 text-xs">
            Friend request sent!
          </div>
        )}

        <div className="flex gap-2 justify-end">
          <button
            type="button"
            className="aim-button"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="aim-button aim-button-primary"
            disabled={loading || !username.trim()}
          >
            {loading ? "..." : "Add"}
          </button>
        </div>
      </form>
    </Window>
  )
}
