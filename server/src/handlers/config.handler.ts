import type { FastifyInstance } from 'fastify'
import { getDb } from '../db/mysql.js'

export async function configHandler(app: FastifyInstance) {
  // ============ LLM 配置 ============

  // GET /llm/status — 所有登录用户可查询 LLM 是否已配置（不返回敏感信息）
  app.get(
    '/llm/status',
    { preHandler: [app.authenticate] },
    async () => {
      const db = getDb()
      const active = await db.prepare('SELECT id FROM llm_config WHERE is_active = 1').get()
      return { code: 0, message: 'ok', data: { available: !!active } }
    }
  )

  // GET /llm — 获取所有 LLM 配置
  app.get(
    '/llm',
    { preHandler: [app.requireAdmin] },
    async () => {
      const db = getDb()
      const configs = await db.prepare('SELECT * FROM llm_config ORDER BY is_active DESC, id DESC').all()
      return { code: 0, message: 'ok', data: configs }
    }
  )

  // POST /llm — 新增 LLM 配置
  app.post<{ Body: { provider: string; base_url: string; model: string; api_key: string; remark?: string } }>(
    '/llm',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const { provider, base_url, model, api_key, remark } = request.body
      const db = getDb()
      // 新增时默认不启用
      const result = await db.prepare(
        'INSERT INTO llm_config (provider, base_url, model, api_key, is_active, remark) VALUES (?, ?, ?, ?, 0, ?)'
      ).run(provider, base_url, model, api_key, remark || null)
      const config = await db.prepare('SELECT * FROM llm_config WHERE id = ?').get(result.lastInsertRowid)
      return { code: 0, message: 'ok', data: config }
    }
  )

  // PUT /llm/:id — 更新 LLM 配置
  app.put<{ Params: { id: string }; Body: Record<string, unknown> }>(
    '/llm/:id',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const allowedFields = ['provider', 'base_url', 'model', 'api_key', 'remark']
      const fields: string[] = []
      const values: unknown[] = []
      for (const key of allowedFields) {
        if (key in request.body) {
          fields.push(`${key} = ?`)
          values.push(request.body[key])
        }
      }
      if (!fields.length) {
        return reply.code(400).send({ code: 400, message: '没有可更新的字段', data: null })
      }
      fields.push("updated_at = datetime('now','localtime')")
      values.push(request.params.id)
      await db.prepare(`UPDATE llm_config SET ${fields.join(', ')} WHERE id = ?`).run(...values)
      const config = await db.prepare('SELECT * FROM llm_config WHERE id = ?').get(request.params.id)
      return { code: 0, message: 'ok', data: config }
    }
  )

  // PUT /llm/:id/activate — 启用某个 LLM 配置（同时禁用其他）
  app.put<{ Params: { id: string } }>(
    '/llm/:id/activate',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const exists = await db.prepare('SELECT id FROM llm_config WHERE id = ?').get(request.params.id)
      if (!exists) {
        return reply.code(404).send({ code: 404, message: 'LLM 配置不存在', data: null })
      }
      await db.transaction(async () => {
        await db.prepare('UPDATE llm_config SET is_active = 0').run()
        await db.prepare("UPDATE llm_config SET is_active = 1, updated_at = datetime('now','localtime') WHERE id = ?").run(request.params.id)
      })
      const config = await db.prepare('SELECT * FROM llm_config WHERE id = ?').get(request.params.id)
      return { code: 0, message: 'ok', data: config }
    }
  )

  // DELETE /llm/:id
  app.delete<{ Params: { id: string } }>(
    '/llm/:id',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const result = await db.prepare('DELETE FROM llm_config WHERE id = ?').run(request.params.id)
      if (result.changes === 0) {
        return reply.code(404).send({ code: 404, message: 'LLM 配置不存在', data: null })
      }
      return { code: 0, message: '已删除', data: null }
    }
  )

  // POST /llm/test — 测试 LLM 连通性
  app.post<{ Body: { config_id?: number; provider?: string; base_url?: string; model?: string; api_key?: string } }>(
    '/llm/test',
    { preHandler: [app.requireAdmin] },
    async (request) => {
      const db = getDb()
      let provider: string, base_url: string, model: string, api_key: string

      if (request.body.config_id) {
        const config = await db.prepare('SELECT * FROM llm_config WHERE id = ?').get(request.body.config_id) as Record<string, string> | undefined
        if (!config) {
          return { code: 404, message: 'LLM 配置不存在', data: null }
        }
        provider = config.provider; base_url = config.base_url; model = config.model; api_key = config.api_key
      } else {
        provider = request.body.provider!; base_url = request.body.base_url!; model = request.body.model!; api_key = request.body.api_key!
      }

      try {
        const base = base_url.replace(/\/$/, '')
        const url = base.endsWith('/chat/completions')
          ? base
          : base.endsWith('/v1')
            ? `${base}/chat/completions`
            : `${base}/v1/chat/completions`
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(api_key ? { Authorization: `Bearer ${api_key}` } : {}),
          },
          body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: '你好，请回复"连接成功"' }],
            max_tokens: 200,
          }),
          signal: AbortSignal.timeout(15000),
        })
        if (!response.ok) {
          const text = await response.text()
          return { code: 1, message: `API 返回 ${response.status}: ${text.slice(0, 200)}`, data: null }
        }
        const data = await response.json() as { choices: { message: { content: string } }[] }
        return { code: 0, message: '连接成功', data: { reply: data.choices[0].message.content, provider, model } }
      } catch (e: unknown) {
        return { code: 1, message: `连接失败: ${(e as Error).message}`, data: null }
      }
    }
  )

  // ============ 提示词管理 ============

  // GET /prompts — 获取所有提示词
  app.get(
    '/prompts',
    { preHandler: [app.requireAdmin] },
    async () => {
      const db = getDb()
      const prompts = await db.prepare('SELECT * FROM prompts ORDER BY slug').all()
      return { code: 0, message: 'ok', data: prompts }
    }
  )

  // GET /prompts/:slug — 获取单个提示词
  app.get<{ Params: { slug: string } }>(
    '/prompts/:slug',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const db = getDb()
      const prompt = await db.prepare('SELECT * FROM prompts WHERE slug = ?').get(request.params.slug)
      if (!prompt) {
        return reply.code(404).send({ code: 404, message: '提示词不存在', data: null })
      }
      return { code: 0, message: 'ok', data: prompt }
    }
  )

  // PUT /prompts/:slug — 更新提示词
  app.put<{ Params: { slug: string }; Body: { system_prompt?: string; name?: string; description?: string; variables?: string[]; is_active?: number } }>(
    '/prompts/:slug',
    { preHandler: [app.requireAdmin] },
    async (request, reply) => {
      const { id: adminId } = request.user as { id: number }
      const db = getDb()

      const existing = await db.prepare('SELECT * FROM prompts WHERE slug = ?').get(request.params.slug) as { version: number } | undefined
      if (!existing) {
        return reply.code(404).send({ code: 404, message: '提示词不存在', data: null })
      }

      const fields: string[] = []
      const values: unknown[] = []
      const { system_prompt, name, description, variables, is_active } = request.body

      if (system_prompt !== undefined) { fields.push('system_prompt = ?'); values.push(system_prompt) }
      if (name !== undefined) { fields.push('name = ?'); values.push(name) }
      if (description !== undefined) { fields.push('description = ?'); values.push(description) }
      if (variables !== undefined) { fields.push('variables = ?'); values.push(JSON.stringify(variables)) }
      if (is_active !== undefined) { fields.push('is_active = ?'); values.push(is_active) }

      if (fields.length) {
        fields.push('version = version + 1')
        fields.push('updated_by = ?'); values.push(adminId)
        fields.push("updated_at = datetime('now','localtime')")
        values.push(request.params.slug)
        await db.prepare(`UPDATE prompts SET ${fields.join(', ')} WHERE slug = ?`).run(...values)
      }

      const prompt = await db.prepare('SELECT * FROM prompts WHERE slug = ?').get(request.params.slug)
      return { code: 0, message: 'ok', data: prompt }
    }
  )
}
