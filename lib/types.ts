export type TaskStatus = 'top_priority' | 'in_progress' | 'next_up' | 'done'

export interface Module {
  id: number
  name: string
  icon: string
  position: number
  created_at: string
}

export interface Submodule {
  id: number
  module_id: number
  name: string
  position: number
  is_expanded: boolean
  column_names?: string | null
  created_at: string
}

export interface Task {
  id: number
  submodule_id: number
  title: string
  note: string | null
  status: TaskStatus
  position: number
  completed_at: string | null
  created_at: string
}

export interface ModuleWithSubmodules extends Module {
  submodules: Submodule[]
}

export interface KanbanColumn {
  id: TaskStatus
  label: string
  emoji: string
  color: string
  tasks: Task[]
}

export type StatusConfig = {
  label: string
  emoji: string
  /** CSS variable prefix: 'top' | 'prog' | 'next' | 'done' */
  cssKey: string
}

export const STATUS_CONFIG: Record<TaskStatus, StatusConfig> = {
  top_priority: { label: '任务列表', emoji: '🔴', cssKey: 'top' },
  in_progress: { label: '进行中', emoji: '🔵', cssKey: 'prog' },
  next_up: { label: '下一步', emoji: '📋', cssKey: 'next' },
  done: { label: '已完成', emoji: '✅', cssKey: 'done' },
}

/** Return inline style for the given column token */
export function colVar(cssKey: string, token: string): string {
  return `var(--cl-${cssKey}-${token})`
}

export const STATUS_ORDER: TaskStatus[] = ['top_priority', 'in_progress', 'next_up', 'done']
