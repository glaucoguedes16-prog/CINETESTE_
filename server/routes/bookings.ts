import crypto from 'node:crypto'
import { Router } from 'express'
import { ensureDatabase, mutateDatabase, type DbOrder, type OrderSnackItem } from '../db.ts'
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts'
import { HttpError } from '../middleware/errorHandler.ts'

export const bookingsRouter = Router()

const VALID_SEAT_RE = /^[A-J](1[0-2]|[1-9])$/
const VALID_PAYMENT_METHODS = new Set(['pix', 'card', 'wallet'])

bookingsRouter.get('/sessions/:sessionId/seats', (req, res) => {
  const { sessionId } = req.params
  const ownerId = String(req.query.ownerId ?? '')
  const now = Date.now()
  const db = ensureDatabase()

  const bookedSeats = new Set<string>()
  for (const order of db.orders) {
    if (order.sessionId === sessionId && order.status !== 'cancelled') {
      for (const s of order.seats) bookedSeats.add(s)
    }
  }

  const blockedSeats = db.seatBlocks.filter((b) => b.sessionId === sessionId).map((b) => b.seatId)
  const activeLocks = db.seatLocks.filter((l) => l.sessionId === sessionId && l.expiresAt > now)
  const lockedByOthers = activeLocks.filter((l) => l.ownerId !== ownerId).map((l) => l.seatId)
  const myLocks = activeLocks.filter((l) => l.ownerId === ownerId)

  res.json({
    sessionId,
    bookedSeats: Array.from(bookedSeats),
    blockedSeats,
    lockedByOthers,
    myLocks,
  })
})

bookingsRouter.post('/sessions/:sessionId/lock', (req, res, next) => {
  try {
    const { sessionId } = req.params
    const rawSeats = Array.isArray(req.body?.seats) ? req.body.seats.map((s: unknown) => String(s).toUpperCase()) : []
    const seats = Array.from(new Set(rawSeats))
    const ownerId = String(req.body?.ownerId ?? '').trim()
    if (!ownerId) throw new HttpError(400, 'Identificador de reserva obrigatório.')
    if (seats.length > 8) throw new HttpError(400, 'Máximo de 8 poltronas por compra.')
    for (const s of seats) {
      if (!VALID_SEAT_RE.test(s)) throw new HttpError(400, `Poltrona inválida: ${s}.`)
    }

    const result = mutateDatabase((db) => {
      const now = Date.now()
      const ttlMs = (db.pricing.lockTtlSeconds || 600) * 1000
      const expiresAt = now + ttlMs

      const booked = new Set<string>()
      for (const order of db.orders) {
        if (order.sessionId === sessionId && order.status !== 'cancelled') {
          for (const s of order.seats) booked.add(s)
        }
      }
      const blocked = new Set(db.seatBlocks.filter((b) => b.sessionId === sessionId).map((b) => b.seatId))
      const others = new Set(
        db.seatLocks.filter((l) => l.sessionId === sessionId && l.ownerId !== ownerId && l.expiresAt > now).map((l) => l.seatId),
      )

      for (const seat of seats) {
        if (booked.has(seat) || blocked.has(seat)) {
          throw new HttpError(409, `A poltrona ${seat} não está mais disponível.`)
        }
        if (others.has(seat)) {
          throw new HttpError(409, `A poltrona ${seat} está temporariamente reservada por outro cliente.`)
        }
      }

      db.seatLocks = db.seatLocks.filter((l) => !(l.sessionId === sessionId && l.ownerId === ownerId))
      for (const seat of seats) {
        db.seatLocks.push({ sessionId, seatId: seat, ownerId, expiresAt })
      }
      return { seats, expiresAt }
    })

    res.json(result)
  } catch (err) {
    next(err)
  }
})

bookingsRouter.delete('/sessions/:sessionId/lock', (req, res) => {
  const { sessionId } = req.params
  const ownerId = String(req.query.ownerId ?? '')
  mutateDatabase((db) => {
    db.seatLocks = db.seatLocks.filter((l) => !(l.sessionId === sessionId && l.ownerId === ownerId))
  })
  res.json({ ok: true })
})

bookingsRouter.post('/orders', requireAuth, (req: AuthenticatedRequest, res, next) => {
  try {
    const user = req.authUser!
    const body = req.body ?? {}
    const sessionId = String(body.sessionId ?? '').trim()
    const rawSeats = Array.isArray(body.seats) ? body.seats.map((s: unknown) => String(s).toUpperCase()) : []
    const seats = Array.from(new Set(rawSeats))
    const ownerId = String(body.ownerId ?? '').trim()
    const paymentMethod = String(body.paymentMethod ?? 'pix').trim().toLowerCase()

    if (!sessionId || seats.length === 0) {
      throw new HttpError(400, 'Selecione ao menos uma poltrona antes de finalizar.')
    }
    if (seats.length > 8) {
      throw new HttpError(400, 'Máximo de 8 poltronas por compra.')
    }
    for (const s of seats) {
      if (!VALID_SEAT_RE.test(s)) throw new HttpError(400, `Poltrona inválida: ${s}.`)
    }
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      throw new HttpError(400, 'Forma de pagamento inválida.')
    }

    const order = mutateDatabase((db) => {
      const now = Date.now()
      const booked = new Set<string>()
      for (const existing of db.orders) {
        if (existing.sessionId === sessionId && existing.status !== 'cancelled') {
          for (const s of existing.seats) booked.add(s)
        }
      }
      const blocked = new Set(db.seatBlocks.filter((b) => b.sessionId === sessionId).map((b) => b.seatId))
      const others = new Set(
        db.seatLocks.filter((l) => l.sessionId === sessionId && l.ownerId !== ownerId && l.expiresAt > now).map((l) => l.seatId),
      )

      for (const seat of seats) {
        if (booked.has(seat) || blocked.has(seat) || others.has(seat)) {
          throw new HttpError(409, `Conflito de reserva: a poltrona ${seat} já foi ocupada.`)
        }
      }

      const cinemaId = String(body.cinemaId ?? 'ct-paulista')
      const roomNum = Number(body.room ?? 1)
      const roomObj = db.rooms.find((r) => r.cinemaId === cinemaId && r.number === roomNum)
      const tech = roomObj?.technology ?? 'Laser 4K'
      const surcharge = tech.includes('VIP') ? db.pricing.vipSurcharge : tech.includes('IMAX') ? db.pricing.imaxSurcharge : 0
      const inteiraUnit = db.pricing.inteira + surcharge
      const meiaUnit = Math.round(inteiraUnit / 2)

      const requestedMeia = Math.max(0, Math.min(seats.length, Math.floor(Number(body.meiaQty ?? 0))))
      const inteiraQty = seats.length - requestedMeia
      const meiaQty = requestedMeia

      const sanitizedSnacks: OrderSnackItem[] = []
      if (Array.isArray(body.snacks)) {
        for (const item of body.snacks) {
          const snackId = String(item?.id ?? '')
          const qty = Math.max(0, Math.min(10, Math.floor(Number(item?.qty ?? 0))))
          if (!snackId || qty <= 0) continue
          const catalogSnack = db.snacks.find((s) => s.id === snackId && s.active)
          if (catalogSnack) {
            sanitizedSnacks.push({
              id: catalogSnack.id,
              name: catalogSnack.name,
              qty,
              unitPrice: catalogSnack.price,
            })
          }
        }
      }

      const ticketsTotal = inteiraQty * inteiraUnit + meiaQty * meiaUnit
      const snacksTotal = sanitizedSnacks.reduce((acc, s) => acc + s.qty * s.unitPrice, 0)
      const computedTotal = ticketsTotal + snacksTotal

      const code = `CT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
      const created: DbOrder = {
        code,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        sessionId,
        cinemaId,
        cinemaName: String(body.cinemaName ?? 'CineTeste Paulista'),
        filmId: String(body.filmId ?? ''),
        filmTitle: String(body.filmTitle ?? 'Sessão CineTeste'),
        poster: body.poster ? String(body.poster) : undefined,
        date: String(body.date ?? ''),
        time: String(body.time ?? ''),
        room: roomNum,
        roomName: roomObj?.name ?? String(body.roomName ?? `Sala ${roomNum}`),
        format: String(body.format ?? 'Legendado'),
        seats,
        inteiraQty,
        meiaQty,
        snacks: sanitizedSnacks,
        paymentMethod,
        total: computedTotal,
        status: 'confirmed',
        purchasedAt: new Date().toISOString(),
      }

      db.orders.unshift(created)
      db.seatLocks = db.seatLocks.filter((l) => !(l.sessionId === sessionId && seats.includes(l.seatId)))
      return created
    })

    res.status(201).json({ order })
  } catch (err) {
    next(err)
  }
})

bookingsRouter.get('/my-orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id
  const db = ensureDatabase()
  const orders = db.orders.filter((o) => o.userId === userId)
  res.json({ orders })
})
