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
    const submodule = db.prepare('SELECT * FROM submodules WHERE id = ?').get(id)

    if (!submodule) return NextResponse.json({ error: 'Submodule not found' }, { status: 404 })

    return NextResponse.json(submodule)
  } catch (error) {
    console.error('[GET /api/submodules/:id]', error)
    return NextResponse.json({ error: 'Failed to fetch submodule' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const body = await request.json()
    const db = getDb()

    const existing = db.prepare('SELECT * FROM submodules WHERE id = ?').get(id)
    if (!existing) return NextResponse.json({ error: 'Submodule not found' }, { status: 404 })

    const allowedFields = ['name', 'position', 'is_expanded', 'column_names']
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
    db.prepare(`UPDATE submodules SET ${updates.join(', ')} WHERE id = ?`).run(...values)

    const updated = db.prepare('SELECT * FROM submodules WHERE id = ?').get(id)
    return NextResponse.json(updated)
  } catch (error) {
    console.error('[PATCH /api/submodules/:id]', error)
    return NextResponse.json({ error: 'Failed to update submodule' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const db = getDb()
    const existing = db.prepare('SELECT * FROM submodules WHERE id = ?').get(id)
    if (!existing) return NextResponse.json({ error: 'Submodule not found' }, { status: 404 })

    db.prepare('DELETE FROM submodules WHERE id = ?').run(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/submodules/:id]', error)
    return NextResponse.json({ error: 'Failed to delete submodule' }, { status: 500 })
  }
}
