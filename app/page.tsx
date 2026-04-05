import { redirect } from 'next/navigation'
import getDb from '@/lib/db'

export default function RootPage() {
  const db = getDb()
  const firstSubmodule = db
    .prepare(
      `SELECT s.id FROM submodules s
       JOIN modules m ON s.module_id = m.id
       ORDER BY m.position ASC, s.position ASC
       LIMIT 1`
    )
    .get() as { id: number } | undefined

  if (firstSubmodule) {
    redirect(`/submodule/${firstSubmodule.id}`)
  }

  // If no submodules exist, redirect to a placeholder
  redirect('/submodule/1')
}
