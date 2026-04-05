import { notFound } from 'next/navigation'
import getDb from '@/lib/db'
import type { Task, Submodule, Module, TaskStatus } from '@/lib/types'
import { STATUS_CONFIG } from '@/lib/types'
import KanbanBoard from '@/components/KanbanBoard'
import { ChevronRight } from 'lucide-react'

interface PageProps {
  params: { id: string }
}

export default function SubmodulePage({ params }: PageProps) {
  const submoduleId = parseInt(params.id, 10)
  if (isNaN(submoduleId)) notFound()

  const db = getDb()

  const submodule = db
    .prepare('SELECT * FROM submodules WHERE id = ?')
    .get(submoduleId) as Submodule | undefined
  if (!submodule) notFound()

  const module = db
    .prepare('SELECT * FROM modules WHERE id = ?')
    .get(submodule.module_id) as Module | undefined
  if (!module) notFound()

  const tasks = db
    .prepare('SELECT * FROM tasks WHERE submodule_id = ? ORDER BY position ASC, id ASC')
    .all(submoduleId) as Task[]

  const defaultColumnNames = Object.fromEntries(
    Object.entries(STATUS_CONFIG).map(([k, v]) => [k, v.label])
  ) as Record<TaskStatus, string>
  const columnNames: Record<TaskStatus, string> = {
    ...defaultColumnNames,
    ...(submodule.column_names ? JSON.parse(submodule.column_names) : {}),
  }

  const taskCounts = {
    top_priority: tasks.filter((t) => t.status === 'top_priority').length,
    in_progress:  tasks.filter((t) => t.status === 'in_progress').length,
    next_up:      tasks.filter((t) => t.status === 'next_up').length,
    done:         tasks.filter((t) => t.status === 'done').length,
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* ── Page header ── */}
      <header
        className="shrink-0 px-6 py-3.5 border-b flex items-center justify-between gap-4"
        style={{
          background: 'rgb(var(--bg-sidebar))',
          borderColor: 'rgb(var(--border))',
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-base select-none shrink-0">{module.icon}</span>
          <span
            className="text-sm shrink-0 hidden sm:block"
            style={{ color: 'rgb(var(--text-muted))' }}
          >
            {module.name}
          </span>
          <ChevronRight
            size={13}
            className="shrink-0 hidden sm:block"
            style={{ color: 'rgb(var(--text-muted))' }}
            aria-hidden="true"
          />
          <h1
            className="text-sm font-semibold truncate"
            style={{ color: 'rgb(var(--text-primary))' }}
          >
            {submodule.name}
          </h1>
        </div>

        {/* Quick stats */}
        <div className="flex items-center gap-3 shrink-0">
          <StatPill label="进行中" count={taskCounts.in_progress} color="text-blue-500" dot="bg-blue-500" />
          <StatPill label="完成" count={taskCounts.done} color="text-emerald-500" dot="bg-emerald-500" />
          <span
            className="text-xs hidden md:block"
            style={{ color: 'rgb(var(--text-muted))' }}
          >
            共 {tasks.length} 项
          </span>
        </div>
      </header>

      {/* ── Kanban board ── */}
      <div
        className="flex-1 overflow-auto p-5"
        style={{ background: 'rgb(var(--bg-base))' }}
      >
        <div className="h-full" style={{ minWidth: 880 }}>
          <KanbanBoard initialTasks={tasks} submoduleId={submoduleId} initialColumnNames={columnNames} />
        </div>
      </div>
    </div>
  )
}

function StatPill({ label, count, color, dot }: { label: string; count: number; color: string; dot: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      <span className={`text-xs font-medium ${color}`}>{count}</span>
      <span className="text-xs hidden lg:block" style={{ color: 'rgb(var(--text-muted))' }}>{label}</span>
    </div>
  )
}
