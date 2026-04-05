import getDb from '@/lib/db'
import type { ModuleWithSubmodules } from '@/lib/types'
import Sidebar from '@/components/Sidebar'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const db = getDb()

  const modules = db
    .prepare('SELECT * FROM modules ORDER BY position ASC, id ASC')
    .all() as any[]

  const submodules = db
    .prepare('SELECT * FROM submodules ORDER BY position ASC, id ASC')
    .all() as any[]

  const modulesWithSubmodules: ModuleWithSubmodules[] = modules.map((m) => ({
    ...m,
    is_expanded: Boolean(m.is_expanded),
    submodules: submodules
      .filter((s) => s.module_id === m.id)
      .map((s) => ({ ...s, is_expanded: Boolean(s.is_expanded) })),
  }))

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: 'rgb(var(--bg-base))' }}>
      <Sidebar initialModules={modulesWithSubmodules} />
      <main className="flex-1 overflow-hidden flex flex-col min-w-0">
        {children}
      </main>
    </div>
  )
}
