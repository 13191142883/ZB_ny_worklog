/**
 * 初始化管理员账号
 * 用法: npx tsx scripts/seed-admin.ts [手机号] [密码] [姓名]
 */
import bcrypt from 'bcrypt'
import { getDb } from '../src/db/migrate.js'

const phone = process.argv[2] || '13900000000'
const password = process.argv[3] || 'admin123'
const name = process.argv[4] || '管理员'

const db = getDb()
const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone)

if (existing) {
  console.log(`手机号 ${phone} 已存在，更新为管理员`)
  db.prepare("UPDATE users SET type = 'admin', status = 'active' WHERE phone = ?").run(phone)
} else {
  const hashed = await bcrypt.hash(password, 10)
  db.prepare(
    "INSERT INTO users (name, phone, password, type, status) VALUES (?, ?, ?, 'admin', 'active')"
  ).run(name, phone, hashed)
  console.log(`管理员创建成功`)
}

console.log(`  手机号: ${phone}`)
console.log(`  密码: ${password}`)
console.log(`  姓名: ${name}`)
