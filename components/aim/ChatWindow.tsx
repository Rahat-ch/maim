"use client"

import { useState, useRef, useEffect } from "react"
import useSound from "use-sound"
import Window from "./Window"
import { useMessages } from "@/lib/hooks/useMessages"
import { useTyping } from "@/lib/hooks/useTyping"

interface ChatWindowProps {
  currentUserId: string
  currentUsername: string
  recipientId: string
  recipientUsername: string
  onClose: () => void
  zIndex?: number
  onFocus?: () => void
}

export default function ChatWindow({
  currentUserId,
  currentUsername,
  recipientId,
  recipientUsername,
  onClose,
  zIndex = 40,
  onFocus,
}: ChatWindowProps) {
  const [input, setInput] = useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [playSend] = useSound("/sounds/message-send.wav", { volume: 0.5 })

  const { isRecipientTyping, sendTyping, sendStopTyping } = useTyping(
    currentUserId,
    currentUsername,
    recipientId
  )

  const { messages, loading, sendMessage } = useMessages(
    currentUserId,
    currentUsername,
    recipientId,
    recipientUsername
  )

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleSend = async () => {
    if (!input.trim()) return
    sendStopTyping()
    await sendMessage(input.trim())
    playSend()
    setInput("")
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value)
    if (e.target.value) {
      sendTyping()
    } else {
      sendStopTyping()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  return (
    <Window
      title={`${recipientUsername} - Instant Message`}
      onClose={onClose}
      width="max-w-[400px]"
      draggable
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="flex flex-col h-[350px]">
        <div className="aim-inset m-2 flex-1 overflow-y-auto p-2 text-xs">
          {loading ? (
            <div className="text-center text-gray-500">Loading...</div>
          ) : messages.length === 0 ? (
            <div className="text-center text-gray-500">
              No messages yet. Say hi!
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
          {isRecipientTyping && (
            <div className="text-gray-500 italic text-[10px] animate-pulse">
              {recipientUsername} is typing...
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-2 border-t border-gray-400">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              className="aim-input flex-1"
              placeholder="Type a message..."
            />
            <button
              className="aim-button aim-button-primary px-4"
              onClick={handleSend}
            >
              Send
            </button>
          </div>
          <div className="text-[10px] text-gray-500 mt-1">
            Press Enter to send
          </div>
        </div>
      </div>
    </Window>
  )
}
