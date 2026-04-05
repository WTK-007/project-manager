'use client'

import { useState, useRef, useEffect } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2, ChevronDown, StickyNote, Check } from 'lucide-react'
import type { Task, TaskStatus } from '@/lib/types'
import { STATUS_CONFIG, STATUS_ORDER, colVar } from '@/lib/types'

interface TaskCardProps {
  task: Task
  onUpdate: (id: number, updates: Partial<Task>) => Promise<void>
  onDelete: (id: number) => Promise<void>
}

export default function TaskCard({ task, onUpdate, onDelete }: TaskCardProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState(task.title)
  const [isEditingNote, setIsEditingNote] = useState(false)
  const [noteValue, setNoteValue] = useState(task.note ?? '')
  const [showStatusMenu, setShowStatusMenu] = useState(false)
  const [showNote, setShowNote] = useState(!!task.note)
  const titleRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const statusMenuRef = useRef<HTMLDivElement>(null)

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { task },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    zIndex: isDragging ? 50 : undefined,
  }

  useEffect(() => { if (isEditingTitle) titleRef.current?.focus() }, [isEditingTitle])
  useEffect(() => { if (isEditingNote) noteRef.current?.focus() }, [isEditingNote])
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setShowStatusMenu(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const commitTitle = async () => {
    setIsEditingTitle(false)
    if (titleValue.trim() && titleValue.trim() !== task.title) {
      await onUpdate(task.id, { title: titleValue.trim() })
    } else {
      setTitleValue(task.title)
    }
  }

  const commitNote = async () => {
    setIsEditingNote(false)
    if (noteValue !== (task.note ?? '')) {
      await onUpdate(task.id, { note: noteValue || null })
    }
  }

  const changeStatus = async (newStatus: TaskStatus) => {
    setShowStatusMenu(false)
    if (newStatus !== task.status) {
      await onUpdate(task.id, { status: newStatus })
    }
  }

  const cfg = STATUS_CONFIG[task.status]
  const k = cfg.cssKey
  const isDone = task.status === 'done'

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="task-card group"
      role="article"
      aria-label={`任务: ${task.title}`}
    >
      <div className="flex items-start gap-2">
        {/* Drag handle */}
        <button
          {...attributes}
          {...listeners}
          className="mt-0.5 p-0.5 rounded shrink-0 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ color: 'rgb(var(--text-muted))' }}
          aria-label="拖拽排序"
          tabIndex={-1}
        >
          <GripVertical size={13} />
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title */}
          <div className="flex items-start gap-1.5">
            {isDone && (
              <span
                className="mt-0.5 shrink-0 w-4 h-4 rounded-full flex items-center justify-center"
                style={{ background: colVar('done', 'badge-bg') }}
              >
                <Check size={9} style={{ color: colVar('done', 'color') }} />
              </span>
            )}
            {isEditingTitle ? (
              <input
                ref={titleRef}
                value={titleValue}
                onChange={(e) => setTitleValue(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitle()
                  if (e.key === 'Escape') { setIsEditingTitle(false); setTitleValue(task.title) }
                }}
                className="input-inline flex-1"
                aria-label="编辑任务标题"
              />
            ) : (
              <span
                className={`flex-1 text-sm leading-snug cursor-text select-text ${isDone ? 'line-through opacity-50' : 'font-medium'}`}
                style={{ color: 'rgb(var(--text-primary))' }}
                onClick={() => setIsEditingTitle(true)}
                title="点击编辑"
              >
                {task.title}
              </span>
            )}
          </div>

          {/* Note */}
          {showNote && (
            <div className="mt-1.5">
              {isEditingNote ? (
                <textarea
                  ref={noteRef}
                  value={noteValue}
                  onChange={(e) => setNoteValue(e.target.value)}
                  onBlur={commitNote}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') { setIsEditingNote(false); setNoteValue(task.note ?? '') }
                  }}
                  placeholder="添加备注..."
                  rows={3}
                  className="input-inline resize-none w-full"
                  style={{ fontSize: '12px' }}
                  aria-label="任务备注"
                />
              ) : (
                <p
                  className="text-xs leading-relaxed cursor-text whitespace-pre-wrap px-0.5"
                  style={{ color: 'rgb(var(--text-muted))' }}
                  onClick={() => setIsEditingNote(true)}
                >
                  {task.note || <span className="italic opacity-60">点击添加备注...</span>}
                </p>
              )}
            </div>
          )}

          {/* Footer actions (hover reveal) */}
          <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
            {/* Status dropdown */}
            <div className="relative" ref={statusMenuRef}>
              <button
                onClick={() => setShowStatusMenu((v) => !v)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium border transition-colors"
                style={{
                  background: colVar(k, 'badge-bg'),
                  color: colVar(k, 'badge-color'),
                  borderColor: colVar(k, 'border'),
                }}
                aria-label="切换状态"
                aria-haspopup="true"
                aria-expanded={showStatusMenu}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: colVar(k, 'dot') }}
                />
                <span>{cfg.label}</span>
                <ChevronDown size={9} />
              </button>

              {showStatusMenu && (
                <div
                  className="absolute left-0 bottom-7 z-50 rounded-xl border py-1 min-w-[130px] overflow-hidden"
                  style={{
                    background: 'rgb(var(--card-bg))',
                    borderColor: 'rgb(var(--border))',
                    boxShadow: 'var(--card-shadow-hover)',
                  }}
                  role="menu"
                >
                  {STATUS_ORDER.map((s) => {
                    const c = STATUS_CONFIG[s]
                    return (
                      <button
                        key={s}
                        onClick={() => changeStatus(s)}
                        className={`flex items-center gap-2 w-full px-3 py-2 text-xs transition-colors hover:bg-black/5 dark:hover:bg-white/5 ${s === task.status ? 'font-semibold' : ''}`}
                        style={{ color: 'rgb(var(--text-secondary))' }}
                        role="menuitem"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ background: colVar(c.cssKey, 'dot') }}
                        />
                        <span>{c.label}</span>
                        {s === task.status && <Check size={10} className="ml-auto text-blue-500" />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Note toggle */}
            <button
              onClick={() => { setShowNote((v) => !v); if (!showNote) setIsEditingNote(true) }}
              className={`btn-icon ${showNote ? 'text-amber-500' : ''}`}
              style={showNote ? { background: 'rgba(245,158,11,0.1)' } : undefined}
              title={showNote ? '隐藏备注' : '添加备注'}
              aria-label={showNote ? '隐藏备注' : '添加备注'}
            >
              <StickyNote size={12} />
            </button>

            {/* Delete */}
            <button
              onClick={() => { if (confirm('确定删除此任务吗？')) onDelete(task.id) }}
              className="btn-icon ml-auto hover:text-red-500"
              style={{ ['--hover-bg' as string]: 'rgba(239,68,68,0.1)' }}
              title="删除任务"
              aria-label="删除任务"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
