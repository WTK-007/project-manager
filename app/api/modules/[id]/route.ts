import { NextRequest, NextResponse } from 'next/server'
import getDb from '@/lib/db'

interface Params {
  params: { id: string }
}

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const db = getDb()
    const module = db.prepare('SELECT * FROM modules WHERE id = ?').get(id)

    if (!module) return NextResponse.json({ error: 'Module not found' }, { status: 404 })

    return NextResponse.json(module)
  } catch (error) {
    console.error('[GET /api/modules/:id]', error)
    return NextResponse.json({ error: 'Failed to fetch module' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const body = await request.json()
    const db = getDb()

    const existing = db.prepare('SELECT * FROM modules WHERE id = ?').get(id)
    if (!existing) return NextResponse.json({ error: 'Module not found' }, { status: 404 })

    const allowedFields = ['name', 'icon', 'position']
    const updates: string[] = []
    const values: any[] = []

    for (const field of allowedFields) {
      if (field in body) {
        if (field === 'name' && (!body[field] || typeof body[field] !== 'string')) {
          return NextResponse.json({ error: 'name must be a non-empty string' }, { status: 400 })
        }
        updates.push(`${field} = ?`)
        values.push(body[field])
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    values.push(id)
    db.prepare(`UPDATE modules SET ${updates.join(', ')} WHERE id = ?`).run(...values)

    const updated = db.prepare('SELECT * FROM modules WHERE id = ?').get(id)
    return NextResponse.json(updated)
  } catch (error) {
    console.error('[PATCH /api/modules/:id]', error)
    return NextResponse.json({ error: 'Failed to update module' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const db = getDb()
    const existing = db.prepare('SELECT * FROM modules WHERE id = ?').get(id)
    if (!existing) return NextResponse.json({ error: 'Module not found' }, { status: 404 })

    db.prepare('DELETE FROM modules WHERE id = ?').run(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/modules/:id]', error)
    return NextResponse.json({ error: 'Failed to delete module' }, { status: 500 })
  }
}
