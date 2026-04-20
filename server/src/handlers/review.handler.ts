import type { FastifyInstance } from 'fastify'
import { getDb } from '../db/mysql.js'

function getWeekNo(date = new Date()) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const jan1 = new Date(d.getFullYear(), 0, 1)
  const days = Math.floor((d.getTime() - jan1.getTime()) / 86400000)
  return {
    year: d.getFullYear(),
    week_no: Math.ceil((days + jan1.getDay() + 1) / 7),
  }
}

export async function reviewHandler(app: FastifyInstance) {
  // GET /weekly — 获取某人某周的周评价
  app.get<{ Querystring: { user_id?: string; date?: string } }>(
    '/weekly',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { id, type } = request.user as { id: number; type: string }
      const isAdmin = type === 'admin' || type === 'super_admin'
      const targetId = (isAdmin && request.query.user_id) ? Number(request.query.user_id) : id
      const { year, week_no } = getWeekNo(request.query.date ? new Date(request.query.date) : new Date())
      const db = getDb()
      const row = await db.prepare(
        'SELECT review, reviewed_by, reviewed_at FROM week_reviews WHERE user_id = ? AND year = ? AND week_no = ?'
      ).get(targetId, year, week_no)
      return { code: 0, message: 'ok', data: row || null }
    }
  )

  // PUT /weekly — 管理员提交/更新周评价（不依赖周计划）
  app.put<{ Body: { user_id: number; date: string; review: string } }>(
    '/weekly',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const { id: reviewedBy } = request.user as { id: number }
      const { user_id, date, review } = request.body
      if (!user_id || !date || !review?.trim()) {
        return reply.code(400).send({ code: 400, message: '参数不完整', data: null })
      }
      const { year, week_no } = getWeekNo(new Date(date))
      const db = getDb()
      await db.prepare(`
        INSERT INTO week_reviews (user_id, year, week_no, review, reviewed_by, reviewed_at)
        VALUES (?, ?, ?, ?, ?, datetime('now','localtime'))
        ON CONFLICT(user_id, year, week_no) DO UPDATE SET
          review = excluded.review,
          reviewed_by = excluded.reviewed_by,
          reviewed_at = excluded.reviewed_at
      `).run(user_id, year, week_no, review.trim(), reviewedBy)
      return { code: 0, message: '评价已保存', data: null }
    }
  )

  // PUT /plans/:id/review — 负责人提交评价
  app.put<{ Params: { id: string }; Body: { review: string } }>(
    '/plans/:id/review',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const { id: adminId } = request.user as { id: number }
      const planId = request.params.id
      const { review } = request.body
      if (!review) {
        return reply.code(400).send({ code: 400, message: '评价内容不能为空', data: null })
      }
      const db = getDb()
      const result = await db.prepare(`
        UPDATE week_plans
        SET review = ?, reviewed_by = ?, reviewed_at = datetime('now','localtime')
        WHERE id = ?
      `).run(review, adminId, planId)
      if (result.changes === 0) {
        return reply.code(404).send({ code: 404, message: '计划不存在', data: null })
      }
      const plan = await db.prepare('SELECT * FROM week_plans WHERE id = ?').get(planId)
      return { code: 0, message: 'ok', data: plan }
    }
  )
}
