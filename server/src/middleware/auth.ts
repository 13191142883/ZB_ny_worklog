import type { FastifyRequest, FastifyReply } from 'fastify'

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify()
  } catch {
    reply.code(401).send({ code: 401, message: '未登录或登录已过期', data: null })
  }
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  await authenticate(request, reply)
  if (reply.sent) return
  const user = request.user as { type: string }
  if (user.type !== 'admin' && user.type !== 'super_admin') {
    reply.code(403).send({ code: 403, message: '需要管理员权限', data: null })
  }
}

export async function requireSuperAdmin(request: FastifyRequest, reply: FastifyReply) {
  await authenticate(request, reply)
  if (reply.sent) return
  const user = request.user as { type: string }
  if (user.type !== 'super_admin') {
    reply.code(403).send({ code: 403, message: '需要超级管理员权限', data: null })
  }
}
