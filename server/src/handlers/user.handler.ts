import type { FastifyInstance } from 'fastify'
import bcrypt from 'bcrypt'
import { getDb } from '../db/mysql.js'

export async function userHandler(app: FastifyInstance) {
  // GET / — 用户列表（管理员）
  app.get<{ Querystring: { status?: string } }>(
    '/',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { status } = request.query
      const db = getDb()
      let sql = "SELECT id, name, phone, dept, type, status, created_at, updated_at FROM users WHERE type != 'super_admin'"
      const params: string[] = []
      if (status) {
        sql += ' AND status = ?'
        params.push(status)
      }
      sql += ' ORDER BY created_at DESC'
      const users = await db.prepare(sql).all(...params)
      return { code: 0, message: 'ok', data: users }
    }
  )

  // PUT /:id/approve — 审批通过
  app.put<{ Params: { id: string } }>(
    '/:id/approve',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const result = await db.prepare(
        "UPDATE users SET status = 'active', updated_at = datetime('now','localtime') WHERE id = ? AND status = 'pending'"
      ).run(request.params.id)
      if (result.changes === 0) {
        return reply.code(404).send({ code: 404, message: '用户不存在或已审批', data: null })
      }
      return { code: 0, message: '审批通过', data: null }
    }
  )

  // PUT /:id/reject — 拒绝
  app.put<{ Params: { id: string } }>(
    '/:id/reject',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const result = await db.prepare(
        "UPDATE users SET status = 'inactive', updated_at = datetime('now','localtime') WHERE id = ? AND status = 'pending'"
      ).run(request.params.id)
      if (result.changes === 0) {
        return reply.code(404).send({ code: 404, message: '用户不存在或已处理', data: null })
      }
      return { code: 0, message: '已拒绝', data: null }
    }
  )

  // PUT /:id/toggle — 启用/停用
  app.put<{ Params: { id: string }; Body: { status: 'active' | 'inactive' } }>(
    '/:id/toggle',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const { status } = request.body
      const db = getDb()
      await db.prepare(
        "UPDATE users SET status = ?, updated_at = datetime('now','localtime') WHERE id = ?"
      ).run(status, request.params.id)
      return { code: 0, message: 'ok', data: null }
    }
  )

  // PUT /:id/password — 超级管理员修改任意用户密码
  app.put<{ Params: { id: string }; Body: { new_password: string } }>(
    '/:id/password',
    { preHandler: [app.requireSuperAdmin] },
    async (request, reply) => {
      const { new_password } = request.body
      if (!new_password || new_password.length < 6) {
        return reply.code(400).send({ code: 400, message: '新密码不能少于6位', data: null })
      }
      const hashed = await bcrypt.hash(new_password, 10)
      const db = getDb()
      const result = await db.prepare(
        "UPDATE users SET password = ?, updated_at = datetime('now','localtime') WHERE id = ?"
      ).run(hashed, request.params.id)
      if (result.changes === 0) {
        return reply.code(404).send({ code: 404, message: '用户不存在', data: null })
      }
      return { code: 0, message: '密码已修改', data: null }
    }
  )

  // PUT /:id/type — 超级管理员切换用户角色（member ↔ admin）
  app.put<{ Params: { id: string }; Body: { type: 'member' | 'admin' } }>(
    '/:id/type',
    { preHandler: [app.requireSuperAdmin] },
    async (request, reply) => {
      const { type } = request.body
      if (type !== 'member' && type !== 'admin') {
        return reply.code(400).send({ code: 400, message: '无效的角色类型', data: null })
      }
      const db = getDb()
      // 不允许修改 super_admin 的角色
      const target = await db.prepare('SELECT type FROM users WHERE id = ?').get(request.params.id) as { type: string } | undefined
      if (!target) {
        return reply.code(404).send({ code: 404, message: '用户不存在', data: null })
      }
      if (target.type === 'super_admin') {
        return reply.code(403).send({ code: 403, message: '不能修改超级管理员角色', data: null })
      }
      await db.prepare(
        "UPDATE users SET type = ?, updated_at = datetime('now','localtime') WHERE id = ?"
      ).run(type, request.params.id)
      return { code: 0, message: 'ok', data: null }
    }
  )
}
