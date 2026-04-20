import type { FastifyInstance } from 'fastify'
import { getDb } from '../db/mysql.js'

function getWeekInfo(date = new Date()) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const dayOfWeek = d.getDay() || 7
  const monday = new Date(d)
  monday.setDate(d.getDate() - dayOfWeek + 1)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)

  // 用周一计算 weekNo，确保同一周内所有天（包括周日）得到同一周号
  const jan1 = new Date(monday.getFullYear(), 0, 1)
  const days = Math.floor((monday.getTime() - jan1.getTime()) / 86400000)
  const weekNo = Math.ceil((days + jan1.getDay() + 1) / 7)

  const fmt = (dt: Date) => dt.toISOString().slice(0, 10)
  return {
    year: monday.getFullYear(),
    weekNo,
    weekLabel: `${monday.getFullYear()}年第${weekNo}周`,
    dateRange: `${fmt(monday)} ~ ${fmt(sunday)}`,
  }
}

export async function planHandler(app: FastifyInstance) {
  // GET /current — 获取指定日期所在周的计划（含 items），默认本周
  app.get<{ Querystring: { date?: string; user_id?: string } }>(
    '/current',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { id: selfId, type } = request.user as { id: number; type: string }
      const isAdmin = type === 'admin' || type === 'super_admin'
      const id = (isAdmin && request.query.user_id) ? Number(request.query.user_id) : selfId
      const refDate = request.query.date ? new Date(request.query.date) : new Date()
      const { year, weekNo } = getWeekInfo(refDate)
      const db = getDb()
      const plan = await db.prepare(
        'SELECT * FROM week_plans WHERE user_id = ? AND year = ? AND week_no = ?'
      ).get(id, year, weekNo) as { id: number } | undefined

      if (!plan) {
        return { code: 0, message: 'ok', data: null }
      }
      const items = await db.prepare(
        'SELECT * FROM plan_items WHERE plan_id = ? ORDER BY sort_order'
      ).all(plan.id)
      return { code: 0, message: 'ok', data: { ...plan, items } }
    }
  )

  // POST / — 创建周计划
  app.post<{ Body: { content?: string; date?: string; items?: { project_id: number; tasks: string[]; done?: string[] }[] } }>(
    '/',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id } = request.user as { id: number }
      const { content = '', items = [], date } = request.body
      const { year, weekNo, weekLabel, dateRange } = getWeekInfo(date ? new Date(date) : undefined)
      const db = getDb()

      const existing = await db.prepare(
        'SELECT id FROM week_plans WHERE user_id = ? AND year = ? AND week_no = ?'
      ).get(id, year, weekNo) as { id: number } | undefined

      const insertItem = await db.prepare(
        'INSERT INTO plan_items (plan_id, project_id, tasks, done, sort_order) VALUES (?, ?, ?, ?, ?)'
      )

      let planId: number
      if (existing) {
        // 已存在则直接 upsert（避免前端竞态导致的 409）
        planId = existing.id
        if (content !== undefined) {
          await db.prepare('UPDATE week_plans SET content = ? WHERE id = ?').run(content, planId)
        }
        if (items.length) {
          await db.transaction(async () => {db.prepare('DELETE FROM plan_items WHERE plan_id = ?').run(planId)
            items.forEach((item, i) => {
              insertItem.run(planId, item.project_id, JSON.stringify(item.tasks), JSON.stringify(item.done || []), i)
            })
          })()
        }
      } else {
        const tx = await db.transaction(async () => {const result = await db.prepare(
            'INSERT INTO week_plans (user_id, week_no, year, week_label, date_range, content) VALUES (?, ?, ?, ?, ?, ?)'
          ).run(id, weekNo, year, weekLabel, dateRange, content)
          const pid = result.lastInsertRowid as number
          items.forEach((item, i) => {
            insertItem.run(pid, item.project_id, JSON.stringify(item.tasks), JSON.stringify(item.done || []), i)
          })
          return pid
        })
        planId = tx()
      }

      const plan = await db.prepare('SELECT * FROM week_plans WHERE id = ?').get(planId) as Record<string, unknown>
      const planItems = await db.prepare('SELECT * FROM plan_items WHERE plan_id = ? ORDER BY sort_order').all(planId)
      return { code: 0, message: 'ok', data: { ...plan, items: planItems } }
    }
  )

  // PUT /:id — 更新周计划
  app.put<{ Params: { id: string }; Body: { content?: string; summary?: string; items?: { id?: number; project_id: number; tasks: string[]; done?: string[] }[] } }>(
    '/:id',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id: userId } = request.user as { id: number }
      const planId = Number(request.params.id)
      const db = getDb()

      const plan = await db.prepare('SELECT * FROM week_plans WHERE id = ? AND user_id = ?').get(planId, userId) as { id: number } | undefined
      if (!plan) {
        return reply.code(404).send({ code: 404, message: '计划不存在', data: null })
      }

      if (request.body.content !== undefined) {
        await db.prepare('UPDATE week_plans SET content = ? WHERE id = ?').run(request.body.content, planId)
      }
      if (request.body.summary !== undefined) {
        await db.prepare('UPDATE week_plans SET summary = ? WHERE id = ?').run(request.body.summary, planId)
      }

      if (request.body.items) {
        const deleteItems = await db.prepare('DELETE FROM plan_items WHERE plan_id = ?')
        const insertItem = await db.prepare(
          'INSERT INTO plan_items (plan_id, project_id, tasks, done, sort_order) VALUES (?, ?, ?, ?, ?)'
        )
        await db.transaction(async () => {deleteItems.run(planId)
          request.body.items!.forEach((item, i) => {
            insertItem.run(planId, item.project_id, JSON.stringify(item.tasks), JSON.stringify(item.done || []), i)
          })
        })()
      }

      const updated = await db.prepare('SELECT * FROM week_plans WHERE id = ?').get(planId) as Record<string, unknown>
      const items = await db.prepare('SELECT * FROM plan_items WHERE plan_id = ? ORDER BY sort_order').all(planId)
      return { code: 0, message: 'ok', data: { ...updated, items } }
    }
  )

  // GET /history — 历史周计划列表
  app.get<{ Querystring: { user_id?: string } }>(
    '/history',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { id, type } = request.user as { id: number; type: string }
      const targetUser = ((type === 'admin' || type === 'super_admin') && request.query.user_id) ? request.query.user_id : id
      const db = getDb()
      const plans = await db.prepare(
        'SELECT * FROM week_plans WHERE user_id = ? ORDER BY year DESC, week_no DESC LIMIT 20'
      ).all(targetUser)
      return { code: 0, message: 'ok', data: plans }
    }
  )
}
