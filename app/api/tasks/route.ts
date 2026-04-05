import { NextRequest, NextResponse } from 'next/server'
import getDb from '@/lib/db'

const VALID_STATUSES = ['top_priority', 'in_progress', 'next_up', 'done']

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const submoduleId = searchParams.get('submodule_id')

    const db = getDb()
    let tasks

    if (submoduleId) {
      const sid = parseInt(submoduleId, 10)
      if (isNaN(sid)) return NextResponse.json({ error: 'Invalid submodule_id' }, { status: 400 })
      tasks = db
        .prepare('SELECT * FROM tasks WHERE submodule_id = ? ORDER BY status, position ASC, id ASC')
        .all(sid)
    } else {
      tasks = db
        .prepare('SELECT * FROM tasks ORDER BY submodule_id, status, position ASC, id ASC')
        .all()
    }

    return NextResponse.json(tasks)
  } catch (error) {
    console.error('[GET /api/tasks]', error)
    return NextResponse.json({ error: 'Failed to fetch tasks' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { submodule_id, title, status = 'next_up', note = null, position } = body

    if (!submodule_id || typeof submodule_id !== 'number') {
      return NextResponse.json({ error: 'submodule_id is required' }, { status: 400 })
    }
    if (!title || typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ error: 'title is required' }, { status: 400 })
    }
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }

    const db = getDb()

    const submoduleExists = db
      .prepare('SELECT id FROM submodules WHERE id = ?')
      .get(submodule_id)
    if (!submoduleExists) {
      return NextResponse.json({ error: 'Submodule not found' }, { status: 404 })
    }

    const maxPosition =
      position ??
      (
        db
          .prepare(
            'SELECT COALESCE(MAX(position), -1) as max FROM tasks WHERE submodule_id = ? AND status = ?'
          )
          .get(submodule_id, status) as { max: number }
      ).max + 1

    const completedAt = status === 'done' ? new Date().toISOString() : null

    const result = db
      .prepare(
        'INSERT INTO tasks (submodule_id, title, note, status, position, completed_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(submodule_id, title.trim(), note, status, maxPosition, completedAt)

    const task = db
      .prepare('SELECT * FROM tasks WHERE id = ?')
      .get(result.lastInsertRowid)

    return NextResponse.json(task, { status: 201 })
  } catch (error) {
    console.error('[POST /api/tasks]', error)
    return NextResponse.json({ error: 'Failed to create task' }, { status: 500 })
  }
}
