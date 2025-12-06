"use client"

interface TickerProps {
  message: string
}

export default function Ticker({ message }: TickerProps) {
  return <div className="aim-ticker">{message}</div>
}
