import { NextRequest, NextResponse } from 'next/server'
import getDb from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const moduleId = searchParams.get('module_id')

    const db = getDb()
    let submodules

    if (moduleId) {
      const mid = parseInt(moduleId, 10)
      if (isNaN(mid)) return NextResponse.json({ error: 'Invalid module_id' }, { status: 400 })
      submodules = db
        .prepare('SELECT * FROM submodules WHERE module_id = ? ORDER BY position ASC, id ASC')
        .all(mid)
    } else {
      submodules = db
        .prepare('SELECT * FROM submodules ORDER BY position ASC, id ASC')
        .all()
    }

    return NextResponse.json(submodules)
  } catch (error) {
    console.error('[GET /api/submodules]', error)
    return NextResponse.json({ error: 'Failed to fetch submodules' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { module_id, name } = body

    if (!module_id || typeof module_id !== 'number') {
      return NextResponse.json({ error: 'module_id is required' }, { status: 400 })
    }
    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }

    const db = getDb()

    const moduleExists = db.prepare('SELECT id FROM modules WHERE id = ?').get(module_id)
    if (!moduleExists) {
      return NextResponse.json({ error: 'Module not found' }, { status: 404 })
    }

    const maxPosition = db
      .prepare('SELECT COALESCE(MAX(position), -1) as max FROM submodules WHERE module_id = ?')
      .get(module_id) as { max: number }

    const result = db
      .prepare('INSERT INTO submodules (module_id, name, position) VALUES (?, ?, ?)')
      .run(module_id, name.trim(), maxPosition.max + 1)

    const submodule = db
      .prepare('SELECT * FROM submodules WHERE id = ?')
      .get(result.lastInsertRowid)

    return NextResponse.json(submodule, { status: 201 })
  } catch (error) {
    console.error('[POST /api/submodules]', error)
    return NextResponse.json({ error: 'Failed to create submodule' }, { status: 500 })
  }
}
