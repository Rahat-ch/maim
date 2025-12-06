"use client"

import { ReactNode, useState, useRef, useEffect, useCallback } from "react"

interface WindowProps {
  title: string
  icon?: string
  children: ReactNode
  onClose?: () => void
  className?: string
  width?: string
  draggable?: boolean
  initialPosition?: { x: number; y: number }
  zIndex?: number
  onFocus?: () => void
}

export default function Window({
  title,
  icon,
  children,
  onClose,
  className = "",
  width = "max-w-[280px]",
  draggable = false,
  initialPosition,
  zIndex = 10,
  onFocus,
}: WindowProps) {
  const [position, setPosition] = useState(initialPosition || { x: 0, y: 0 })
  const [initialized, setInitialized] = useState(!!initialPosition)
  const windowRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef({
    isDragging: false,
    startX: 0,
    startY: 0,
    startPosX: 0,
    startPosY: 0,
  })

  useEffect(() => {
    if (!draggable || initialized || !windowRef.current) return
    const rect = windowRef.current.getBoundingClientRect()
    const centerX = (window.innerWidth - rect.width) / 2
    const centerY = (window.innerHeight - rect.height) / 2
    setPosition({ x: centerX, y: Math.max(20, centerY) })
    setInitialized(true)
  }, [draggable, initialized])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!draggable) return
    if ((e.target as HTMLElement).closest(".aim-window-controls")) return

    onFocus?.()
    dragRef.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      startPosX: position.x,
      startPosY: position.y,
    }
  }, [draggable, position, onFocus])

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (!draggable) return
    if ((e.target as HTMLElement).closest(".aim-window-controls")) return

    onFocus?.()
    const touch = e.touches[0]
    dragRef.current = {
      isDragging: true,
      startX: touch.clientX,
      startY: touch.clientY,
      startPosX: position.x,
      startPosY: position.y,
    }
  }, [draggable, position, onFocus])

  useEffect(() => {
    if (!draggable) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current.isDragging) return
      const dx = e.clientX - dragRef.current.startX
      const dy = e.clientY - dragRef.current.startY
      setPosition({
        x: dragRef.current.startPosX + dx,
        y: dragRef.current.startPosY + dy,
      })
    }

    const handleMouseUp = () => {
      dragRef.current.isDragging = false
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (!dragRef.current.isDragging) return
      const touch = e.touches[0]
      const dx = touch.clientX - dragRef.current.startX
      const dy = touch.clientY - dragRef.current.startY
      setPosition({
        x: dragRef.current.startPosX + dx,
        y: dragRef.current.startPosY + dy,
      })
    }

    const handleTouchEnd = () => {
      dragRef.current.isDragging = false
    }

    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
    document.addEventListener("touchmove", handleTouchMove)
    document.addEventListener("touchend", handleTouchEnd)

    return () => {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
      document.removeEventListener("touchmove", handleTouchMove)
      document.removeEventListener("touchend", handleTouchEnd)
    }
  }, [draggable])

  const windowStyle = draggable
    ? {
        position: "fixed" as const,
        left: position.x,
        top: position.y,
        zIndex,
      }
    : {}

  return (
    <div
      ref={windowRef}
      className={`aim-window w-full ${width} ${className}`}
      style={windowStyle}
      onMouseDown={onFocus}
    >
      <div
        className="aim-window-title"
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        style={{ cursor: draggable ? "move" : "default" }}
      >
        <div className="flex items-center">
          {icon && <img src={icon} alt="" className="w-4 h-4 mr-1" />}
          <span>{title}</span>
        </div>
        <div className="aim-window-controls">
          {onClose && (
            <button className="aim-window-btn" onClick={onClose}>
              ×
            </button>
          )}
        </div>
      </div>
      {children}
    </div>
  )
}
