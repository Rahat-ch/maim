"use client"

import { useState } from "react"
import Window from "./Window"

interface StatusEditorProps {
  currentStatus: string
  currentAwayMessage: string
  isAway: boolean
  onSave: (status: string, awayMessage: string, isAway: boolean) => Promise<void>
  onClose: () => void
  zIndex?: number
  onFocus?: () => void
}

export default function StatusEditor({
  currentStatus,
  currentAwayMessage,
  isAway,
  onSave,
  onClose,
  zIndex = 50,
  onFocus,
}: StatusEditorProps) {
  const [status, setStatus] = useState(currentStatus)
  const [awayMessage, setAwayMessage] = useState(currentAwayMessage)
  const [away, setAway] = useState(isAway)
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    await onSave(status, awayMessage, away)
    setSaving(false)
    onClose()
  }

  return (
    <Window
      title="Edit Status"
      onClose={onClose}
      width="max-w-[350px]"
      draggable
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-3 space-y-4">
        <div>
          <label className="block text-xs font-bold mb-1">Status Message</label>
          <input
            type="text"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="aim-input w-full"
            placeholder="What's on your mind?"
            maxLength={100}
          />
          <p className="text-[10px] text-gray-500 mt-1">
            Tip: Song lyrics are encouraged!
          </p>
        </div>

        <div className="border-t border-gray-400 pt-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={away}
              onChange={(e) => setAway(e.target.checked)}
              className="w-4 h-4"
            />
            <span className="text-xs font-bold">I am away from my computer</span>
          </label>
        </div>

        {away && (
          <div>
            <label className="block text-xs font-bold mb-1">Away Message</label>
            <textarea
              value={awayMessage}
              onChange={(e) => setAwayMessage(e.target.value)}
              className="aim-input w-full h-20 resize-none"
              placeholder="Auto-reply message when someone IMs you..."
              maxLength={200}
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button className="aim-button px-4" onClick={onClose}>
            Cancel
          </button>
          <button
            className="aim-button aim-button-primary px-4"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </Window>
  )
}
