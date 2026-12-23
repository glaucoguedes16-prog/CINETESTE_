import crypto from 'node:crypto'
import { Router } from 'express'
import { ensureDatabase, mutateDatabase, type DbCinema, type DbMovie, type DbRoom, type DbSession, type DbSnack } from '../db.ts'
import { requireAdmin, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts'
import { HttpError } from '../middleware/errorHandler.ts'

export const adminRouter = Router()

const VALID_SEAT_RE = /^[A-J](1[0-2]|[1-9])$/

adminRouter.use(requireAuth, requireAdmin)

adminRouter.get('/dashboard', (_req, res) => {
  const db = ensureDatabase()
  const activeOrders = db.orders.filter((o) => o.status !== 'cancelled')
  const totalRevenue = activeOrders.reduce((acc, o) => acc + o.total, 0)
  const ticketsSold = activeOrders.reduce((acc, o) => acc + o.seats.length, 0)

  res.json({
    metrics: {
      totalRevenue,
      ticketsSold,
      ordersCount: activeOrders.length,
      usersCount: db.users.length,
      cinemasCount: db.cinemas.length,
      roomsCount: db.rooms.length,
      customMoviesCount: db.customMovies.length,
      customSessionsCount: db.customSessions.length,
    },
    cinemas: db.cinemas,
    rooms: db.rooms,
    customMovies: db.customMovies,
    customSessions: db.customSessions,
    seatBlocks: db.seatBlocks,
    pricing: db.pricing,
    snacks: db.snacks,
    orders: db.orders,
    users: db.users.map(({ passwordHash: _pw, ...u }) => u),
  })
})

// Movies CRUD
adminRouter.post('/movies', (req, res, next) => {
  try {
    const title = String(req.body?.title ?? '').trim()
    const overview = String(req.body?.overview ?? '').trim()
    if (!title || !overview) throw new HttpError(400, 'Título e sinopse são obrigatórios.')

    const movie = mutateDatabase((db) => {
      const created: DbMovie = {
        id: `ct-movie-${crypto.randomUUID().slice(0, 6)}`,
        title,
        tagline: req.body?.tagline ? String(req.body.tagline).trim() : undefined,
        overview,
        genres: Array.isArray(req.body?.genres) ? req.body.genres.map(String) : ['Ficção científica'],
        duration: req.body?.duration ? Number(req.body.duration) : 120,
        rating: req.body?.rating || '14',
        year: req.body?.year ? Number(req.body.year) : 2026,
        director: req.body?.director ? String(req.body.director).trim() : undefined,
        cast: Array.isArray(req.body?.cast) ? req.body.cast.map(String) : [],
        poster: req.body?.poster ? String(req.body.poster).trim() : undefined,
        backdrop: req.body?.backdrop ? String(req.body.backdrop).trim() : undefined,
        trailer: req.body?.trailer ? String(req.body.trailer).trim() : undefined,
        score: req.body?.score ? Number(req.body.score) : 8.5,
        featured: Boolean(req.body?.featured),
        active: true,
        palette: ['#040c1f', '#1d4ed8', '#38bdf8'],
        motif: 'orb',
        times: ['14:30', '17:45', '20:30', '22:45'],
        createdAt: new Date().toISOString(),
      }
      db.customMovies.unshift(created)
      return created
    })

    res.status(201).json({ movie })
  } catch (err) {
    next(err)
  }
})

adminRouter.patch('/movies/:id', (req, res, next) => {
  try {
    const movie = mutateDatabase((db) => {
      const m = db.customMovies.find((x) => x.id === req.params.id)
      if (!m) throw new HttpError(404, 'Filme não encontrado.')
      if (req.body.title !== undefined) m.title = String(req.body.title).trim()
      if (req.body.overview !== undefined) m.overview = String(req.body.overview).trim()
      if (req.body.featured !== undefined) m.featured = Boolean(req.body.featured)
      if (req.body.active !== undefined) m.active = Boolean(req.body.active)
      if (req.body.rating !== undefined) m.rating = req.body.rating
      if (req.body.duration !== undefined) m.duration = Number(req.body.duration)
      return m
    })
    res.json({ movie })
  } catch (err) {
    next(err)
  }
})

adminRouter.delete('/movies/:id', (req, res) => {
  mutateDatabase((db) => {
    db.customMovies = db.customMovies.filter((m) => m.id !== req.params.id)
  })
  res.json({ ok: true })
})

// Cinemas & Rooms CRUD
adminRouter.post('/cinemas', (req, res, next) => {
  try {
    const name = String(req.body?.name ?? '').trim()
    const city = String(req.body?.city ?? '').trim()
    const address = String(req.body?.address ?? '').trim()
    if (!name || !city || !address) throw new HttpError(400, 'Preencha nome, cidade e endereço do cinema.')

    const cinema = mutateDatabase((db) => {
      const created: DbCinema = {
        id: `ct-${crypto.randomUUID().slice(0, 6)}`,
        name,
        city,
        address,
        hours: String(req.body?.hours ?? 'Todos os dias, das 11h às 00h30'),
      }
      db.cinemas.push(created)
      return created
    })
    res.status(201).json({ cinema })
  } catch (err) {
    next(err)
  }
})

adminRouter.delete('/cinemas/:id', (req, res) => {
  mutateDatabase((db) => {
    db.cinemas = db.cinemas.filter((c) => c.id !== req.params.id)
    db.rooms = db.rooms.filter((r) => r.cinemaId !== req.params.id)
  })
  res.json({ ok: true })
})

adminRouter.post('/rooms', (req, res, next) => {
  try {
    const cinemaId = String(req.body?.cinemaId ?? '')
    const name = String(req.body?.name ?? '').trim()
    if (!cinemaId || !name) throw new HttpError(400, 'Cinema e nome da sala são obrigatórios.')

    const room = mutateDatabase((db) => {
      const existingRooms = db.rooms.filter((r) => r.cinemaId === cinemaId)
      const created: DbRoom = {
        id: `room-${crypto.randomUUID().slice(0, 6)}`,
        cinemaId,
        number: Number(req.body?.number ?? existingRooms.length + 1),
        name,
        technology: req.body?.technology || 'Laser 4K',
        rows: 10,
        cols: 12,
        priceMultiplier: Number(req.body?.priceMultiplier ?? 1.0),
      }
      db.rooms.push(created)
      return created
    })
    res.status(201).json({ room })
  } catch (err) {
    next(err)
  }
})

adminRouter.delete('/rooms/:id', (req, res) => {
  mutateDatabase((db) => {
    db.rooms = db.rooms.filter((r) => r.id !== req.params.id)
  })
  res.json({ ok: true })
})

// Sessions CRUD (uses canonical '__' delimiter expected by catalog.ts getSession)
adminRouter.post('/sessions', (req, res, next) => {
  try {
    const filmId = String(req.body?.filmId ?? '').trim()
    const cinemaId = String(req.body?.cinemaId ?? '').trim()
    const roomId = String(req.body?.roomId ?? '').trim()
    const date = String(req.body?.date ?? '').trim()
    const time = String(req.body?.time ?? '').trim()
    const format = req.body?.format === 'Dublado' ? 'Dublado' : 'Legendado'

    if (!filmId || !cinemaId || !roomId || !date || !time) {
      throw new HttpError(400, 'Informe filme, cinema, sala, data e horário da sessão.')
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      throw new HttpError(400, 'Formato de data (AAAA-MM-DD) ou horário (HH:MM) inválido.')
    }

    const session = mutateDatabase((db) => {
      const room = db.rooms.find((r) => r.id === roomId)
      const roomNumber = room?.number ?? 1
      const id = `${filmId}__${cinemaId}__${date}__${time.replace(':', '')}__${roomNumber}${format[0]}`
      const created: DbSession = {
        id,
        filmId,
        cinemaId,
        roomId,
        roomNumber,
        date,
        time,
        format,
      }
      db.customSessions = db.customSessions.filter((s) => s.id !== id)
      db.customSessions.unshift(created)
      return created
    })

    res.status(201).json({ session })
  } catch (err) {
    next(err)
  }
})

adminRouter.delete('/sessions/:id', (req, res) => {
  mutateDatabase((db) => {
    db.customSessions = db.customSessions.filter((s) => s.id !== req.params.id)
  })
  res.json({ ok: true })
})

// Seat Blocks
adminRouter.post('/sessions/:sessionId/seat-block', (req, res, next) => {
  try {
    const { sessionId } = req.params
    const seatId = String(req.body?.seatId ?? '').toUpperCase().trim()
    const blocked = Boolean(req.body?.blocked)
    const reason = String(req.body?.reason ?? 'Bloqueio Administrativo').trim()

    if (!VALID_SEAT_RE.test(seatId)) {
      throw new HttpError(400, 'Código de poltrona inválido (use A1 a J12).')
    }

    mutateDatabase((db) => {
      db.seatBlocks = db.seatBlocks.filter((b) => !(b.sessionId === sessionId && b.seatId === seatId))
      if (blocked && seatId) {
        db.seatBlocks.push({ sessionId, seatId, reason })
      }
    })

    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// Pricing & Snacks
adminRouter.put('/pricing', (req, res) => {
  const pricing = mutateDatabase((db) => {
    if (req.body?.inteira !== undefined) db.pricing.inteira = Math.max(1, Number(req.body.inteira))
    if (req.body?.meia !== undefined) db.pricing.meia = Math.max(1, Number(req.body.meia))
    if (req.body?.vipSurcharge !== undefined) db.pricing.vipSurcharge = Math.max(0, Number(req.body.vipSurcharge))
    if (req.body?.imaxSurcharge !== undefined) db.pricing.imaxSurcharge = Math.max(0, Number(req.body.imaxSurcharge))
    return db.pricing
  })
  res.json({ pricing })
})

adminRouter.post('/snacks', (req, res, next) => {
  try {
    const name = String(req.body?.name ?? '').trim()
    const description = String(req.body?.description ?? '').trim()
    const price = Number(req.body?.price ?? 0)
    if (!name || price <= 0) throw new HttpError(400, 'Nome e preço válido são obrigatórios.')

    const snack = mutateDatabase((db) => {
      const created: DbSnack = {
        id: `snack-${crypto.randomUUID().slice(0, 6)}`,
        name,
        description: description || 'Item exclusivo CineTeste.',
        price,
        category: req.body?.category || 'Combos',
        active: true,
      }
      db.snacks.push(created)
      return created
    })
    res.status(201).json({ snack })
  } catch (err) {
    next(err)
  }
})

adminRouter.delete('/snacks/:id', (req, res) => {
  mutateDatabase((db) => {
    db.snacks = db.snacks.filter((s) => s.id !== req.params.id)
  })
  res.json({ ok: true })
})

// Orders & Tickets management
adminRouter.patch('/orders/:code/status', (req, res, next) => {
  try {
    const status = req.body?.status
    if (!['confirmed', 'checked_in', 'cancelled'].includes(status)) {
      throw new HttpError(400, 'Status inválido.')
    }
    const order = mutateDatabase((db) => {
      const found = db.orders.find((o) => o.code === req.params.code)
      if (!found) throw new HttpError(404, 'Pedido não encontrado.')
      found.status = status
      return found
    })
    res.json({ order })
  } catch (err) {
    next(err)
  }
})

// Users management (with self-demotion & last-admin protection)
adminRouter.patch('/users/:id/role', (req: AuthenticatedRequest, res, next) => {
  try {
    const role = req.body?.role === 'admin' ? 'admin' : 'user'
    const updated = mutateDatabase((db) => {
      const target = db.users.find((u) => u.id === req.params.id)
      if (!target) throw new HttpError(404, 'Usuário não encontrado.')
      if (target.id === req.authUser!.id && role !== 'admin') {
        throw new HttpError(400, 'Você não pode remover sua própria permissão de administrador.')
      }
      if (target.role === 'admin' && role !== 'admin') {
        const adminCount = db.users.filter((u) => u.role === 'admin').length
        if (adminCount <= 1) {
          throw new HttpError(400, 'O sistema precisa manter pelo menos um administrador ativo.')
        }
      }
      target.role = role
      const { passwordHash: _pw, ...safe } = target
      return safe
    })
    res.json({ user: updated })
  } catch (err) {
    next(err)
  }
})
