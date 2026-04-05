'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Trash2, ChevronRight, Pencil } from 'lucide-react'
import type { Task, TaskStatus } from '@/lib/types'
import { STATUS_CONFIG, colVar } from '@/lib/types'

const MOVE_TO: TaskStatus[] = ['in_progress', 'next_up', 'done']

interface Props {
  tasks: Task[]
  label?: string
  onAddTask: (title: string) => Promise<void>
  onUpdateTask: (id: number, updates: Partial<Task>) => Promise<void>
  onDeleteTask: (id: number) => Promise<void>
  onRenameColumn?: (newLabel: string) => Promise<void>
}

export default function TopPriorityList({ tasks, label = '任务列表', onAddTask, onUpdateTask, onDeleteTask, onRenameColumn }: Props) {
  const [isAdding, setIsAdding] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [openMenuId, setOpenMenuId] = useState<number | null>(null)
  const [isRenamingHeader, setIsRenamingHeader] = useState(false)
  const [headerEditValue, setHeaderEditValue] = useState('')
  const addRef = useRef<HTMLInputElement>(null)
  const headerEditRef = useRef<HTMLInputElement>(null)

  useEffect(() => { if (isAdding) addRef.current?.focus() }, [isAdding])
  useEffect(() => { if (isRenamingHeader) headerEditRef.current?.focus() }, [isRenamingHeader])

  // Close status menu when clicking outside (portal-aware)
  useEffect(() => {
    if (openMenuId === null) return
    const handler = (e: MouseEvent) => {
      const portalMenu = document.querySelector('[data-priority-menu][role=menu]')
      if (portalMenu && portalMenu.contains(e.target as Node)) return
      const triggers = document.querySelectorAll('[data-priority-menu]:not([role=menu])')
      const inside = Array.from(triggers).some(m => m.contains(e.target as Node))
      if (!inside) setOpenMenuId(null)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [openMenuId])

  const handleAdd = async () => {
    if (!newTitle.trim()) { setIsAdding(false); return }
    await onAddTask(newTitle.trim())
    setNewTitle('')
    setIsAdding(false)
  }

  const commitHeaderRename = async () => {
    if (headerEditValue.trim() && onRenameColumn) {
      await onRenameColumn(headerEditValue.trim())
    }
    setIsRenamingHeader(false)
  }

  return (
    <div
      className="flex flex-col rounded-xl"
      style={{
        minHeight: 240,
        border: `1.5px solid ${colVar('top', 'border')}`,
        background: colVar('top', 'bg'),
      }}
    >
      {/* ── Header ── */}
      <div
        className="px-4 py-3 border-b shrink-0 flex items-center justify-between group"
        style={{ background: colVar('top', 'hbg'), borderColor: colVar('top', 'hborder') }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: colVar('top', 'dot') }} />
          {isRenamingHeader ? (
            <input
              ref={headerEditRef}
              value={headerEditValue}
              onChange={e => setHeaderEditValue(e.target.value)}
              onBlur={commitHeaderRename}
              onKeyDown={e => {
                if (e.key === 'Enter') commitHeaderRename()
                if (e.key === 'Escape') setIsRenamingHeader(false)
              }}
              className="input-bare font-semibold text-sm w-24"
              style={{ color: colVar('top', 'color') }}
              aria-label="重命名列"
            />
          ) : (
            <span className="font-semibold text-sm" style={{ color: colVar('top', 'color') }}>{label}</span>
          )}
          <span
            className="inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-semibold"
            style={{ background: colVar('top', 'badge-bg'), color: colVar('top', 'badge-color') }}
          >
            {tasks.length}
          </span>
          {!isRenamingHeader && onRenameColumn && (
            <button
              onClick={() => { setHeaderEditValue(label); setIsRenamingHeader(true) }}
              className="btn-icon opacity-0 group-hover:opacity-100"
              style={{ color: colVar('top', 'color') }}
              title="重命名列"
              aria-label="重命名列"
            >
              <Pencil size={11} />
            </button>
          )}
        </div>
        <button
          onClick={() => { setIsAdding(true); setNewTitle('') }}
          className="btn-icon"
          style={{ color: colVar('top', 'color') }}
          title="添加任务"
          aria-label="在任务列表添加任务"
        >
          <Plus size={15} />
        </button>
      </div>

      {/* ── List body ── */}
      <div className="flex-1 px-2 py-2 space-y-0.5 overflow-y-auto scrollbar-thin">
        {tasks.map(task => (
          <TaskRow
            key={task.id}
            task={task}
            isMenuOpen={openMenuId === task.id}
            onMenuToggle={() => setOpenMenuId(openMenuId === task.id ? null : task.id)}
            onMoveTo={async (status) => {
              setOpenMenuId(null)
              await onUpdateTask(task.id, { status })
            }}
            onDelete={async () => {
              if (confirm('确定删除此任务吗？')) await onDeleteTask(task.id)
            }}
            onRenameTask={(newTitle) => onUpdateTask(task.id, { title: newTitle })}
          />
        ))}

        {/* Add input inline */}
        {isAdding && (
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: 'rgb(var(--card-bg))', border: `1px dashed ${colVar('top', 'dot')}` }}>
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: colVar('top', 'dot') }} />
            <input
              ref={addRef}
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onBlur={handleAdd}
              onKeyDown={e => {
                if (e.key === 'Enter') handleAdd()
                if (e.key === 'Escape') { setIsAdding(false); setNewTitle('') }
              }}
              placeholder="输入任务标题，回车确认..."
              className="input-bare flex-1"
              style={{ fontSize: '13px' }}
              aria-label="新任务标题"
            />
          </div>
        )}

        {/* Empty state */}
        {tasks.length === 0 && !isAdding && (
          <button
            onClick={() => { setIsAdding(true); setNewTitle('') }}
            className="w-full flex flex-col items-center justify-center gap-2 py-8 rounded-xl border border-dashed transition-opacity hover:opacity-70"
            style={{ borderColor: colVar('top', 'border'), opacity: 0.5 }}
            aria-label="添加第一个任务"
          >
            <span className="text-2xl select-none">🔴</span>
            <span className="text-xs font-medium" style={{ color: colVar('top', 'color') }}>点击添加任务</span>
          </button>
        )}
      </div>

      {/* ── Footer add button ── */}
      {(tasks.length > 0 || isAdding) && (
        <div className="shrink-0 px-3 pt-1 pb-3 border-t" style={{ borderColor: colVar('top', 'hborder') }}>
          {!isAdding && (
            <button
              onClick={() => { setIsAdding(true); setNewTitle('') }}
              className="btn-ghost-sm w-full justify-center"
              style={{ color: colVar('top', 'color') }}
              aria-label="添加任务"
            >
              <Plus size={13} />
              <span>添加</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/* ── Single task row ── */
function TaskRow({ task, isMenuOpen, onMenuToggle, onMoveTo, onDelete, onRenameTask }: {
  task: Task
  isMenuOpen: boolean
  onMenuToggle: () => void
  onMoveTo: (status: TaskStatus) => void
  onDelete: () => void
  onRenameTask: (newTitle: string) => void
}) {
  const btnRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null)
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState(task.title)

  useEffect(() => { if (isEditingTitle) titleRef.current?.focus() }, [isEditingTitle])

  useEffect(() => {
    if (isMenuOpen && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect()
      setMenuPos({ top: rect.bottom + 4, left: rect.left })
    } else {
      setMenuPos(null)
    }
  }, [isMenuOpen])

  const commitTitle = () => {
    setIsEditingTitle(false)
    const trimmed = titleValue.trim()
    if (trimmed && trimmed !== task.title) {
      onRenameTask(trimmed)
    } else {
      setTitleValue(task.title)
    }
  }

  return (
    <div className="group flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-black/[0.04] transition-colors">
      {/* Dot */}
      <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-px" style={{ background: colVar('top', 'dot') }} />

      {/* Title (click to rename) */}
      {isEditingTitle ? (
        <input
          ref={titleRef}
          value={titleValue}
          onChange={e => setTitleValue(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={e => {
            if (e.key === 'Enter') commitTitle()
            if (e.key === 'Escape') { setIsEditingTitle(false); setTitleValue(task.title) }
          }}
          className="input-inline flex-1 text-sm"
          aria-label="编辑任务标题"
        />
      ) : (
        <span
          className="flex-1 text-sm leading-snug min-w-0 truncate cursor-text"
          style={{ color: 'rgb(var(--text-primary))' }}
          onClick={() => setIsEditingTitle(true)}
          title="点击编辑"
        >
          {task.title}
        </span>
      )}

      {/* Move-to dropdown trigger */}
      <div className="relative shrink-0" data-priority-menu>
        <button
          ref={btnRef}
          onClick={onMenuToggle}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium border transition-all opacity-0 group-hover:opacity-100"
          style={{
            background: colVar('top', 'badge-bg'),
            color: colVar('top', 'badge-color'),
            borderColor: colVar('top', 'border'),
          }}
          aria-label="移至其他状态"
        >
          移至
          <ChevronRight size={10} />
        </button>
      </div>

      {/* Move-to portal menu */}
      {isMenuOpen && menuPos && createPortal(
        <div
          className="fixed z-[999] rounded-xl border py-1 min-w-[110px] overflow-hidden"
          style={{
            top: menuPos.top,
            left: menuPos.left,
            background: 'rgb(var(--card-bg))',
            borderColor: 'rgb(var(--border))',
            boxShadow: 'var(--card-shadow-hover)',
          }}
          data-priority-menu
          role="menu"
        >
          {MOVE_TO.map(s => {
            const c = STATUS_CONFIG[s]
            return (
              <button
                key={s}
                onClick={() => onMoveTo(s)}
                className="flex items-center gap-2 w-full px-3 py-2 text-xs transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: 'rgb(var(--text-secondary))' }}
                role="menuitem"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: colVar(c.cssKey, 'dot') }} />
                {c.label}
              </button>
            )
          })}
        </div>,
        document.body
      )}

      {/* Delete */}
      <button
        onClick={onDelete}
        className="btn-icon opacity-0 group-hover:opacity-100 hover:text-red-500"
        title="删除任务"
        aria-label="删除任务"
      >
        <Trash2 size={12} />
      </button>
    </div>
  )
}
