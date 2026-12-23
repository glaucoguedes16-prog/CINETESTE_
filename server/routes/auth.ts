import crypto from 'node:crypto'
import { Router } from 'express'
import { ensureDatabase, hashPassword, mutateDatabase, verifyPassword, type DbUser } from '../db.ts'
import { requireAuth, signToken, type AuthenticatedRequest } from '../middleware/auth.ts'
import { HttpError } from '../middleware/errorHandler.ts'

export const authRouter = Router()

const sanitizeUser = (u: DbUser) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  phone: u.phone ?? '',
  preferredCinemaId: u.preferredCinemaId ?? 'ct-paulista',
  createdAt: u.createdAt,
})

authRouter.post('/register', (req, res, next) => {
  try {
    const name = String(req.body?.name ?? '').trim()
    const email = String(req.body?.email ?? '').trim().toLowerCase()
    const password = String(req.body?.password ?? '')
    const phone = String(req.body?.phone ?? '').trim()

    if (name.length < 2 || name.length > 100) throw new HttpError(400, 'Informe seu nome completo.')
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 160) throw new HttpError(400, 'Digite um e-mail válido.')
    if (password.length < 6 || password.length > 128) {
      throw new HttpError(400, 'A senha precisa ter entre 6 e 128 caracteres.')
    }

    const created = mutateDatabase((db) => {
      if (db.users.some((u) => u.email === email)) {
        throw new HttpError(409, 'Este e-mail já está cadastrado no CineTeste.')
      }
      const user: DbUser = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        name,
        email,
        passwordHash: hashPassword(password),
        role: 'user',
        phone: phone || undefined,
        preferredCinemaId: 'ct-paulista',
        createdAt: new Date().toISOString(),
      }
      db.users.push(user)
      return user
    })

    const token = signToken(created)
    res.status(201).json({ token, user: sanitizeUser(created) })
  } catch (err) {
    next(err)
  }
})

authRouter.post('/login', (req, res, next) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase()
    const password = String(req.body?.password ?? '')
    if (!email || !password) throw new HttpError(400, 'Informe e-mail e senha.')

    const db = ensureDatabase()
    const user = db.users.find((u) => u.email === email)
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new HttpError(401, 'E-mail ou senha incorretos.')
    }

    const token = signToken(user)
    res.json({ token, user: sanitizeUser(user) })
  } catch (err) {
    next(err)
  }
})

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: sanitizeUser(req.authUser!) })
})

authRouter.patch('/profile', requireAuth, (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.authUser!.id
    const name = req.body?.name !== undefined ? String(req.body.name).trim() : undefined
    const email = req.body?.email !== undefined ? String(req.body.email).trim().toLowerCase() : undefined
    const phone = req.body?.phone !== undefined ? String(req.body.phone).trim() : undefined
    const preferredCinemaId =
      req.body?.preferredCinemaId !== undefined ? String(req.body.preferredCinemaId).trim() : undefined
    const newPassword = req.body?.newPassword !== undefined ? String(req.body.newPassword) : undefined

    if (name !== undefined && (name.length < 2 || name.length > 100)) throw new HttpError(400, 'Nome inválido.')
    if (email !== undefined && (!/^\S+@\S+\.\S+$/.test(email) || email.length > 160)) {
      throw new HttpError(400, 'E-mail inválido.')
    }
    if (newPassword !== undefined && newPassword.length > 0 && (newPassword.length < 6 || newPassword.length > 128)) {
      throw new HttpError(400, 'A nova senha precisa ter entre 6 e 128 caracteres.')
    }

    const updated = mutateDatabase((db) => {
      const target = db.users.find((u) => u.id === userId)
      if (!target) throw new HttpError(404, 'Usuário não encontrado.')
      if (email && email !== target.email && db.users.some((u) => u.email === email)) {
        throw new HttpError(409, 'Este e-mail já está em uso por outra conta.')
      }
      if (name) target.name = name
      if (email) target.email = email
      if (phone !== undefined) target.phone = phone || undefined
      if (preferredCinemaId) target.preferredCinemaId = preferredCinemaId
      if (newPassword && newPassword.length >= 6) target.passwordHash = hashPassword(newPassword)
      return target
    })

    const token = signToken(updated)
    res.json({ token, user: sanitizeUser(updated) })
  } catch (err) {
    next(err)
  }
})

authRouter.post('/forgot-password', (req, res, next) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Informe um e-mail válido.')

    const isProd = process.env.NODE_ENV === 'production'
    const code = mutateDatabase((db) => {
      const exists = db.users.some((u) => u.email === email)
      if (!exists) {
        if (!isProd) throw new HttpError(404, 'Nenhuma conta encontrada com este e-mail.')
        return null
      }
      const resetCode = String(crypto.randomInt(100000, 1000000))
      db.passwordResets = db.passwordResets.filter((r) => r.email !== email)
      db.passwordResets.push({
        email,
        code: resetCode,
        expiresAt: Date.now() + 1000 * 60 * 15,
        attempts: 0,
      })
      return resetCode
    })

    res.json({
      message: isProd
        ? 'Se o e-mail estiver cadastrado, enviamos instruções de recuperação.'
        : 'Código de recuperação gerado com sucesso.',
      ...(!isProd && code ? { demoResetCode: code } : {}),
    })
  } catch (err) {
    next(err)
  }
})

authRouter.post('/reset-password', (req, res, next) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase()
    const code = String(req.body?.code ?? '').trim()
    const newPassword = String(req.body?.newPassword ?? '')

    if (newPassword.length < 6 || newPassword.length > 128) {
      throw new HttpError(400, 'A nova senha deve ter entre 6 e 128 caracteres.')
    }

    mutateDatabase((db) => {
      const record = db.passwordResets.find((r) => r.email === email && r.expiresAt > Date.now())
      if (!record) throw new HttpError(400, 'Código inválido ou expirado.')
      if (record.code !== code) {
        record.attempts = (record.attempts ?? 0) + 1
        if (record.attempts >= 5) {
          db.passwordResets = db.passwordResets.filter((r) => r.email !== email)
        }
        throw new HttpError(400, 'Código inválido ou expirado.')
      }
      const user = db.users.find((u) => u.email === email)
      if (!user) throw new HttpError(404, 'Usuário não encontrado.')
      user.passwordHash = hashPassword(newPassword)
      db.passwordResets = db.passwordResets.filter((r) => r.email !== email)
    })

    res.json({ message: 'Senha redefinida com sucesso. Faça login com a nova senha.' })
  } catch (err) {
    next(err)
  }
})
