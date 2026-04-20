import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'
import bcrypt from 'bcrypt'
import { CREATE_TABLES_SQL, SEED_PROMPTS_SQL } from './schema.js'

const DB_PATH = process.env.DB_PATH || './data/worklog.db'

let db: Database.Database

export function getDb(): Database.Database {
  if (!db) {
    const dir = path.dirname(DB_PATH)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    db = new Database(DB_PATH)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    db.exec(CREATE_TABLES_SQL)
    db.exec(SEED_PROMPTS_SQL)
    // 字段迁移：为旧数据库补加字段
    try { db.exec("ALTER TABLE projects ADD COLUMN region TEXT DEFAULT ''") } catch { /* 已存在则忽略 */ }
    try { db.exec("ALTER TABLE daily_logs ADD COLUMN work_type TEXT DEFAULT '项目'") } catch { /* 已存在则忽略 */ }
    try { db.exec("ALTER TABLE daily_logs ADD COLUMN admin_comment TEXT DEFAULT ''") } catch { /* 已存在则忽略 */ }
    try { db.exec("ALTER TABLE week_plans ADD COLUMN content TEXT DEFAULT ''") } catch { /* 已存在则忽略 */ }
    try { db.exec('ALTER TABLE week_plans ADD COLUMN summary TEXT') } catch { /* 已存在则忽略 */ }
    // 补种缺失的提示词
    db.prepare(`INSERT OR IGNORE INTO prompts (slug, name, description, system_prompt, variables) VALUES (
      'project_summary', '项目进展总结', '根据项目工作日志生成进展摘要',
      '你是项目进展分析助手。根据提供的项目工作日志，用3-5句话简要总结：\n1. 项目当前整体进展与完成情况\n2. 主要成果或关键里程碑\n3. 存在的问题或待解决事项\n\n输出纯文本，简洁专业，不要使用列表格式。',
      '[]'
    )`).run()
    // 自动创建超级管理员（如不存在）
    const superAdmin = db.prepare("SELECT id FROM users WHERE type = 'super_admin'").get()
    if (!superAdmin) {
      const hashed = bcrypt.hashSync('123321', 10)
      db.prepare(
        "INSERT OR IGNORE INTO users (name, phone, password, type, status) VALUES ('超级管理员', 'ibmzxf', ?, 'super_admin', 'active')"
      ).run(hashed)
    }
  }
  return db
}
