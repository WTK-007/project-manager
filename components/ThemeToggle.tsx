'use client'

import { useTheme } from 'next-themes'
import { Sun, Moon, Monitor } from 'lucide-react'
import { useEffect, useState } from 'react'

interface ThemeToggleProps {
  collapsed?: boolean
}

export default function ThemeToggle({ collapsed }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return (
      <button className="btn-ghost-sm w-full justify-start" aria-label="Theme toggle loading">
        <span className="w-4 h-4 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
        {!collapsed && <span>主题</span>}
      </button>
    )
  }

  const cycle = () => {
    if (theme === 'system') setTheme('light')
    else if (theme === 'light') setTheme('dark')
    else setTheme('system')
  }

  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor
  const label = theme === 'light' ? '浅色' : theme === 'dark' ? '深色' : '跟随系统'

  return (
    <button
      onClick={cycle}
      className={collapsed ? 'btn-icon w-9 h-9' : 'btn-ghost-sm w-full justify-start'}
      aria-label={`切换主题，当前: ${label}`}
      title={collapsed ? `主题: ${label}` : undefined}
    >
      <Icon size={15} className="shrink-0" />
      {!collapsed && <span>{label}</span>}
    </button>
  )
}
