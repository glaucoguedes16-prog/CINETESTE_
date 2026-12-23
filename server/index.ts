import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import express from 'express'
import { ensureDatabase } from './db.ts'
import { errorHandler } from './middleware/errorHandler.ts'
import { rateLimit, securityHeaders } from './middleware/security.ts'
import { adminRouter } from './routes/admin.ts'
import { authRouter } from './routes/auth.ts'
import { bookingsRouter } from './routes/bookings.ts'
import { catalogRouter } from './routes/catalog.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const ALLOWED_TMDB_PREFIXES = ['movie/', 'genre/', 'search/movie', 'configuration']

export function sanitizeTmdbPath(rawPath: string): string | null {
  const clean = rawPath.replace(/^\/+/, '').replace(/[^\w/.-]/g, '')
  if (!clean || clean.includes('..')) return null
  if (!ALLOWED_TMDB_PREFIXES.some((prefix) => clean.startsWith(prefix))) return null
  return clean
}

export function createApp() {
  const app = express()
  ensureDatabase()

  app.disable('x-powered-by')
  app.use(securityHeaders)
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CineTeste API', timestamp: new Date().toISOString() })
  })

  // Proxy seguro do TMDB quando rodando em modo standalone Node/Express
  app.get('/api/tmdb/*', async (req, res) => {
    const token = process.env.TMDB_TOKEN ?? ''
    const rawPath = (req.params as Record<string, string>)[0] ?? ''
    const cleanPath = sanitizeTmdbPath(rawPath)
    if (!cleanPath) {
      res.status(400).json({ error: 'Rota TMDB não permitida.' })
      return
    }
    const target = new URL(`https://api.themoviedb.org/3/${cleanPath}`)
    for (const [k, v] of Object.entries(req.query)) {
      if (k !== 'api_key' && typeof v === 'string') target.searchParams.set(k, v)
    }
    const isV3Key = token.length > 0 && token.length < 40
    if (isV3Key) target.searchParams.set('api_key', token)

    try {
      const upstream = await fetch(target, {
        headers: isV3Key || !token ? {} : { Authorization: `Bearer ${token}` },
      })
      const text = await upstream.text()
      res
        .status(upstream.status)
        .set('content-type', upstream.headers.get('content-type') ?? 'application/json')
        .send(text)
    } catch {
      res.status(502).json({ error: 'Falha ao consultar API do TMDB.' })
    }
  })

  const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 30,
    keyPrefix: 'auth',
    message: 'Muitas tentativas de autenticação. Aguarde um minuto e tente novamente.',
  })

  app.use('/api/auth', authLimiter, authRouter)
  app.use('/api/catalog', catalogRouter)
  app.use('/api/bookings', bookingsRouter)
  app.use('/api/admin', adminRouter)

  // Serve build de produção do frontend se existir
  const distDir = path.resolve(__dirname, '../dist')
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next()
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  app.use(errorHandler)
  return app
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const PORT = Number(process.env.PORT ?? 3001)
  const app = createApp()
  app.listen(PORT, () => {
    console.log(`[CineTeste] Servidor backend ativo em http://localhost:${PORT}`)
  })
}
