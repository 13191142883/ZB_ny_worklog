import type { FastifyInstance } from 'fastify'
import { getDb } from '../db/mysql.js'

export async function logHandler(app: FastifyInstance) {
  // GET / — 查询日志（支持 date, project_id, user_id 过滤）
  app.get<{ Querystring: { date?: string; project_id?: string; user_id?: string; start?: string; end?: string } }>(
    '/',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { date, project_id, user_id, start, end } = request.query
      const { id, type } = request.user as { id: number; type: string }
      const db = getDb()

      const conditions: string[] = []
      const params: unknown[] = []

      // 非管理员只能看自己的
      if (type !== 'admin' && !user_id) {
        conditions.push('user_id = ?')
        params.push(id)
      } else if (user_id) {
        conditions.push('user_id = ?')
        params.push(user_id)
      }

      if (date) {
        conditions.push('log_date = ?')
        params.push(date)
      }
      if (start && end) {
        conditions.push('log_date BETWEEN ? AND ?')
        params.push(start, end)
      }
      if (project_id) {
        conditions.push('project_id = ?')
        params.push(project_id)
      }

      const where = conditions.length ? 'WHERE ' + conditions.map(c => 'l.' + c).join(' AND ') : ''
      const logs = await db.prepare(`SELECT l.*, p.name AS project_name FROM daily_logs l LEFT JOIN projects p ON p.id = l.project_id ${where} ORDER BY l.log_date DESC, l.created_at DESC`).all(...params)
      return { code: 0, message: 'ok', data: logs }
    }
  )

  // POST / — 新建日志
  app.post<{ Body: { project_id?: number; work_type?: string; log_date: string; content: string; hours?: number; progress?: number; tags?: string; problem?: string; followup?: string } }>(
    '/',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id } = request.user as { id: number }
      const { project_id, work_type, log_date, content, hours, progress, tags, problem, followup } = request.body
      if (!content || !log_date) {
        return reply.code(400).send({ code: 400, message: '日期和内容不能为空', data: null })
      }
      const db = getDb()
      const result = await db.prepare(`
        INSERT INTO daily_logs (user_id, project_id, work_type, log_date, content, hours, progress, tags, problem, followup)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, project_id ?? null, work_type ?? '项目', log_date, content, hours ?? 4, progress ?? null, tags ?? '[]', problem ?? '', followup ?? '')
      const log = await db.prepare('SELECT * FROM daily_logs WHERE id = ?').get(result.lastInsertRowid)
      return { code: 0, message: 'ok', data: log }
    }
  )

  // PUT /:id — 更新日志
  app.put<{ Params: { id: string }; Body: Record<string, unknown> }>(
    '/:id',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id: userId } = request.user as { id: number }
      const db = getDb()
      const existing = await db.prepare('SELECT * FROM daily_logs WHERE id = ?').get(request.params.id) as { user_id: number } | undefined
      if (!existing) {
        return reply.code(404).send({ code: 404, message: '日志不存在', data: null })
      }
      if (existing.user_id !== userId) {
        return reply.code(403).send({ code: 403, message: '只能修改自己的日志', data: null })
      }

      const allowedFields = ['project_id', 'work_type', 'log_date', 'content', 'hours', 'progress', 'tags', 'problem', 'followup']
      const fields: string[] = []
      const values: unknown[] = []
      for (const key of allowedFields) {
        if (key in request.body) {
          fields.push(`${key} = ?`)
          values.push(request.body[key])
        }
      }
      if (fields.length) {
        fields.push("updated_at = datetime('now','localtime')")
        values.push(request.params.id)
        await db.prepare(`UPDATE daily_logs SET ${fields.join(', ')} WHERE id = ?`).run(...values)
      }
      const log = await db.prepare('SELECT * FROM daily_logs WHERE id = ?').get(request.params.id)
      return { code: 0, message: 'ok', data: log }
    }
  )

  // DELETE /:id
  app.delete<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id: userId, type } = request.user as { id: number; type: string }
      const db = getDb()
      const existing = await db.prepare('SELECT user_id FROM daily_logs WHERE id = ?').get(request.params.id) as { user_id: number } | undefined
      if (!existing) {
        return reply.code(404).send({ code: 404, message: '日志不存在', data: null })
      }
      if (existing.user_id !== userId && type !== 'admin') {
        return reply.code(403).send({ code: 403, message: '只能删除自己的日志', data: null })
      }
      await db.prepare('DELETE FROM daily_logs WHERE id = ?').run(request.params.id)
      return { code: 0, message: '已删除', data: null }
    }
  )

  // PUT /:id/comment — 管理员评价单条日志
  app.put<{ Params: { id: string }; Body: { comment: string } }>(
    '/:id/comment',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const result = await db.prepare('UPDATE daily_logs SET admin_comment = ? WHERE id = ?').run(request.body.comment, request.params.id)
      if (result.changes === 0) {
        return reply.code(404).send({ code: 404, message: '日志不存在', data: null })
      }
      return { code: 0, message: 'ok', data: null }
    }
  )

  // GET /stats — 统计汇总
  app.get<{ Querystring: { user_id?: string; start?: string; end?: string } }>(
    '/stats',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { user_id, start, end } = request.query
      const { id, type } = request.user as { id: number; type: string }
      const targetUser = ((type === 'admin' || type === 'super_admin') && user_id) ? user_id : id
      const db = getDb()

      const conditions = ['user_id = ?']
      const params: unknown[] = [targetUser]
      if (start && end) {
        conditions.push('log_date BETWEEN ? AND ?')
        params.push(start, end)
      }
      const where = 'WHERE ' + conditions.join(' AND ')

      const stats = await db.prepare(`
        SELECT
          COUNT(*) AS log_count,
          COALESCE(SUM(hours), 0) AS total_hours,
          COUNT(DISTINCT log_date) AS active_days,
          COUNT(DISTINCT project_id) AS project_count
        FROM daily_logs ${where}
      `).get(...params)

      return { code: 0, message: 'ok', data: stats }
    }
  )

  // GET /dates — 返回有日志的日期列表（用于日历小点）
  app.get<{ Querystring: { start: string; end: string } }>(
    '/dates',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { start, end } = request.query
      const { id } = request.user as { id: number }
      const db = getDb()
      const rows = await db.prepare(
        `SELECT DISTINCT log_date FROM daily_logs WHERE user_id = ? AND log_date BETWEEN ? AND ? ORDER BY log_date`
      ).all(id, start, end) as { log_date: string }[]
      return { code: 0, message: 'ok', data: rows.map(r => r.log_date) }
    }
  )
}
