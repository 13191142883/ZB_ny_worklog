import type { FastifyInstance } from 'fastify'
import { getDb } from '../db/mysql.js'

export async function projectHandler(app: FastifyInstance) {
  // GET / — 我参与过的项目（只返回当前用户有日志记录的项目，按使用频率排序）
  app.get(
    '/',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { id } = request.user as { id: number }
      const db = getDb()
      const projects = await db.prepare(`
        SELECT p.*, COUNT(l.id) AS use_count
        FROM projects p
        JOIN daily_logs l ON l.project_id = p.id AND l.user_id = ?
        WHERE p.status != '已归档'
        GROUP BY p.id
        ORDER BY use_count DESC, p.created_at DESC
      `).all(id)
      return { code: 0, message: 'ok', data: projects }
    }
  )

  // GET /all — 所有可用项目（用于选择器）；普通用户只看有成员配置时自己在内的项目
  app.get<{ Querystring: { include_archived?: string } }>(
    '/all',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { id, type } = request.user as { id: number; type: string }
      const db = getDb()
      if (type === 'admin') {
        const includeArchived = request.query.include_archived === '1'
        const sql = includeArchived
          ? `SELECT * FROM projects ORDER BY status DESC, category, region, name`
          : `SELECT * FROM projects WHERE status != '已归档' ORDER BY category, region, name`
        const projects = await db.prepare(sql).all()
        return { code: 0, message: 'ok', data: projects }
      }
      // 普通用户：只能看到明确配置了自己的项目
      const includeArchived = request.query.include_archived === '1'
      const statusClause = includeArchived ? '' : `AND p.status != '已归档'`
      const projects = await db.prepare(`
        SELECT p.* FROM projects p
        WHERE EXISTS (SELECT 1 FROM project_members WHERE project_id = p.id AND user_id = ?)
          ${statusClause}
        ORDER BY p.category, p.region, p.name
      `).all(id)
      return { code: 0, message: 'ok', data: projects }
    }
  )

  // GET /members/all — 一次性获取所有项目的成员配置（管理员）
  app.get(
    '/members/all',
    { preHandler: [app.requireAdmin] },
    async () => {
      const db = getDb()
      const rows = await db.prepare(`
        SELECT pm.project_id, u.id, u.name, u.dept
        FROM project_members pm
        JOIN users u ON u.id = pm.user_id
        ORDER BY pm.project_id
      `).all() as { project_id: number; id: number; name: string; dept: string }[]

      const map: Record<number, { id: number; name: string; dept: string }[]> = {}
      for (const r of rows) {
        if (!map[r.project_id]) map[r.project_id] = []
        map[r.project_id].push({ id: r.id, name: r.name, dept: r.dept })
      }
      return { code: 0, message: 'ok', data: map }
    }
  )

  // GET /:id/members — 获取项目成员列表（管理员）
  app.get<{ Params: { id: string } }>(
    '/:id/members',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const db = getDb()
      const members = await db.prepare(`
        SELECT u.id, u.name, u.dept
        FROM project_members pm
        JOIN users u ON u.id = pm.user_id
        WHERE pm.project_id = ?
      `).all(request.params.id)
      return { code: 0, message: 'ok', data: members }
    }
  )

  // PUT /:id/members — 设置项目成员（替换全量）
  app.put<{ Params: { id: string }; Body: { user_ids: number[] } }>(
    '/:id/members',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const db = getDb()
      const { user_ids } = request.body
      const projectId = request.params.id
      await db.prepare('DELETE FROM project_members WHERE project_id = ?').run(projectId)
      const insert = await db.prepare('INSERT OR IGNORE INTO project_members (project_id, user_id) VALUES (?, ?)')
      for (const uid of user_ids) insert.run(projectId, uid)
      return { code: 0, message: 'ok', data: null }
    }
  )

  // POST / — 新建项目
  app.post<{ Body: { name: string; color?: string; project_code?: string; client?: string; category?: string; region?: string } }>(
    '/',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { name, color, project_code, client, category, region } = request.body
      const { id } = request.user as { id: number }
      if (!name) {
        return reply.code(400).send({ code: 400, message: '项目名称不能为空', data: null })
      }
      const db = getDb()
      const result = await db.prepare(
        'INSERT INTO projects (name, color, project_code, client, category, region, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(name, color || '#94a3b8', project_code || null, client || null, category || '项目', region || '', id)
      const project = await db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid)
      return { code: 0, message: 'ok', data: project }
    }
  )

  // PUT /:id — 更新项目
  app.put<{ Params: { id: string }; Body: { name?: string; color?: string; status?: string; project_code?: string; client?: string; category?: string; region?: string } }>(
    '/:id',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { name, color, status, project_code, client, category, region } = request.body
      const db = getDb()
      const fields: string[] = []
      const values: unknown[] = []
      if (name) { fields.push('name = ?'); values.push(name) }
      if (color) { fields.push('color = ?'); values.push(color) }
      if (status) { fields.push('status = ?'); values.push(status) }
      if (project_code !== undefined) { fields.push('project_code = ?'); values.push(project_code) }
      if (client !== undefined) { fields.push('client = ?'); values.push(client) }
      if (category) { fields.push('category = ?'); values.push(category) }
      if (region !== undefined) { fields.push('region = ?'); values.push(region) }
      if (fields.length) {
        values.push(request.params.id)
        await db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values)
      }
      const project = await db.prepare('SELECT * FROM projects WHERE id = ?').get(request.params.id)
      return { code: 0, message: 'ok', data: project }
    }
  )

  // GET /stats — 所有项目的工时统计和参与人
  app.get<{ Querystring: { include_archived?: string } }>(
    '/stats',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const includeArchived = request.query.include_archived === '1'
      const db = getDb()
      const whereClause = includeArchived ? `WHERE p.status = '已归档'` : `WHERE p.status != '已归档'`
      const projects = await db.prepare(`
        SELECT p.id, p.name, p.color, p.project_code, p.status, p.category,
          COALESCE(SUM(l.hours), 0) AS total_hours,
          COUNT(DISTINCT l.user_id) AS member_count
        FROM projects p
        LEFT JOIN daily_logs l ON l.project_id = p.id
        ${whereClause}
        GROUP BY p.id
        ORDER BY total_hours DESC
      `).all() as any[]

      // 获取每个项目的参与人名单
      for (const p of projects) {
        const members = await db.prepare(`
          SELECT DISTINCT u.name FROM daily_logs l
          JOIN users u ON u.id = l.user_id
          WHERE l.project_id = ?
        `).all(p.id) as { name: string }[]
        p.members = members.map(m => m.name)
      }
      return { code: 0, message: 'ok', data: projects }
    }
  )

  // DELETE /:id
  app.delete<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const result = await db.prepare('DELETE FROM projects WHERE id = ?').run(request.params.id)
      if (result.changes === 0) {
        return reply.code(404).send({ code: 404, message: '项目不存在', data: null })
      }
      return { code: 0, message: '已删除', data: null }
    }
  )
}
