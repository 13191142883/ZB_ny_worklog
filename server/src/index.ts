import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import { authenticate, requireAdmin, requireSuperAdmin } from './middleware/auth.js'
import { authHandler } from './handlers/auth.handler.js'
import { userHandler } from './handlers/user.handler.js'
import { projectHandler } from './handlers/project.handler.js'
import { planHandler } from './handlers/plan.handler.js'
import { logHandler } from './handlers/log.handler.js'
import { reviewHandler } from './handlers/review.handler.js'
import { aiHandler } from './handlers/ai.handler.js'
import { configHandler } from './handlers/config.handler.js'
import { adminHandler } from './handlers/admin.handler.js'
import { initDatabase, getDb } from './db/mysql.js'

const app = Fastify({ logger: true })

// 允许 content-type: application/json 但 body 为空（微信小程序 DELETE 请求会带此 header）
app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
  try {
    const str = (body as string || '').trim()
    done(null, str ? JSON.parse(str) : undefined)
  } catch (e: unknown) {
    done(e as Error, undefined)
  }
})

// Plugins
await app.register(cors, { origin: true })
await app.register(jwt, { secret: process.env.JWT_SECRET || 'change-me-in-production' })

// Decorators for auth
app.decorate('authenticate', authenticate)
app.decorate('requireAdmin', requireAdmin)
app.decorate('requireSuperAdmin', requireSuperAdmin)

// Initialize database
await initDatabase()

// Global error handler
app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
  app.log.error(error)
  const statusCode = error.statusCode || 500
  reply.code(statusCode).send({
    code: statusCode,
    message: error.message || '服务器内部错误',
    data: null,
  })
})

// Health check
app.get('/api/health', async () => {
  return { status: 'ok' }
})

// Handlers
app.register(authHandler, { prefix: '/api/auth' })
app.register(userHandler, { prefix: '/api/users' })
app.register(projectHandler, { prefix: '/api/projects' })
app.register(planHandler, { prefix: '/api/plans' })
app.register(logHandler, { prefix: '/api/logs' })
app.register(reviewHandler, { prefix: '/api/review' })
app.register(aiHandler, { prefix: '/api/ai' })
app.register(configHandler, { prefix: '/api/config' })
app.register(adminHandler, { prefix: '/api/admin' })

const port = Number(process.env.PORT) || 3000
const host = process.env.HOST || '0.0.0.0'

await app.listen({ port, host })
