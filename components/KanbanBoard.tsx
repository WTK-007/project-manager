'use client'

import { useState, useCallback } from 'react'
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import type { Task, TaskStatus } from '@/lib/types'
import KanbanColumn from './KanbanColumn'
import TaskCard from './TaskCard'
import TopPriorityList from './TopPriorityList'

const KANBAN_STATUSES: TaskStatus[] = ['in_progress', 'next_up', 'done']

interface KanbanBoardProps {
  initialTasks: Task[]
  submoduleId: number
  initialColumnNames: Record<TaskStatus, string>
}

export default function KanbanBoard({ initialTasks, submoduleId, initialColumnNames }: KanbanBoardProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks)
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [columnNames, setColumnNames] = useState<Record<TaskStatus, string>>(initialColumnNames)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  )

  const getTasksByStatus = useCallback(
    (status: TaskStatus) =>
      tasks
        .filter((t) => t.status === status)
        .sort((a, b) => a.position - b.position),
    [tasks]
  )

  const handleDragStart = (event: DragStartEvent) => {
    const taskId = Number(String(event.active.id).replace('task-', ''))
    const task = tasks.find((t) => t.id === taskId)
    if (task) setActiveTask(task)
  }

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return

    const activeId = String(active.id)
    const overId = String(over.id)

    if (activeId === overId) return

    const activeTaskId = Number(activeId.replace('task-', ''))
    const activeTask = tasks.find((t) => t.id === activeTaskId)
    if (!activeTask) return

    let targetStatus: TaskStatus
    if (overId.startsWith('column-')) {
      targetStatus = overId.replace('column-', '') as TaskStatus
    } else {
      const overTaskId = Number(overId.replace('task-', ''))
      const overTask = tasks.find((t) => t.id === overTaskId)
      if (!overTask) return
      targetStatus = overTask.status
    }

    if (activeTask.status !== targetStatus) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === activeTaskId ? { ...t, status: targetStatus } : t
        )
      )
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTask(null)

    if (!over) return

    const activeId = String(active.id)
    const overId = String(over.id)
    const activeTaskId = Number(activeId.replace('task-', ''))
    const activeTask = tasks.find((t) => t.id === activeTaskId)
    if (!activeTask) return

    let targetStatus: TaskStatus
    let targetTaskId: number | null = null

    if (overId.startsWith('column-')) {
      targetStatus = overId.replace('column-', '') as TaskStatus
    } else {
      const overTaskId = Number(overId.replace('task-', ''))
      const overTask = tasks.find((t) => t.id === overTaskId)
      if (!overTask) return
      targetStatus = overTask.status
      targetTaskId = overTaskId
    }

    const columnTasks = [...tasks]
      .filter((t) => t.status === targetStatus)
      .sort((a, b) => a.position - b.position)

    const activeIndex = columnTasks.findIndex((t) => t.id === activeTaskId)
    const overIndex = targetTaskId
      ? columnTasks.findIndex((t) => t.id === targetTaskId)
      : columnTasks.length - 1

    let reordered: Task[]
    if (activeIndex === -1) {
      const taskWithNewStatus = { ...activeTask, status: targetStatus }
      reordered = [
        ...columnTasks.slice(0, overIndex + 1),
        taskWithNewStatus,
        ...columnTasks.slice(overIndex + 1),
      ].filter((t) => t.id !== activeTaskId || t.status === targetStatus)
    } else {
      reordered = arrayMove(columnTasks, activeIndex, overIndex)
    }

    const updatedPositions = reordered.map((t, i) => ({ ...t, position: i, status: targetStatus }))

    setTasks((prev) => [
      ...prev.filter((t) => t.status !== targetStatus),
      ...updatedPositions,
    ])

    await Promise.all(
      updatedPositions.map((t) =>
        fetch(`/api/tasks/${t.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: t.status, position: t.position }),
        })
      )
    )
  }

  const handleAddTask = async (status: TaskStatus, title: string) => {
    const position = tasks.filter((t) => t.status === status).length

    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ submodule_id: submoduleId, title, status, position }),
    })

    if (res.ok) {
      const newTask = await res.json()
      setTasks((prev) => [...prev, newTask])
    }
  }

  const handleUpdateTask = async (id: number, updates: Partial<Task>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)))

    await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
  }

  const handleDeleteTask = async (id: number) => {
    setTasks((prev) => prev.filter((t) => t.id !== id))
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
  }

  const handleRenameColumn = async (status: TaskStatus, newLabel: string) => {
    const updated = { ...columnNames, [status]: newLabel }
    setColumnNames(updated)
    await fetch(`/api/submodules/${submoduleId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ column_names: JSON.stringify(updated) }),
    })
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div
        className="grid gap-4 h-full"
        style={{ gridTemplateColumns: 'repeat(4, minmax(210px, 1fr))' }}
        role="region"
        aria-label="看板"
      >
        <TopPriorityList
          tasks={getTasksByStatus('top_priority')}
          label={columnNames.top_priority}
          onAddTask={(title) => handleAddTask('top_priority', title)}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onRenameColumn={(newLabel) => handleRenameColumn('top_priority', newLabel)}
        />

        {KANBAN_STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            label={columnNames[status]}
            tasks={getTasksByStatus(status)}
            onAddTask={(title) => handleAddTask(status, title)}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onRenameColumn={(newLabel) => handleRenameColumn(status, newLabel)}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="rotate-1 scale-105 opacity-90">
            <TaskCard
              task={activeTask}
              onUpdate={async () => { }}
              onDelete={async () => { }}
            />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
