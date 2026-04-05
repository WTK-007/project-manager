'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useRouter, usePathname } from 'next/navigation'
import {
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import type { ModuleWithSubmodules, Submodule } from '@/lib/types'
import ThemeToggle from './ThemeToggle'

interface SidebarProps {
  initialModules: ModuleWithSubmodules[]
}

const SIDEBAR_MIN = 180
const SIDEBAR_MAX = 480
const SIDEBAR_DEFAULT = 240

export default function Sidebar({ initialModules }: SidebarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT)
  const [isResizing, setIsResizing] = useState(false)
  const [modules, setModules] = useState<ModuleWithSubmodules[]>(initialModules)
  const [expandedModules, setExpandedModules] = useState<Set<number>>(
    new Set(initialModules.map((m) => m.id))
  )
  const [editingId, setEditingId] = useState<{ type: 'module' | 'submodule'; id: number } | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [activeMenu, setActiveMenu] = useState<{ type: 'module' | 'submodule'; id: number } | null>(null)
  const [addingSubmodule, setAddingSubmodule] = useState<number | null>(null)
  const [addingModule, setAddingModule] = useState(false)
  const [newItemValue, setNewItemValue] = useState('')

  const menuRef = useRef<HTMLDivElement>(null)
  const editRef = useRef<HTMLInputElement>(null)
  const addRef = useRef<HTMLInputElement>(null)

  // ── Resize logic ──
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
    const startX = e.clientX
    const startWidth = sidebarWidth

    const onMove = (ev: MouseEvent) => {
      const next = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, startWidth + ev.clientX - startX))
      setSidebarWidth(next)
    }
    const onUp = () => {
      setIsResizing(false)
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const currentSubmoduleId = pathname?.match(/\/submodule\/(\d+)/)?.[1]

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      // Don't close if clicking inside the portal menu itself
      const portalMenu = document.querySelector('[role=menu]')
      if (portalMenu && portalMenu.contains(e.target as Node)) return
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenu(null)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => { if (editingId) editRef.current?.focus() }, [editingId])
  useEffect(() => {
    if (addingSubmodule !== null || addingModule) addRef.current?.focus()
  }, [addingSubmodule, addingModule])

  const refreshModules = useCallback(async () => {
    const res = await fetch('/api/modules')
    if (res.ok) setModules(await res.json())
  }, [])

  const toggleModule = (id: number) =>
    setExpandedModules((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const startEdit = (type: 'module' | 'submodule', id: number, name: string) => {
    setActiveMenu(null)
    setEditingId({ type, id })
    setEditingValue(name)
  }

  const commitEdit = async () => {
    if (!editingId || !editingValue.trim()) { setEditingId(null); return }
    const { type, id } = editingId
    await fetch(type === 'module' ? `/api/modules/${id}` : `/api/submodules/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editingValue.trim() }),
    })
    setEditingId(null)
    refreshModules()
  }

  const handleDelete = async (type: 'module' | 'submodule', id: number) => {
    setActiveMenu(null)
    const label = type === 'module' ? '模块' : '子模块'
    if (!confirm(`确定删除此${label}吗？其下所有任务也会被删除。`)) return

    const currentSubId = currentSubmoduleId ? Number(currentSubmoduleId) : null

    // Determine if we need to navigate away (only if deleting current page's item)
    let nextUrl: string | null = null
    if (type === 'module') {
      const deletedMod = modules.find(m => m.id === id)
      const isCurrentUnder = deletedMod?.submodules.some(s => s.id === currentSubId)
      if (isCurrentUnder) {
        const remaining = modules.flatMap(m => m.id !== id ? m.submodules : [])
        nextUrl = remaining.length > 0 ? `/submodule/${remaining[0].id}` : '/'
      }
    } else {
      if (currentSubId === id) {
        const remaining = modules.flatMap(m => m.submodules.filter(s => s.id !== id))
        nextUrl = remaining.length > 0 ? `/submodule/${remaining[0].id}` : '/'
      }
    }

    // Optimistic: update state immediately before the API call
    if (type === 'module') {
      setModules(prev => prev.filter(m => m.id !== id))
    } else {
      setModules(prev => prev.map(m => ({
        ...m,
        submodules: m.submodules.filter(s => s.id !== id),
      })))
    }

    await fetch(type === 'module' ? `/api/modules/${id}` : `/api/submodules/${id}`, { method: 'DELETE' })
    if (nextUrl) router.push(nextUrl)
  }

  const addModule = async () => {
    if (!newItemValue.trim()) { setAddingModule(false); return }
    await fetch('/api/modules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newItemValue.trim(), icon: '📋' }),
    })
    setAddingModule(false)
    setNewItemValue('')
    refreshModules()
  }

  const addSubmodule = async (moduleId: number) => {
    if (!newItemValue.trim()) { setAddingSubmodule(null); return }
    const res = await fetch('/api/submodules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ module_id: moduleId, name: newItemValue.trim() }),
    })
    const data = await res.json()
    setAddingSubmodule(null)
    setNewItemValue('')
    refreshModules()
    if (data.id) router.push(`/submodule/${data.id}`)
  }

  /* ── Collapsed state ── */
  if (collapsed) {
    return (
      <aside
        className="flex flex-col items-center py-3 gap-1 border-r shrink-0 relative"
        style={{
          width: 56, minWidth: 56,
          background: 'rgb(var(--bg-sidebar))',
          borderColor: 'rgb(var(--border))',
        }}
        aria-label="侧边栏（已收起）"
      >
        <button
          onClick={() => setCollapsed(false)}
          className="btn-icon w-9 h-9 mb-2"
          title="展开侧栏"
          aria-label="展开侧栏"
        >
          <PanelLeftOpen size={16} />
        </button>
        {modules.map((m) =>
          m.submodules.map((s) => (
            <button
              key={s.id}
              onClick={() => router.push(`/submodule/${s.id}`)}
              title={`${m.name} › ${s.name}`}
              aria-label={`${m.name} › ${s.name}`}
              className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${
                String(s.id) === currentSubmoduleId
                  ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-500'
              }`}
            >
              {s.name.charAt(0)}
            </button>
          ))
        )}
        <div className="mt-auto pt-2">
          <ThemeToggle collapsed />
        </div>
      </aside>
    )
  }

  /* ── Expanded state ── */
  return (
    <>
      {/* Prevent cursor flicker when dragging fast outside sidebar */}
      {isResizing && (
        <style>{`* { cursor: col-resize !important; user-select: none !important; }`}</style>
      )}
    <aside
      className="flex flex-col border-r shrink-0 relative"
      style={{
        width: sidebarWidth,
        minWidth: sidebarWidth,
        background: 'rgb(var(--bg-sidebar))',
        borderColor: 'rgb(var(--border))',
      }}
      aria-label="导航侧边栏"
    >
      {/* ── Header ── */}
      <div
        className="flex items-center justify-between px-4 py-4 border-b shrink-0"
        style={{ borderColor: 'rgb(var(--border))' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg select-none">🌏</span>
          <span className="font-semibold text-sm truncate" style={{ color: 'rgb(var(--text-primary))' }}>
            出海规划
          </span>
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="btn-icon shrink-0"
          title="收起侧栏"
          aria-label="收起侧栏"
        >
          <PanelLeftClose size={15} />
        </button>
      </div>

      {/* ── Navigation tree ── */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin px-2 py-2 space-y-0.5" aria-label="模块导航">
        {modules.map((module) => (
          <div key={module.id}>
            {/* Module row */}
            <div
              className="nav-module group"
              onClick={() => toggleModule(module.id)}
              role="button"
              aria-expanded={expandedModules.has(module.id)}
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggleModule(module.id) }}
            >
              {/* Chevron */}
              <span
                className="shrink-0 transition-transform duration-150"
                style={{
                  transform: expandedModules.has(module.id) ? 'rotate(90deg)' : 'rotate(0deg)',
                  color: 'rgb(var(--text-muted))',
                  display: 'inline-flex',
                }}
                aria-hidden="true"
              >
                <ChevronRight size={13} />
              </span>

              {/* Icon */}
              <span className="text-sm shrink-0 select-none">{module.icon}</span>

              {/* Name / edit input */}
              {editingId?.type === 'module' && editingId.id === module.id ? (
                <input
                  ref={editRef}
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit()
                    if (e.key === 'Escape') setEditingId(null)
                  }}
                  className="input-inline flex-1 !py-0.5"
                  onClick={(e) => e.stopPropagation()}
                  aria-label="编辑模块名称"
                />
              ) : (
                <span className="flex-1 text-sm font-medium truncate" style={{ color: 'rgb(var(--text-primary))' }}>
                  {module.name}
                </span>
              )}

              {/* Actions (show on group hover) */}
              <div
                className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="btn-icon w-6 h-6"
                  onClick={() => {
                    setAddingSubmodule(module.id)
                    setNewItemValue('')
                    if (!expandedModules.has(module.id)) toggleModule(module.id)
                  }}
                  title="添加子模块"
                  aria-label="添加子模块"
                >
                  <Plus size={12} />
                </button>

                <div
                  className="relative"
                  ref={activeMenu?.type === 'module' && activeMenu.id === module.id ? menuRef : undefined}
                >
                  <button
                    className="btn-icon w-6 h-6"
                    onClick={() =>
                      setActiveMenu(
                        activeMenu?.type === 'module' && activeMenu.id === module.id
                          ? null
                          : { type: 'module', id: module.id }
                      )
                    }
                    aria-label="更多操作"
                    aria-haspopup="true"
                  >
                    <MoreHorizontal size={12} />
                  </button>

                  {activeMenu?.type === 'module' && activeMenu.id === module.id && (
                    <ContextMenu
                      anchorRef={menuRef}
                      onRename={() => startEdit('module', module.id, module.name)}
                      onDelete={() => handleDelete('module', module.id)}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Submodules */}
            {expandedModules.has(module.id) && (
              <div className="ml-4 pl-3 border-l mt-0.5 mb-1 space-y-0.5" style={{ borderColor: 'rgb(var(--border))' }}>
                {module.submodules.map((sub) => (
                  <SubmoduleRow
                    key={sub.id}
                    sub={sub}
                    isActive={String(sub.id) === currentSubmoduleId}
                    isEditing={editingId?.type === 'submodule' && editingId.id === sub.id}
                    editingValue={editingValue}
                    editRef={editRef}
                    activeMenu={activeMenu}
                    menuRef={menuRef}
                    onNavigate={() => router.push(`/submodule/${sub.id}`)}
                    onStartEdit={() => startEdit('submodule', sub.id, sub.name)}
                    onEditChange={setEditingValue}
                    onCommitEdit={commitEdit}
                    onCancelEdit={() => setEditingId(null)}
                    onDelete={() => handleDelete('submodule', sub.id)}
                    onMenuToggle={() =>
                      setActiveMenu(
                        activeMenu?.type === 'submodule' && activeMenu.id === sub.id
                          ? null
                          : { type: 'submodule', id: sub.id }
                      )
                    }
                  />
                ))}

                {/* Add submodule input */}
                {addingSubmodule === module.id && (
                  <div className="px-1 py-1">
                    <input
                      ref={addRef}
                      value={newItemValue}
                      onChange={(e) => setNewItemValue(e.target.value)}
                      onBlur={() => addSubmodule(module.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') addSubmodule(module.id)
                        if (e.key === 'Escape') { setAddingSubmodule(null); setNewItemValue('') }
                      }}
                      placeholder="子模块名称..."
                      className="input-inline w-full !text-xs"
                      aria-label="新子模块名称"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Add module */}
        {addingModule ? (
          <div className="flex items-center gap-2 px-2 py-1.5">
            <span className="text-sm select-none">📋</span>
            <input
              ref={addRef}
              value={newItemValue}
              onChange={(e) => setNewItemValue(e.target.value)}
              onBlur={addModule}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addModule()
                if (e.key === 'Escape') { setAddingModule(false); setNewItemValue('') }
              }}
              placeholder="模块名称..."
              className="input-inline flex-1 !text-xs"
              aria-label="新模块名称"
            />
          </div>
        ) : (
          <button
            className="nav-module mt-1 gap-2 w-full"
            style={{ color: 'rgb(var(--text-muted))' }}
            onClick={() => { setAddingModule(true); setNewItemValue('') }}
            aria-label="添加新模块"
          >
            <Plus size={13} />
            <span className="text-xs">添加模块</span>
          </button>
        )}
      </nav>

      {/* ── Resize handle ── */}
      <div
        onMouseDown={startResize}
        className="absolute top-0 right-0 h-full w-1 cursor-col-resize z-10 group"
        title="拖拽调整宽度"
        aria-hidden="true"
      >
        <div
          className="h-full w-full transition-colors duration-150"
          style={{
            background: isResizing ? 'rgb(var(--accent))' : undefined,
          }}
        />
        {/* Hover indicator */}
        <div
          className="absolute inset-y-0 right-0 w-[3px] opacity-0 group-hover:opacity-100 transition-opacity duration-150 rounded-full"
          style={{ background: 'rgb(var(--accent) / 0.5)' }}
        />
      </div>

      {/* ── Footer ── */}
      <div
        className="shrink-0 px-3 py-3 border-t flex items-center justify-between"
        style={{ borderColor: 'rgb(var(--border))' }}
      >
        <span className="text-xs" style={{ color: 'rgb(var(--text-muted))' }}>
          v1.0 MVP
        </span>
        <ThemeToggle />
      </div>
    </aside>
    </>
  )
}

/* ── Submodule Row ── */
interface SubmoduleRowProps {
  sub: Submodule
  isActive: boolean
  isEditing: boolean
  editingValue: string
  editRef: React.RefObject<HTMLInputElement>
  activeMenu: { type: 'module' | 'submodule'; id: number } | null
  menuRef: React.RefObject<HTMLDivElement>
  onNavigate: () => void
  onStartEdit: () => void
  onEditChange: (v: string) => void
  onCommitEdit: () => void
  onCancelEdit: () => void
  onDelete: () => void
  onMenuToggle: () => void
}

function SubmoduleRow({
  sub, isActive, isEditing, editingValue, editRef, activeMenu, menuRef,
  onNavigate, onStartEdit, onEditChange, onCommitEdit, onCancelEdit, onDelete, onMenuToggle,
}: SubmoduleRowProps) {
  return (
    <div
      className={`nav-submodule group ${isActive ? 'active' : ''}`}
      onClick={onNavigate}
      role="button"
      tabIndex={0}
      aria-label={`子模块: ${sub.name}`}
      aria-current={isActive ? 'page' : undefined}
      onKeyDown={(e) => { if (e.key === 'Enter') onNavigate() }}
    >
      {isEditing ? (
        <input
          ref={editRef}
          value={editingValue}
          onChange={(e) => onEditChange(e.target.value)}
          onBlur={onCommitEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onCommitEdit()
            if (e.key === 'Escape') onCancelEdit()
          }}
          className="input-inline flex-1 !text-xs"
          onClick={(e) => e.stopPropagation()}
          aria-label="编辑子模块名称"
        />
      ) : (
        <span className="flex-1 truncate">{sub.name}</span>
      )}

      {/* Actions */}
      <div
        className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="relative"
          ref={activeMenu?.type === 'submodule' && activeMenu.id === sub.id ? menuRef : undefined}
        >
          <button
            className="btn-icon w-5 h-5"
            onClick={onMenuToggle}
            aria-label="更多操作"
            aria-haspopup="true"
          >
            <MoreHorizontal size={12} />
          </button>

          {activeMenu?.type === 'submodule' && activeMenu.id === sub.id && (
            <ContextMenu anchorRef={menuRef} onRename={onStartEdit} onDelete={onDelete} />
          )}
        </div>
      </div>
    </div>
  )
}

/* ── Shared context menu (Portal, fixed position) ── */
function ContextMenu({
  anchorRef,
  onRename,
  onDelete,
}: {
  anchorRef: React.RefObject<HTMLDivElement>
  onRename: () => void
  onDelete: () => void
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useEffect(() => {
    if (!anchorRef.current) return
    const rect = anchorRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 4, left: rect.left })
  }, [anchorRef])

  if (!pos) return null

  return createPortal(
    <div
      className="fixed z-[999] rounded-xl shadow-xl border py-1 min-w-[120px] overflow-hidden"
      style={{
        top: pos.top,
        left: pos.left,
        background: 'rgb(var(--card-bg))',
        borderColor: 'rgb(var(--border))',
        boxShadow: 'var(--card-shadow-hover)',
      }}
      role="menu"
    >
      <button
        className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
        style={{ color: 'rgb(var(--text-secondary))' }}
        onClick={onRename}
        role="menuitem"
      >
        <Pencil size={12} />
        重命名
      </button>
      <button
        className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        onClick={onDelete}
        role="menuitem"
      >
        <Trash2 size={12} />
        删除
      </button>
    </div>,
    document.body
  )
}
