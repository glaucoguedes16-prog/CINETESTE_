import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { ensureDatabase, type DbUser } from '../db.ts'

function resolveAuthSecret(): string {
  const envSecret = process.env.AUTH_SECRET?.trim() ?? ''
  if (process.env.NODE_ENV === 'production') {
    if (envSecret.length < 32) {
      throw new Error(
        '[CineTeste Security] AUTH_SECRET obrigatório em produção com pelo menos 32 caracteres.',
      )
    }
    return envSecret
  }
  if (envSecret.length >= 16) return envSecret
  return crypto.randomBytes(32).toString('hex')
}

const SECRET = resolveAuthSecret()

export interface TokenPayload {
  sub: string
  email: string
  role: 'user' | 'admin'
  iat: number
  exp: number
}

export function signToken(user: Pick<DbUser, 'id' | 'email' | 'role'>): string {
  const now = Date.now()
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: now,
    exp: now + 1000 * 60 * 60 * 24 * 7,
  }
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = crypto.createHmac('sha256', SECRET).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [encoded, sig] = parts
  if (!encoded || !sig) return null
  const expected = crypto.createHmac('sha256', SECRET).update(encoded).digest('base64url')
  if (sig.length !== expected.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null
    if (!payload.sub || !payload.email || (payload.role !== 'user' && payload.role !== 'admin')) return null
    return payload
  } catch {
    return null
  }
}

export interface AuthenticatedRequest extends Request {
  authUser?: DbUser
}

function extractUser(req: Request): DbUser | undefined {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) return undefined
  const token = header.slice(7).trim()
  const payload = verifyToken(token)
  if (!payload) return undefined
  const db = ensureDatabase()
  return db.users.find((u) => u.id === payload.sub)
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  req.authUser = extractUser(req)
  next()
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const user = extractUser(req)
  if (!user) {
    res.status(401).json({ error: 'Sessão expirada ou não autenticada. Faça login para continuar.' })
    return
  }
  req.authUser = user
  next()
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Acesso restrito a administradores do CineTeste.' })
    return
  }
  next()
}
