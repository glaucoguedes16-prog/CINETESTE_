import { Router } from 'express'
import { ensureDatabase } from '../db.ts'

export const catalogRouter = Router()

catalogRouter.get('/overview', (_req, res) => {
  const db = ensureDatabase()
  res.json({
    cinemas: db.cinemas,
    rooms: db.rooms,
    pricing: db.pricing,
    snacks: db.snacks.filter((s) => s.active),
    customMovies: db.customMovies.filter((m) => m.active),
    customSessions: db.customSessions,
  })
})
