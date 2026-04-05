import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

const DB_DIR = path.join(process.cwd(), 'data')
const DB_PATH = path.join(DB_DIR, 'dashboard.db')

// Ensure the data directory exists
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true })
}

let _db: Database.Database | null = null

export function getDb(): Database.Database {
  if (_db) return _db

  _db = new Database(DB_PATH)
  _db.pragma('journal_mode = WAL')
  _db.pragma('foreign_keys = ON')

  initializeSchema(_db)

  return _db
}

function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT DEFAULT '📋',
      position INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS submodules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      position INTEGER DEFAULT 0,
      is_expanded BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      submodule_id INTEGER NOT NULL REFERENCES submodules(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      note TEXT,
      status TEXT NOT NULL CHECK(status IN ('top_priority','in_progress','next_up','done')),
      position INTEGER DEFAULT 0,
      completed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)

  // Migration: add column_names to submodules if missing
  try {
    db.exec(`ALTER TABLE submodules ADD COLUMN column_names TEXT DEFAULT NULL`)
  } catch (_) { /* column already exists */ }

  // Seed data only if tables are empty
  const moduleCount = (db.prepare('SELECT COUNT(*) as count FROM modules').get() as { count: number }).count

  if (moduleCount === 0) {
    seedData(db)
  }
}

function seedData(db: Database.Database): void {
  const insertModule = db.prepare(
    'INSERT INTO modules (name, icon, position) VALUES (?, ?, ?)'
  )
  const insertSubmodule = db.prepare(
    'INSERT INTO submodules (module_id, name, position) VALUES (?, ?, ?)'
  )
  const insertTask = db.prepare(
    'INSERT INTO tasks (submodule_id, title, status, position) VALUES (?, ?, ?, ?)'
  )

  const seedTransaction = db.transaction(() => {
    // Module 1: 需求篇
    const m1 = insertModule.run('需求篇', '📋', 0)
    const m1id = m1.lastInsertRowid as number

    const s1 = insertSubmodule.run(m1id, '用户调研', 0)
    const s1id = s1.lastInsertRowid as number
    insertTask.run(s1id, '制定调研问卷', 'in_progress', 0)
    insertTask.run(s1id, '竞争对手用户访谈', 'next_up', 1)
    insertTask.run(s1id, '分析海外用户痛点', 'top_priority', 0)

    const s2 = insertSubmodule.run(m1id, '竞品分析', 1)
    const s2id = s2.lastInsertRowid as number
    insertTask.run(s2id, '列出主要竞品清单', 'done', 0)
    insertTask.run(s2id, '功能矩阵对比', 'in_progress', 0)
    insertTask.run(s2id, '定价策略分析', 'next_up', 0)

    const s3 = insertSubmodule.run(m1id, '功能列表', 2)
    const s3id = s3.lastInsertRowid as number
    insertTask.run(s3id, '整理核心功能需求', 'top_priority', 0)
    insertTask.run(s3id, '功能优先级排序', 'next_up', 0)

    // Module 2: 技术篇
    const m2 = insertModule.run('技术篇', '⚙️', 1)
    const m2id = m2.lastInsertRowid as number

    const s4 = insertSubmodule.run(m2id, '架构设计', 0)
    const s4id = s4.lastInsertRowid as number
    insertTask.run(s4id, '技术选型评估', 'done', 0)
    insertTask.run(s4id, '系统架构图绘制', 'in_progress', 0)
    insertTask.run(s4id, '数据库 Schema 设计', 'next_up', 0)

    const s5 = insertSubmodule.run(m2id, '后端开发', 1)
    const s5id = s5.lastInsertRowid as number
    insertTask.run(s5id, '搭建 API 框架', 'in_progress', 0)
    insertTask.run(s5id, '用户认证模块', 'next_up', 0)
    insertTask.run(s5id, '核心业务逻辑开发', 'top_priority', 0)

    const s6 = insertSubmodule.run(m2id, '前端开发', 2)
    const s6id = s6.lastInsertRowid as number
    insertTask.run(s6id, '组件库搭建', 'done', 0)
    insertTask.run(s6id, '主界面开发', 'in_progress', 0)

    // Module 3: 流量篇
    const m3 = insertModule.run('流量篇', '📣', 2)
    const m3id = m3.lastInsertRowid as number

    const s7 = insertSubmodule.run(m3id, 'SEO', 0)
    const s7id = s7.lastInsertRowid as number
    insertTask.run(s7id, '关键词研究', 'done', 0)
    insertTask.run(s7id, '落地页 SEO 优化', 'in_progress', 0)
    insertTask.run(s7id, '外链建设计划', 'next_up', 0)

    const s8 = insertSubmodule.run(m3id, '社媒运营', 1)
    const s8id = s8.lastInsertRowid as number
    insertTask.run(s8id, '账号矩阵规划', 'top_priority', 0)
    insertTask.run(s8id, '内容日历制定', 'next_up', 0)

    const s9 = insertSubmodule.run(m3id, '广告投放', 2)
    const s9id = s9.lastInsertRowid as number
    insertTask.run(s9id, 'Google Ads 账户搭建', 'next_up', 0)
    insertTask.run(s9id, '广告素材制作', 'in_progress', 0)
    insertTask.run(s9id, 'A/B 测试方案', 'next_up', 1)
  })

  seedTransaction()
}

export default getDb
