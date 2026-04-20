import mysql, { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise'
import bcrypt from 'bcrypt'
import { CREATE_TABLES_SQL, SEED_PROMPTS_SQL } from './schema-mysql.js'

const DB_HOST = process.env.DB_HOST || 'localhost'
const DB_PORT = parseInt(process.env.DB_PORT || '3306')
const DB_USER = process.env.DB_USER || 'root'
const DB_PASSWORD = process.env.DB_PASSWORD || ''
const DB_NAME = process.env.DB_NAME || 'worklog'

let pool: Pool | null = null

export function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    })
  }
  return pool
}

export async function initDatabase(): Promise<void> {
  const tempConnection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD
  })
  await tempConnection.execute(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  await tempConnection.end()

  const db = getPool()

  // 逐个创建表
  const createTableStatements = CREATE_TABLES_SQL.split(';').filter(s => s.trim().startsWith('CREATE TABLE'))
  for (const stmt of createTableStatements) {
    if (stmt.trim()) {
      await db.execute(stmt + ';')
    }
  }

  // 单独执行索引创建 (MySQL 不支持 IF NOT EXISTS)
  try { await db.execute('CREATE INDEX idx_logs_user_date ON daily_logs(user_id, log_date)') } catch { }
  try { await db.execute('CREATE INDEX idx_logs_project ON daily_logs(project_id)') } catch { }

  // 种子数据
  const seedStatements = SEED_PROMPTS_SQL.split(';').filter(s => s.trim().startsWith('INSERT'))
  for (const stmt of seedStatements) {
    if (stmt.trim()) {
      await db.execute(stmt + ';')
    }
  }

  try { await db.execute("ALTER TABLE projects ADD COLUMN region TEXT DEFAULT ''") } catch { }
  try { await db.execute("ALTER TABLE daily_logs ADD COLUMN work_type TEXT DEFAULT '项目'") } catch { }
  try { await db.execute("ALTER TABLE daily_logs ADD COLUMN admin_comment TEXT DEFAULT ''") } catch { }
  try { await db.execute("ALTER TABLE week_plans ADD COLUMN content TEXT DEFAULT ''") } catch { }
  try { await db.execute("ALTER TABLE week_plans ADD COLUMN summary TEXT") } catch { }

  await db.execute(`INSERT IGNORE INTO prompts (slug, name, description, system_prompt, variables) VALUES (
    'project_summary', '项目进展总结', '根据项目工作日志生成进展摘要',
    '你是项目进展分析助手。根据提供的项目工作日志，用3-5句话简要总结：\\n1. 项目当前整体进展与完成情况\\n2. 主要成果或关键里程碑\\n3. 存在的问题或待解决事项\\n\\n输出纯文本，简洁专业，不要使用列表格式。',
    '[]'
  )`)

  const [rows] = await db.execute("SELECT id FROM users WHERE type = 'super_admin'")
  if ((rows as any[]).length === 0) {
    const hashed = bcrypt.hashSync('123321', 10)
    await db.execute(
      "INSERT IGNORE INTO users (name, phone, password, type, status) VALUES (?, ?, ?, 'super_admin', 'active')",
      ['超级管理员', 'ibmzxf', hashed]
    )
  }

  console.log('MySQL 数据库初始化完成')
}

// 兼容旧的同步调用风格，内部自动处理异步
class SyncLikeDb {
  private pool: Pool

  constructor(pool: Pool) {
    this.pool = pool
  }

  prepare(sql: string) {
    return {
      get: (...params: any[]) => {
        return this.pool.execute(sql, params).then(([rows]) => (rows as any[])[0] || null)
      },
      all: (...params: any[]) => {
        return this.pool.execute(sql, params).then(([rows]) => rows as any[])
      },
      run: (...params: any[]) => {
        return this.pool.execute(sql, params).then(([result]) => {
          const r = result as any
          return {
            lastInsertRowid: r.insertId,
            changes: r.affectedRows
          }
        })
      }
    }
  }

  exec(sql: string) {
    const statements = sql.split(';').filter(s => s.trim())
    return Promise.all(statements.map(stmt => stmt.trim() ? this.pool.execute(stmt) : Promise.resolve()))
  }

  transaction(fn: () => Promise<void>) {
    return (async () => {
      const conn = await this.pool.getConnection()
      await conn.beginTransaction()
      try {
        await fn()
        await conn.commit()
      } catch (e) {
        await conn.rollback()
        throw e
      } finally {
        conn.release()
      }
    })()
  }

  close() {
    if (pool) {
      pool.end()
      pool = null
    }
  }
}

let dbInstance: SyncLikeDb | null = null

export function getDb(): SyncLikeDb {
  if (!dbInstance) {
    dbInstance = new SyncLikeDb(getPool())
  }
  return dbInstance
}
