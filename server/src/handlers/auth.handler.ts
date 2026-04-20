import type { FastifyInstance } from 'fastify'
import bcrypt from 'bcrypt'
import { getDb } from '../db/mysql.js'

export async function authHandler(app: FastifyInstance) {
  // POST /register
  app.post<{ Body: { name: string; phone: string; password: string; dept?: string } }>(
    '/register',
    async (request, reply) => {
      const { name, phone, password, dept } = request.body
      if (!name || !phone || !password) {
        return reply.code(400).send({ code: 400, message: '姓名、手机号、密码不能为空', data: null })
      }
      const db = getDb()
      const existing = await db.prepare('SELECT id FROM users WHERE phone = ?').get(phone)
      if (existing) {
        return reply.code(409).send({ code: 409, message: '该手机号已注册', data: null })
      }
      const hashed = await bcrypt.hash(password, 10)
      const result = await db.prepare(
        'INSERT INTO users (name, phone, password, dept) VALUES (?, ?, ?, ?)'
      ).run(name, phone, hashed, dept || '能源事业部')
      return { code: 0, message: '注册成功，请等待管理员审批', data: { id: result.lastInsertRowid } }
    }
  )

  // POST /login
  app.post<{ Body: { phone: string; password: string } }>(
    '/login',
    async (request, reply) => {
      const { phone, password } = request.body
      if (!phone || !password) {
        return reply.code(400).send({ code: 400, message: '手机号和密码不能为空', data: null })
      }
      const db = getDb()
      const user = await db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Record<string, unknown> | undefined
      if (!user) {
        return reply.code(401).send({ code: 401, message: '手机号或密码错误', data: null })
      }
      if (user.status !== 'active') {
        return reply.code(403).send({ code: 403, message: '账号未激活，请等待管理员审批', data: null })
      }
      const valid = await bcrypt.compare(password, user.password as string)
      if (!valid) {
        return reply.code(401).send({ code: 401, message: '手机号或密码错误', data: null })
      }
      const { password: _, ...safeUser } = user
      const token = app.jwt.sign(
        { id: user.id as number, type: user.type as string },
        { expiresIn: '7d' }
      )
      return { code: 0, message: '登录成功', data: { token, user: safeUser } }
    }
  )

  // GET /me
  app.get(
    '/me',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { id } = request.user as { id: number }
      const db = getDb()
      const user = await db.prepare('SELECT id, name, phone, dept, type, status, created_at, updated_at FROM users WHERE id = ?').get(id)
      return { code: 0, message: 'ok', data: user }
    }
  )

  // POST /change-password
  app.post<{ Body: { old_password: string; new_password: string } }>(
    '/change-password',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { old_password, new_password } = request.body
      if (!old_password || !new_password) {
        return reply.code(400).send({ code: 400, message: '请填写原密码和新密码', data: null })
      }
      if (new_password.length < 6) {
        return reply.code(400).send({ code: 400, message: '新密码不能少于6位', data: null })
      }
      const { id } = request.user as { id: number }
      const db = getDb()
      const user = await db.prepare('SELECT password FROM users WHERE id = ?').get(id) as { password: string }
      const valid = await bcrypt.compare(old_password, user.password)
      if (!valid) {
        return reply.code(400).send({ code: 400, message: '原密码错误', data: null })
      }
      const hashed = await bcrypt.hash(new_password, 10)
      await db.prepare('UPDATE users SET password = ?, updated_at = datetime(\'now\',\'localtime\') WHERE id = ?').run(hashed, id)
      return { code: 0, message: '密码已修改', data: null }
    }
  )
}
