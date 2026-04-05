import { NextRequest, NextResponse } from 'next/server'
import getDb from '@/lib/db'

export async function GET() {
  try {
    const db = getDb()
    const modules = db
      .prepare('SELECT * FROM modules ORDER BY position ASC, id ASC')
      .all() as any[]

    const submodules = db
      .prepare('SELECT * FROM submodules ORDER BY position ASC, id ASC')
      .all() as any[]

    const result = modules.map((m) => ({
      ...m,
      submodules: submodules.filter((s) => s.module_id === m.id),
    }))

    return NextResponse.json(result)
  } catch (error) {
    console.error('[GET /api/modules]', error)
    return NextResponse.json({ error: 'Failed to fetch modules' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, icon = '📋' } = body

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }

    const db = getDb()
    const maxPosition = db
      .prepare('SELECT COALESCE(MAX(position), -1) as max FROM modules')
      .get() as { max: number }

    const result = db
      .prepare('INSERT INTO modules (name, icon, position) VALUES (?, ?, ?)')
      .run(name.trim(), icon, maxPosition.max + 1)

    const module = db
      .prepare('SELECT * FROM modules WHERE id = ?')
      .get(result.lastInsertRowid)

    return NextResponse.json(module, { status: 201 })
  } catch (error) {
    console.error('[POST /api/modules]', error)
    return NextResponse.json({ error: 'Failed to create module' }, { status: 500 })
  }
}
