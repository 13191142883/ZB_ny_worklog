import type { FastifyInstance } from 'fastify'
import { getDb } from '../db/mysql.js'

export async function adminHandler(app: FastifyInstance) {
  // GET /overview — 管理端概览数据（热力图 + 异常提醒）
  app.get<{ Querystring: { days?: string; start?: string; end?: string } }>(
    '/overview',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const db = getDb()

      // 获取所有活跃成员
      const members = await db.prepare(
        "SELECT id, name FROM users WHERE status = 'active' AND type = 'member' ORDER BY id"
      ).all() as { id: number; name: string }[]

      // 计算日期范围
      const dates: string[] = []
      const today = new Date()
      if (request.query.start && request.query.end) {
        const s = new Date(request.query.start)
        const e = new Date(request.query.end)
        for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
          dates.push(d.toISOString().slice(0, 10))
        }
      } else {
        const days = Number(request.query.days) || 8
        for (let i = days - 1; i >= 0; i--) {
          const d = new Date(today)
          d.setDate(today.getDate() - i)
          dates.push(d.toISOString().slice(0, 10))
        }
      }

      // 查询每人每天工时
      const heatmap: Record<number, Record<string, number>> = {}
      for (const m of members) {
        heatmap[m.id] = {}
        const logs = await db.prepare(`
          SELECT log_date, SUM(hours) AS total
          FROM daily_logs
          WHERE user_id = ? AND log_date IN (${dates.map(() => '?').join(',')})
          GROUP BY log_date
        `).all(m.id, ...dates) as { log_date: string; total: number }[]
        for (const l of logs) {
          heatmap[m.id][l.log_date] = l.total
        }
      }

      // 异常提醒（周末不报未提交）
      const todayStr = today.toISOString().slice(0, 10)
      const todayDayOfWeek = today.getDay() // 0=周日, 6=周六
      const isWorkday = todayDayOfWeek >= 1 && todayDayOfWeek <= 5
      const alerts: { userId: number; name: string; type: string }[] = []

      if (isWorkday) {
        for (const m of members) {
          if (!heatmap[m.id][todayStr]) {
            alerts.push({ userId: m.id, name: m.name, type: '今日未提交日志' })
          }
        }
      }

      // 本周完成率（只算工作日）
      const dayOfWeek = today.getDay() || 7
      const monday = new Date(today)
      monday.setDate(today.getDate() - dayOfWeek + 1)
      const workDaysSoFar = Math.min(dayOfWeek, 5) // 周一到当天，最多5个工作日

      if (workDaysSoFar > 0) {
        for (const m of members) {
          const weekDays = await db.prepare(`
            SELECT COUNT(DISTINCT log_date) AS cnt
            FROM daily_logs
            WHERE user_id = ? AND log_date >= ? AND log_date <= ?
          `).get(m.id, monday.toISOString().slice(0, 10), todayStr) as { cnt: number }
          const rate = weekDays.cnt / workDaysSoFar
          if (rate < 0.5) {
            alerts.push({ userId: m.id, name: m.name, type: `本周完成率${Math.round(rate * 100)}%` })
          }
        }
      }

      return {
        code: 0,
        message: 'ok',
        data: {
          dates,
          members: members.map(m => ({ id: m.id, name: m.name })),
          heatmap,
          alerts,
        },
      }
    }
  )

  // GET /team-stats — 团队成员本周统计
  app.get(
    '/team-stats',
    { preHandler: [app.requireAdmin] },
    async () => {
      const db = getDb()
      const today = new Date()
      const dayOfWeek = today.getDay() || 7
      const monday = new Date(today)
      monday.setDate(today.getDate() - dayOfWeek + 1)
      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      const start = monday.toISOString().slice(0, 10)
      const end = sunday.toISOString().slice(0, 10)
      const todayStr = today.toISOString().slice(0, 10)

      const members = await db.prepare(
        "SELECT id, name, dept FROM users WHERE status = 'active' AND type = 'member' ORDER BY id"
      ).all() as { id: number; name: string; dept: string }[]

      const result = await Promise.all(members.map(async m => {
        const stats = await db.prepare(`
          SELECT COUNT(*) AS log_count, COALESCE(SUM(hours), 0) AS total_hours,
                 COUNT(DISTINCT project_id) AS project_count
          FROM daily_logs
          WHERE user_id = ? AND log_date BETWEEN ? AND ?
        `).get(m.id, start, end) as { log_count: number; total_hours: number; project_count: number }

        const todayLog = await db.prepare(
          'SELECT COUNT(*) AS cnt FROM daily_logs WHERE user_id = ? AND log_date = ?'
        ).get(m.id, todayStr) as { cnt: number }

        return {
          ...m,
          total_hours: stats.total_hours,
          log_count: stats.log_count,
          project_count: stats.project_count,
          has_today_log: todayLog.cnt > 0,
        }
      }))

      // 团队汇总（周末不算未交）
      const teamHours = result.reduce((s, m) => s + m.total_hours, 0)
      const todayIsWorkday = today.getDay() >= 1 && today.getDay() <= 5
      const noLogCount = todayIsWorkday ? result.filter(m => !m.has_today_log).length : 0

      return {
        code: 0,
        message: 'ok',
        data: {
          week_label: `第${Math.ceil(((today.getTime() - new Date(today.getFullYear(), 0, 1).getTime()) / 86400000 + new Date(today.getFullYear(), 0, 1).getDay() + 1) / 7)}周`,
          date_range: `${start.slice(5).replace('-', '.')} - ${end.slice(5).replace('-', '.')}`,
          member_count: members.length,
          team_hours: teamHours,
          no_log_count: noLogCount,
          members: result,
        },
      }
    }
  )

  // GET /summary — 区间统计（工时排名 + 项目分布）
  app.get<{ Querystring: { start: string; end: string } }>(
    '/summary',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const { start, end } = request.query
      const db = getDb()

      // 成员工时排名
      const memberRanking = await db.prepare(`
        SELECT u.id, u.name, COALESCE(SUM(l.hours), 0) AS total_hours,
               COUNT(l.id) AS log_count, COUNT(DISTINCT l.project_id) AS project_count
        FROM users u
        LEFT JOIN daily_logs l ON l.user_id = u.id AND l.log_date BETWEEN ? AND ?
        WHERE u.status = 'active' AND u.type = 'member'
        GROUP BY u.id
        ORDER BY total_hours DESC
      `).all(start, end) as any[]

      // 项目工时分布
      const projectDist = await db.prepare(`
        SELECT p.id, p.name, p.color, COALESCE(SUM(l.hours), 0) AS total_hours,
               COUNT(DISTINCT l.user_id) AS member_count
        FROM daily_logs l
        JOIN projects p ON p.id = l.project_id
        WHERE l.log_date BETWEEN ? AND ? AND p.status != '已归档'
        GROUP BY p.id
        ORDER BY total_hours DESC
        LIMIT 15
      `).all(start, end) as any[]

      const totalHours = memberRanking.reduce((s: number, m: any) => s + m.total_hours, 0)

      return {
        code: 0, message: 'ok',
        data: { start, end, total_hours: totalHours, member_ranking: memberRanking, project_distribution: projectDist },
      }
    }
  )

  // GET /daily-logs — 某天所有人的日志（按人分组）
  app.get<{ Querystring: { date?: string } }>(
    '/daily-logs',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const db = getDb()
      const date = request.query.date || new Date().toISOString().slice(0, 10)

      const members = await db.prepare(
        "SELECT id, name FROM users WHERE status = 'active' AND type = 'member' ORDER BY id"
      ).all() as { id: number; name: string }[]

      const result = await Promise.all(members.map(async m => {
        const logs = await db.prepare(`
          SELECT l.*, p.name AS project_name
          FROM daily_logs l
          LEFT JOIN projects p ON p.id = l.project_id
          WHERE l.user_id = ? AND l.log_date = ?
          ORDER BY l.created_at
        `).all(m.id, date) as any[]

        const totalHours = logs.reduce((s: number, l: any) => s + (l.hours || 0), 0)
        return { ...m, logs, total_hours: totalHours, log_count: logs.length }
      }))

      return { code: 0, message: 'ok', data: { date, members: result } }
    }
  )

  // GET /project-detail/:id — 项目协作详情（所有人日志时间线 + 统计）
  app.get<{ Params: { id: string }; Querystring: { start?: string; end?: string } }>(
    '/project-detail/:id',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const db = getDb()
      const projectId = request.params.id

      const project = await db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any
      if (!project) return { code: 404, message: '项目不存在', data: null }

      let dateFilter = ''
      const params: unknown[] = [projectId]
      if (request.query.start && request.query.end) {
        dateFilter = 'AND l.log_date BETWEEN ? AND ?'
        params.push(request.query.start, request.query.end)
      }

      // 日志时间线（按日期倒序）
      const logs = await db.prepare(`
        SELECT l.*, u.name AS user_name
        FROM daily_logs l
        JOIN users u ON u.id = l.user_id
        WHERE l.project_id = ? ${dateFilter}
        ORDER BY l.log_date DESC, l.created_at DESC
      `).all(...params) as any[]

      // 按日期分组
      const byDate: Record<string, any[]> = {}
      for (const log of logs) {
        if (!byDate[log.log_date]) byDate[log.log_date] = []
        byDate[log.log_date].push(log)
      }

      // 参与人统计
      const memberStats = await db.prepare(`
        SELECT u.name, COUNT(*) AS log_count, SUM(l.hours) AS total_hours
        FROM daily_logs l
        JOIN users u ON u.id = l.user_id
        WHERE l.project_id = ? ${dateFilter}
        GROUP BY l.user_id
        ORDER BY total_hours DESC
      `).all(...params) as any[]

      const totalHours = memberStats.reduce((s: number, m: any) => s + m.total_hours, 0)

      return {
        code: 0,
        message: 'ok',
        data: {
          project,
          total_hours: totalHours,
          member_count: memberStats.length,
          member_stats: memberStats,
          timeline: byDate,
          log_count: logs.length,
        },
      }
    }
  )
}
