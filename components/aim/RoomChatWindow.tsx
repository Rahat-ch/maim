"use client"

import { useState, useRef, useEffect } from "react"
import useSound from "use-sound"
import Window from "./Window"
import { useRoomMessages } from "@/lib/hooks/useRoomMessages"

interface RoomChatWindowProps {
  roomId: string
  roomName: string
  currentUserId: string
  currentUsername: string
  onClose: () => void
  onInvite: () => void
  zIndex?: number
  onFocus?: () => void
}

export default function RoomChatWindow({
  roomId,
  roomName,
  currentUserId,
  currentUsername,
  onClose,
  onInvite,
  zIndex = 40,
  onFocus,
}: RoomChatWindowProps) {
  const [input, setInput] = useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [playSend] = useSound("/sounds/message-send.wav", { volume: 0.5 })
  const prevMessageCountRef = useRef<number | null>(null)

  const { messages, loading, ready, sendMessage } = useRoomMessages(
    roomId,
    currentUserId,
    currentUsername
  )

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (prevMessageCountRef.current === null) {
      prevMessageCountRef.current = messages.length
      return
    }
    prevMessageCountRef.current = messages.length
  }, [messages])

  const handleSend = async () => {
    if (!input.trim()) return
    await sendMessage(input.trim())
    playSend()
    setInput("")
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && ready) {
      e.preventDefault()
      handleSend()
    }
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  return (
    <Window
      title={`${roomName} - Chat Room`}
      onClose={onClose}
      width="max-w-[450px]"
      draggable
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="flex flex-col h-[400px]">
        <div className="flex gap-1 p-1 border-b border-gray-400 bg-gray-100">
          <button
            className="aim-button text-xs px-2"
            onClick={onInvite}
          >
            Invite
          </button>
        </div>

        <div className="aim-inset m-2 flex-1 overflow-y-auto p-2 text-xs">
          {loading ? (
            <div className="text-center text-gray-500">Loading...</div>
          ) : messages.length === 0 ? (
            <div className="text-center text-gray-500">
              No messages yet. Start the conversation!
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="mb-1">
                <span
                  className="font-bold"
                  style={{
                    color: msg.fromUserId === currentUserId ? "#0000ff" : "#ff0000",
                  }}
                >
                  {msg.fromUsername}
                </span>
                <span className="text-gray-500 text-[10px] ml-1">
                  ({formatTime(new Date(msg.timestamp))})
                </span>
                <span>: {msg.content}</span>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-2 border-t border-gray-400">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="aim-input flex-1"
              placeholder="Type a message..."
            />
            <button
              className="aim-button aim-button-primary px-4"
              onClick={handleSend}
              disabled={!ready}
            >
              {ready ? "Send" : "..."}
            </button>
          </div>
        </div>
      </div>
    </Window>
  )
}
