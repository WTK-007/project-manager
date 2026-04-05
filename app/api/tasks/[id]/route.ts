import { NextRequest, NextResponse } from 'next/server'
import getDb from '@/lib/db'

interface Params {
  params: { id: string }
}

const VALID_STATUSES = ['top_priority', 'in_progress', 'next_up', 'done']

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const db = getDb()
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id)

    if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

    return NextResponse.json(task)
  } catch (error) {
    console.error('[GET /api/tasks/:id]', error)
    return NextResponse.json({ error: 'Failed to fetch task' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const body = await request.json()
    const db = getDb()

    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as any
    if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

    const allowedFields = ['title', 'note', 'status', 'position']
    const updates: string[] = []
    const values: any[] = []

    for (const field of allowedFields) {
      if (field in body) {
        if (field === 'title' && (!body[field] || typeof body[field] !== 'string')) {
          return NextResponse.json({ error: 'title must be a non-empty string' }, { status: 400 })
        }
        if (field === 'status' && !VALID_STATUSES.includes(body[field])) {
          return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
        }
        updates.push(`${field} = ?`)
        values.push(body[field])
      }
    }

    // Auto-set completed_at when status changes to 'done'
    if ('status' in body) {
      if (body.status === 'done' && existing.status !== 'done') {
        updates.push('completed_at = ?')
        values.push(new Date().toISOString())
      } else if (body.status !== 'done' && existing.status === 'done') {
        updates.push('completed_at = ?')
        values.push(null)
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    values.push(id)
    db.prepare(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`).run(...values)

    const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id)
    return NextResponse.json(updated)
  } catch (error) {
    console.error('[PATCH /api/tasks/:id]', error)
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const db = getDb()
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id)
    if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

    db.prepare('DELETE FROM tasks WHERE id = ?').run(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/tasks/:id]', error)
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 })
  }
}
