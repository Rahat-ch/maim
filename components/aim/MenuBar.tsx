"use client"

interface MenuItem {
  label: string
  shortcut?: string
  onClick?: () => void
}

interface MenuBarProps {
  items: MenuItem[]
}

export default function MenuBar({ items }: MenuBarProps) {
  return (
    <div className="aim-menubar flex">
      {items.map((item, index) => (
        <span
          key={index}
          className="aim-menubar-item"
          onClick={item.onClick}
        >
          {item.shortcut ? (
            <>
              <u>{item.shortcut}</u>
              {item.label.slice(1)}
            </>
          ) : (
            item.label
          )}
        </span>
      ))}
    </div>
  )
}
