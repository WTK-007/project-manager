'use client'

import { useState, useRef, useEffect } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus, ChevronDown, ChevronUp, Pencil } from 'lucide-react'
import type { Task, TaskStatus } from '@/lib/types'
import { STATUS_CONFIG, colVar } from '@/lib/types'
import TaskCard from './TaskCard'

interface KanbanColumnProps {
  status: TaskStatus
  label?: string
  tasks: Task[]
  onAddTask: (title: string) => Promise<void>
  onUpdateTask: (id: number, updates: Partial<Task>) => Promise<void>
  onDeleteTask: (id: number) => Promise<void>
  onRenameColumn?: (newLabel: string) => Promise<void>
}

export default function KanbanColumn({
  status, label, tasks, onAddTask, onUpdateTask, onDeleteTask, onRenameColumn,
}: KanbanColumnProps) {
  const cfg = STATUS_CONFIG[status]
  const k = cfg.cssKey
  const displayLabel = label ?? cfg.label

  const [isAddingTask, setIsAddingTask] = useState(false)
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [isDoneExpanded, setIsDoneExpanded] = useState(false)
  const [isRenamingHeader, setIsRenamingHeader] = useState(false)
  const [headerEditValue, setHeaderEditValue] = useState('')
  const addInputRef = useRef<HTMLInputElement>(null)
  const headerEditRef = useRef<HTMLInputElement>(null)

  const { setNodeRef, isOver } = useDroppable({ id: `column-${status}` })

  useEffect(() => {
    if (isAddingTask) addInputRef.current?.focus()
  }, [isAddingTask])

  useEffect(() => {
    if (isRenamingHeader) headerEditRef.current?.focus()
  }, [isRenamingHeader])

  const handleAddTask = async () => {
    if (!newTaskTitle.trim()) { setIsAddingTask(false); return }
    await onAddTask(newTaskTitle.trim())
    setNewTaskTitle('')
    setIsAddingTask(false)
  }

  const commitHeaderRename = async () => {
    if (headerEditValue.trim() && onRenameColumn) {
      await onRenameColumn(headerEditValue.trim())
    }
    setIsRenamingHeader(false)
  }

  const isDone = status === 'done'
  const sortableIds = tasks.map((t) => `task-${t.id}`)

  return (
    <div
      className={`flex flex-col rounded-xl overflow-hidden transition-all duration-150 ${
        isOver ? 'scale-[1.01]' : ''
      }`}
      style={{
        minHeight: 240,
        border: `1.5px solid ${colVar(k, 'border')}`,
        background: colVar(k, 'bg'),
        boxShadow: isOver ? `0 0 0 2.5px ${colVar(k, 'ring')}` : undefined,
      }}
      aria-label={`${displayLabel} 列`}
    >
      {/* ── Column Header ── */}
      <div
        className="px-4 py-3 border-b shrink-0 group"
        style={{
          background: colVar(k, 'hbg'),
          borderColor: colVar(k, 'hborder'),
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: colVar(k, 'dot') }}
              aria-hidden="true"
            />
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
                style={{ color: colVar(k, 'color') }}
                aria-label="重命名列"
              />
            ) : (
              <span className="font-semibold text-sm" style={{ color: colVar(k, 'color') }}>
                {displayLabel}
              </span>
            )}
            <span
              className="inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-semibold"
              style={{
                background: colVar(k, 'badge-bg'),
                color: colVar(k, 'badge-color'),
              }}
            >
              {tasks.length}
            </span>
            {!isRenamingHeader && onRenameColumn && (
              <button
                onClick={() => { setHeaderEditValue(displayLabel); setIsRenamingHeader(true) }}
                className="btn-icon opacity-0 group-hover:opacity-100"
                style={{ color: colVar(k, 'color') }}
                title="重命名列"
                aria-label="重命名列"
              >
                <Pencil size={11} />
              </button>
            )}
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            {isDone && tasks.length > 0 && (
              <button
                onClick={() => setIsDoneExpanded((v) => !v)}
                className="btn-icon"
                style={{ color: colVar(k, 'color') }}
                title={isDoneExpanded ? '收起' : '展开已完成'}
                aria-label={isDoneExpanded ? '收起已完成' : '展开已完成'}
                aria-expanded={isDoneExpanded}
              >
                {isDoneExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
            {!isDone && (
              <button
                onClick={() => { setIsAddingTask(true); setNewTaskTitle('') }}
                className="btn-icon"
                style={{ color: colVar(k, 'color') }}
                title={`在「${displayLabel}」添加任务`}
                aria-label={`在${displayLabel}添加任务`}
              >
                <Plus size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Column Body ── */}
      <div
        ref={setNodeRef}
        className="flex-1 px-3 py-3 space-y-2 overflow-y-auto scrollbar-thin"
        style={{ minHeight: 80 }}
        role="list"
        aria-label={`${displayLabel} 任务列表`}
      >
        <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
          {isDone ? (
            isDoneExpanded ? (
              tasks.map((task) => (
                <div key={task.id} role="listitem">
                  <TaskCard task={task} onUpdate={onUpdateTask} onDelete={onDeleteTask} />
                </div>
              ))
            ) : (
              tasks.length > 0 ? (
                <button
                  onClick={() => setIsDoneExpanded(true)}
                  className="w-full text-center text-xs py-3 rounded-lg border border-dashed transition-opacity hover:opacity-80"
                  style={{ borderColor: colVar(k, 'border'), color: colVar(k, 'color'), opacity: 0.65 }}
                  aria-label="点击展开已完成任务"
                >
                  查看 {tasks.length} 项已完成 ↓
                </button>
              ) : null
            )
          ) : (
            tasks.map((task) => (
              <div key={task.id} role="listitem">
                <TaskCard task={task} onUpdate={onUpdateTask} onDelete={onDeleteTask} />
              </div>
            ))
          )}
        </SortableContext>

        {/* ── Add task input ── */}
        {isAddingTask && !isDone && (
          <div
            className="task-card"
            style={{ borderStyle: 'dashed', borderColor: colVar(k, 'dot') }}
          >
            <input
              ref={addInputRef}
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              onBlur={handleAddTask}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddTask()
                if (e.key === 'Escape') { setIsAddingTask(false); setNewTaskTitle('') }
              }}
              placeholder="输入任务标题，回车确认..."
              className="input-bare placeholder:text-slate-400 dark:placeholder:text-slate-500"
              style={{ fontSize: '13px' }}
              aria-label="新任务标题"
            />
          </div>
        )}

        {/* ── Empty state ── */}
        {tasks.length === 0 && !isAddingTask && (
          <button
            onClick={!isDone ? () => { setIsAddingTask(true); setNewTaskTitle('') } : undefined}
            className={`w-full flex flex-col items-center justify-center gap-2 py-8 rounded-xl border border-dashed transition-opacity ${!isDone ? 'cursor-pointer hover:opacity-70' : 'cursor-default'}`}
            style={{ borderColor: colVar(k, 'border'), opacity: 0.5 }}
            aria-label={!isDone ? `在${displayLabel}添加第一个任务` : '暂无已完成任务'}
          >
            <span className="text-2xl select-none">{cfg.emoji}</span>
            <span className="text-xs font-medium" style={{ color: colVar(k, 'color') }}>
              {isDone ? '暂无已完成任务' : '点击添加任务'}
            </span>
          </button>
        )}
      </div>

      {/* ── Done column footer ── */}
      {isDone && (
        <div
          className="shrink-0 px-3 pt-2 pb-3 border-t"
          style={{ borderColor: colVar(k, 'hborder') }}
        >
          {isAddingTask ? (
            <div
              className="task-card"
              style={{ borderStyle: 'dashed', borderColor: colVar(k, 'dot') }}
            >
              <input
                ref={addInputRef}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                onBlur={handleAddTask}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddTask()
                  if (e.key === 'Escape') { setIsAddingTask(false); setNewTaskTitle('') }
                }}
                placeholder="输入任务标题，回车确认..."
                className="input-bare placeholder:text-slate-400 dark:placeholder:text-slate-500"
                style={{ fontSize: '13px' }}
                aria-label="新已完成任务标题"
              />
            </div>
          ) : (
            <button
              onClick={() => { setIsAddingTask(true); setNewTaskTitle('') }}
              className="btn-ghost-sm w-full justify-center"
              style={{ color: colVar(k, 'color') }}
              aria-label="添加已完成任务"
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
