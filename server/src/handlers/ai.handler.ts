import type { FastifyInstance } from 'fastify'
import { getDb } from '../db/mysql.js'

export async function aiHandler(app: FastifyInstance) {
  // POST /parse — AI 解析自然语言为结构化日志
  app.post<{ Body: { text: string } }>(
    '/parse',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { text } = request.body
      const { id } = request.user as { id: number }
      if (!text) {
        return reply.code(400).send({ code: 400, message: '文本不能为空', data: null })
      }

      const db = getDb()

      // 获取提示词模板
      const prompt = await db.prepare(
        "SELECT * FROM prompts WHERE slug = 'daily_log_parse' AND is_active = 1"
      ).get() as { system_prompt: string } | undefined
      if (!prompt) {
        return reply.code(500).send({ code: 500, message: '日志解析提示词未配置', data: null })
      }

      // 获取用户信息
      const user = await db.prepare('SELECT name FROM users WHERE id = ?').get(id) as { name: string }

      // 获取项目列表（含分类，辅助 AI 自动归类）
      const projects = await db.prepare("SELECT id, name, category FROM projects WHERE status != '已归档'").all() as { id: number; name: string; category: string }[]
      const projectList = projects.map(p => `${p.id}:${p.name}[${p.category}]`).join(', ')

      // 获取本周计划
      const now = new Date()
      const dayOfWeek = now.getDay() || 7
      const monday = new Date(now)
      monday.setDate(now.getDate() - dayOfWeek + 1)
      const year = monday.getFullYear()
      const jan1 = new Date(year, 0, 1)
      const weekNo = Math.ceil(((monday.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7)

      const plan = await db.prepare(
        'SELECT id FROM week_plans WHERE user_id = ? AND year = ? AND week_no = ?'
      ).get(id, year, weekNo) as { id: number } | undefined

      let weekPlan = '无'
      if (plan) {
        const items = await db.prepare(`
          SELECT pi.tasks, p.name AS project_name
          FROM plan_items pi JOIN projects p ON p.id = pi.project_id
          WHERE pi.plan_id = ?
        `).all(plan.id) as { tasks: string; project_name: string }[]
        weekPlan = items.map(i => `${i.project_name}: ${i.tasks}`).join('\n')
      }

      // 注入变量到模板
      let systemPrompt = prompt.system_prompt
        .replace('{{project_list}}', projectList)
        .replace('{{week_plan}}', weekPlan)
        .replace('{{user_name}}', user.name)

      // 尝试调用 LLM
      try {
        const { callLLM } = await import('../llm/llm_client.js')
        const result = await callLLM(systemPrompt, text)
        // 去掉 markdown 代码块包装（```json ... ``` 或 ``` ... ```）
        const cleaned = result.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
        const parsed = JSON.parse(cleaned)
        return { code: 0, message: 'ok', data: parsed }
      } catch (e: unknown) {
        console.error('[AI parse error]', (e as Error).message, (e as Error).stack?.slice(0, 200))
        // LLM 未配置或调用失败时，返回简单的兜底解析
        const fallback = [{
          project_id: projects.length > 0 ? projects[0].id : null,
          content: text,
          hours: 4,
          progress: null,
          problem: '',
          followup: '',
        }]
        return {
          code: 0,
          message: 'AI 解析不可用，已使用默认解析',
          data: fallback,
        }
      }
    }
  )

  // POST /week-review — AI 生成周总结（自动拉取当周计划+日志）
  app.post<{ Body: { date?: string } }>(
    '/week-review',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id } = request.user as { id: number }
      const db = getDb()

      const prompt = await db.prepare(
        "SELECT * FROM prompts WHERE slug = 'week_summary' AND is_active = 1"
      ).get() as { system_prompt: string } | undefined
      if (!prompt) {
        return reply.code(500).send({ code: 500, message: '周总结提示词未配置', data: null })
      }

      const user = await db.prepare('SELECT name FROM users WHERE id = ?').get(id) as { name: string }

      // 计算周范围
      const refDate = request.body.date ? new Date(request.body.date + 'T00:00:00') : new Date()
      const dow = refDate.getDay() || 7
      const monday = new Date(refDate)
      monday.setDate(refDate.getDate() - dow + 1)
      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      const fmt = (d: Date) => d.toISOString().slice(0, 10)
      const weekStart = fmt(monday)
      const weekEnd = fmt(sunday)

      // 获取周计划内容
      const jan1 = new Date(refDate.getFullYear(), 0, 1)
      const days = Math.floor((refDate.getTime() - jan1.getTime()) / 86400000)
      const weekNo = Math.ceil((days + jan1.getDay() + 1) / 7)
      const plan = await db.prepare(
        'SELECT content FROM week_plans WHERE user_id = ? AND year = ? AND week_no = ?'
      ).get(id, refDate.getFullYear(), weekNo) as { content: string } | undefined

      let planText = '无'
      if (plan?.content) {
        try {
          const items = JSON.parse(plan.content) as { text: string; done: boolean; project_name?: string }[]
          planText = items.filter(i => i.text?.trim()).map(i =>
            `${i.done ? '✓' : '○'} ${i.project_name ? `[${i.project_name}] ` : ''}${i.text}`
          ).join('\n')
        } catch { planText = plan.content }
      }

      // 获取周日志
      const logs = await db.prepare(`
        SELECT l.log_date, l.content, l.hours, l.problem, p.name AS project_name
        FROM daily_logs l
        LEFT JOIN projects p ON p.id = l.project_id
        WHERE l.user_id = ? AND l.log_date >= ? AND l.log_date <= ?
        ORDER BY l.log_date, l.id
      `).all(id, weekStart, weekEnd) as { log_date: string; content: string; hours: number; problem: string; project_name: string | null }[]

      if (!logs.length && planText === '无') {
        return reply.code(400).send({ code: 400, message: '本周暂无计划和日志数据', data: null })
      }

      // 按日期分组日志
      const byDate: Record<string, typeof logs> = {}
      for (const l of logs) {
        if (!byDate[l.log_date]) byDate[l.log_date] = []
        byDate[l.log_date].push(l)
      }
      const logsText = Object.entries(byDate).map(([date, items]) =>
        `${date}:\n` + items.map(l =>
          `  [${l.project_name || '未分类'}] ${l.content} (${l.hours}h)${l.problem ? ` 问题：${l.problem}` : ''}`
        ).join('\n')
      ).join('\n')

      const weekContext = `本周计划：\n${planText}\n\n本周工作日志：\n${logsText || '无'}`
      const systemPrompt = prompt.system_prompt
        .replace('{{user_name}}', user.name)
        .replace('{{week_logs}}', weekContext)

      try {
        const { callLLM } = await import('../llm/llm_client.js')
        const result = await callLLM(systemPrompt, weekContext)
        return { code: 0, message: 'ok', data: result.trim() }
      } catch (e: unknown) {
        console.error('[AI week-review error]', (e as Error).message)
        return reply.code(500).send({ code: 500, message: 'AI 生成失败，请检查 LLM 配置', data: null })
      }
    }
  )

  // POST /summarize — AI 文本总结（项目进展/周总结），返回纯文本
  app.post<{ Body: { text: string; slug?: string } }>(
    '/summarize',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { text, slug = 'week_summary' } = request.body
      const { id } = request.user as { id: number }
      if (!text) {
        return reply.code(400).send({ code: 400, message: '文本不能为空', data: null })
      }

      const db = getDb()
      const prompt = await db.prepare(
        'SELECT * FROM prompts WHERE slug = ? AND is_active = 1'
      ).get(slug) as { system_prompt: string } | undefined
      if (!prompt) {
        return reply.code(500).send({ code: 500, message: `提示词未配置：${slug}`, data: null })
      }

      const user = await db.prepare('SELECT name FROM users WHERE id = ?').get(id) as { name: string }
      const systemPrompt = prompt.system_prompt
        .replace('{{user_name}}', user.name)
        .replace('{{week_logs}}', text)

      try {
        const { callLLM } = await import('../llm/llm_client.js')
        const result = await callLLM(systemPrompt, text)
        return { code: 0, message: 'ok', data: result.trim() }
      } catch (e: unknown) {
        console.error('[AI summarize error]', (e as Error).message)
        return reply.code(500).send({ code: 500, message: 'AI 总结失败，请检查 LLM 配置', data: null })
      }
    }
  )
}
