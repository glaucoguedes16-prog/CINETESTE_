import {
  DEFAULT_CINEMAS,
  DEFAULT_PRICING,
  DEFAULT_ROOMS,
  SNACKS,
  type CinemaUnit,
  type CustomSessionInput,
  type Film,
  type PricingConfig,
  type RoomUnit,
  type Snack,
} from '../data/catalog'

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const LOCAL_DB_KEY = 'cineteste-full-db-v2'

export type UserRole = 'user' | 'admin'

export interface UserProfile {
  id: string
  name: string
  email: string
  role: UserRole
  phone?: string
  preferredCinemaId?: string
  createdAt: string
}

export interface OrderSnackItem {
  id: string
  name: string
  qty: number
  unitPrice: number
}

export interface OrderRecord {
  code: string
  userId: string
  userName: string
  userEmail: string
  sessionId: string
  cinemaId: string
  cinemaName: string
  filmId: string
  filmTitle: string
  poster?: string
  date: string
  time: string
  room: number
  roomName: string
  format: string
  seats: string[]
  inteiraQty: number
  meiaQty: number
  snacks: OrderSnackItem[]
  paymentMethod: string
  total: number
  status: 'confirmed' | 'checked_in' | 'cancelled'
  purchasedAt: string
}

export interface SeatStatusResponse {
  sessionId: string
  bookedSeats: string[]
  blockedSeats: string[]
  lockedByOthers: string[]
  myLocks: { sessionId: string; seatId: string; ownerId: string; expiresAt: number }[]
}

export interface SeatBlockRecord {
  sessionId: string
  seatId: string
  reason: string
}

export interface CatalogOverview {
  cinemas: CinemaUnit[]
  rooms: RoomUnit[]
  pricing: PricingConfig
  snacks: Snack[]
  customMovies: Film[]
  customSessions: CustomSessionInput[]
}

export interface AdminDashboardData extends CatalogOverview {
  metrics: {
    totalRevenue: number
    ticketsSold: number
    ordersCount: number
    usersCount: number
    cinemasCount: number
    roomsCount: number
    customMoviesCount: number
    customSessionsCount: number
  }
  seatBlocks: SeatBlockRecord[]
  orders: OrderRecord[]
  users: UserProfile[]
}

// ---------------------------------------------------------------------------
// Salted Web Crypto SHA-256 helper for static/offline fallback mode
// ---------------------------------------------------------------------------
async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text)
    const buf = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

async function hashLocalPassword(password: string): Promise<string> {
  const saltBytes = new Uint8Array(12)
  crypto.getRandomValues(saltBytes)
  const salt = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  const digest = await sha256Hex(`${salt}:${password}`)
  return `sha256:${salt}:${digest}`
}

async function verifyLocalPassword(password: string, stored: string): Promise<boolean> {
  if (!stored.startsWith('sha256:')) return false
  const [, salt, expected] = stored.split(':')
  if (!salt || !expected) return false
  const actual = await sha256Hex(`${salt}:${password}`)
  return actual === expected
}

interface LocalStoreSchema {
  users: (UserProfile & { passwordHash: string })[]
  passwordResets: { email: string; code: string; expiresAt: number }[]
  cinemas: CinemaUnit[]
  rooms: RoomUnit[]
  customMovies: Film[]
  customSessions: CustomSessionInput[]
  seatLocks: { sessionId: string; seatId: string; ownerId: string; expiresAt: number }[]
  seatBlocks: SeatBlockRecord[]
  pricing: PricingConfig
  snacks: Snack[]
  orders: OrderRecord[]
}

async function loadLocalStore(): Promise<LocalStoreSchema> {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStoreSchema
      const now = Date.now()
      parsed.seatLocks = (parsed.seatLocks ?? []).filter((l) => l.expiresAt > now)
      parsed.passwordResets = (parsed.passwordResets ?? []).filter((r) => r.expiresAt > now)
      parsed.snacks = (parsed.snacks ?? []).map((s) => {
        const { active = true, ...rest } = s
        return { ...rest, active }
      })
      return parsed
    }
  } catch {
    // ignore storage errors
  }
  const now = new Date().toISOString()
  const seed: LocalStoreSchema = {
    users: [
      {
        id: 'usr-admin-01',
        name: 'Administrador CineTeste',
        email: 'admin@cineteste.com.br',
        passwordHash: await hashLocalPassword('admin123'),
        role: 'admin',
        phone: '(11) 99999-0001',
        preferredCinemaId: 'ct-paulista',
        createdAt: now,
      },
      {
        id: 'usr-demo-01',
        name: 'Marina Silva',
        email: 'cliente@cineteste.com.br',
        passwordHash: await hashLocalPassword('cliente123'),
        role: 'user',
        phone: '(11) 98888-2026',
        preferredCinemaId: 'ct-paulista',
        createdAt: now,
      },
    ],
    passwordResets: [],
    cinemas: DEFAULT_CINEMAS,
    rooms: DEFAULT_ROOMS,
    customMovies: [],
    customSessions: [],
    seatLocks: [],
    seatBlocks: [],
    pricing: DEFAULT_PRICING,
    snacks: SNACKS.map((s) => {
      const { active = true, ...rest } = s
      return { ...rest, active }
    }),
    orders: [],
  }
  saveLocalStore(seed)
  return seed
}

function saveLocalStore(db: LocalStoreSchema) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db))
  } catch {
    // ignore quota errors
  }
}

let serverAvailableCache: boolean | null = null
let serverCheckInFlight: Promise<boolean> | null = null

async function isServerOnline(): Promise<boolean> {
  if (serverAvailableCache !== null) return serverAvailableCache
  if (serverCheckInFlight) return serverCheckInFlight

  serverCheckInFlight = (async () => {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), 900)
    try {
      const res = await fetch(`${API_BASE}/api/health`, { signal: ctrl.signal })
      const isJson = res.headers.get('content-type')?.includes('application/json') ?? false
      const online = res.ok && isJson
      serverAvailableCache = online
      return online
    } catch {
      serverAvailableCache = false
      return false
    } finally {
      window.clearTimeout(timer)
      serverCheckInFlight = null
    }
  })()

  return serverCheckInFlight
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Erro HTTP ${res.status}`)
  return data as T
}

export const cineApi = {
  async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    if (await isServerOnline()) {
      return request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    }
    const db = await loadLocalStore()
    const found = db.users.find((u) => u.email === email.trim().toLowerCase())
    if (!found || !(await verifyLocalPassword(password, found.passwordHash))) {
      throw new Error('E-mail ou senha incorretos.')
    }
    const { passwordHash: _pw, ...user } = found
    return { token: `local.${btoa(user.id)}`, user }
  },

  async register(payload: { name: string; email: string; password: string; phone?: string }): Promise<{ token: string; user: UserProfile }> {
    if (await isServerOnline()) {
      return request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) })
    }
    const db = await loadLocalStore()
    const email = payload.email.trim().toLowerCase()
    if (db.users.some((u) => u.email === email)) throw new Error('Este e-mail já está cadastrado no CineTeste.')
    const created: UserProfile & { passwordHash: string } = {
      id: `usr-${Math.random().toString(36).slice(2, 9)}`,
      name: payload.name.trim(),
      email,
      passwordHash: await hashLocalPassword(payload.password),
      role: 'user',
      phone: payload.phone?.trim() || undefined,
      preferredCinemaId: 'ct-paulista',
      createdAt: new Date().toISOString(),
    }
    db.users.push(created)
    saveLocalStore(db)
    const { passwordHash: _pw, ...user } = created
    return { token: `local.${btoa(user.id)}`, user }
  },

  async updateProfile(
    token: string,
    userId: string,
    payload: { name?: string; email?: string; phone?: string; preferredCinemaId?: string; newPassword?: string },
  ): Promise<{ token: string; user: UserProfile }> {
    if (await isServerOnline()) {
      return request('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }, token)
    }
    const db = await loadLocalStore()
    const idx = db.users.findIndex((u) => u.id === userId)
    if (idx === -1) throw new Error('Usuário não encontrado.')
    const target = db.users[idx]
    if (payload.email && payload.email !== target.email && db.users.some((u) => u.email === payload.email)) {
      throw new Error('Este e-mail já está em uso.')
    }
    if (payload.name) target.name = payload.name
    if (payload.email) target.email = payload.email
    if (payload.phone !== undefined) target.phone = payload.phone || undefined
    if (payload.preferredCinemaId) target.preferredCinemaId = payload.preferredCinemaId
    if (payload.newPassword && payload.newPassword.length >= 6) {
      target.passwordHash = await hashLocalPassword(payload.newPassword)
    }
    db.users[idx] = target
    saveLocalStore(db)
    const { passwordHash: _pw, ...user } = target
    return { token, user }
  },

  async forgotPassword(email: string): Promise<{ message: string; demoResetCode?: string }> {
    if (await isServerOnline()) {
      return request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
    }
    const db = await loadLocalStore()
    const clean = email.trim().toLowerCase()
    if (!db.users.some((u) => u.email === clean)) throw new Error('Nenhuma conta encontrada com este e-mail.')
    const code = String(Math.floor(100000 + Math.random() * 900000))
    db.passwordResets = db.passwordResets.filter((r) => r.email !== clean)
    db.passwordResets.push({ email: clean, code, expiresAt: Date.now() + 15 * 60 * 1000 })
    saveLocalStore(db)
    return { message: 'Código de recuperação gerado com sucesso.', demoResetCode: code }
  },

  async resetPassword(email: string, code: string, newPassword: string): Promise<{ message: string }> {
    if (await isServerOnline()) {
      return request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, code, newPassword }) })
    }
    const db = await loadLocalStore()
    const clean = email.trim().toLowerCase()
    const valid = db.passwordResets.find((r) => r.email === clean && r.code === code.trim() && r.expiresAt > Date.now())
    if (!valid) throw new Error('Código inválido ou expirado.')
    const user = db.users.find((u) => u.email === clean)
    if (!user) throw new Error('Usuário não encontrado.')
    user.passwordHash = await hashLocalPassword(newPassword)
    db.passwordResets = db.passwordResets.filter((r) => r.email !== clean)
    saveLocalStore(db)
    return { message: 'Senha redefinida com sucesso.' }
  },

  async getCatalogOverview(): Promise<CatalogOverview> {
    if (await isServerOnline()) {
      return request('/api/catalog/overview')
    }
    const db = await loadLocalStore()
    return {
      cinemas: db.cinemas,
      rooms: db.rooms,
      pricing: db.pricing,
      snacks: db.snacks.filter((s) => s.active !== false),
      customMovies: db.customMovies,
      customSessions: db.customSessions,
    }
  },

  async getSessionSeats(sessionId: string, ownerId: string): Promise<SeatStatusResponse> {
    if (await isServerOnline()) {
      return request(`/api/bookings/sessions/${encodeURIComponent(sessionId)}/seats?ownerId=${encodeURIComponent(ownerId)}`)
    }
    const db = await loadLocalStore()
    const now = Date.now()
    const bookedSeats = new Set<string>()
    for (const o of db.orders) {
      if (o.sessionId === sessionId && o.status !== 'cancelled') {
        for (const s of o.seats) bookedSeats.add(s)
      }
    }
    const blockedSeats = db.seatBlocks.filter((b) => b.sessionId === sessionId).map((b) => b.seatId)
    const activeLocks = db.seatLocks.filter((l) => l.sessionId === sessionId && l.expiresAt > now)
    return {
      sessionId,
      bookedSeats: Array.from(bookedSeats),
      blockedSeats,
      lockedByOthers: activeLocks.filter((l) => l.ownerId !== ownerId).map((l) => l.seatId),
      myLocks: activeLocks.filter((l) => l.ownerId === ownerId),
    }
  },

  async lockSeats(sessionId: string, seats: string[], ownerId: string): Promise<{ seats: string[]; expiresAt: number }> {
    if (await isServerOnline()) {
      return request(`/api/bookings/sessions/${encodeURIComponent(sessionId)}/lock`, {
        method: 'POST',
        body: JSON.stringify({ seats, ownerId }),
      })
    }
    const db = await loadLocalStore()
    const now = Date.now()
    const expiresAt = now + (db.pricing.lockTtlSeconds || 600) * 1000
    const booked = new Set<string>()
    for (const o of db.orders) {
      if (o.sessionId === sessionId && o.status !== 'cancelled') {
        for (const s of o.seats) booked.add(s)
      }
    }
    const blocked = new Set(db.seatBlocks.filter((b) => b.sessionId === sessionId).map((b) => b.seatId))
    const others = new Set(
      db.seatLocks.filter((l) => l.sessionId === sessionId && l.ownerId !== ownerId && l.expiresAt > now).map((l) => l.seatId),
    )
    for (const seat of seats) {
      if (booked.has(seat) || blocked.has(seat)) throw new Error(`A poltrona ${seat} não está mais disponível.`)
      if (others.has(seat)) throw new Error(`A poltrona ${seat} está temporariamente reservada por outro cliente.`)
    }
    db.seatLocks = db.seatLocks.filter((l) => !(l.sessionId === sessionId && l.ownerId === ownerId))
    for (const seat of seats) {
      db.seatLocks.push({ sessionId, seatId: seat, ownerId, expiresAt })
    }
    saveLocalStore(db)
    return { seats, expiresAt }
  },

  async releaseLocks(sessionId: string, ownerId: string): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/bookings/sessions/${encodeURIComponent(sessionId)}/lock?ownerId=${encodeURIComponent(ownerId)}`, {
        method: 'DELETE',
      })
      return
    }
    const db = await loadLocalStore()
    db.seatLocks = db.seatLocks.filter((l) => !(l.sessionId === sessionId && l.ownerId === ownerId))
    saveLocalStore(db)
  },

  async createOrder(
    token: string,
    user: UserProfile,
    payload: Omit<OrderRecord, 'code' | 'userId' | 'userName' | 'userEmail' | 'status' | 'purchasedAt'> & { ownerId: string },
  ): Promise<{ order: OrderRecord }> {
    if (await isServerOnline()) {
      return request('/api/bookings/orders', { method: 'POST', body: JSON.stringify(payload) }, token)
    }
    const db = await loadLocalStore()
    const now = Date.now()
    const booked = new Set<string>()
    for (const o of db.orders) {
      if (o.sessionId === payload.sessionId && o.status !== 'cancelled') {
        for (const s of o.seats) booked.add(s)
      }
    }
    const blocked = new Set(db.seatBlocks.filter((b) => b.sessionId === payload.sessionId).map((b) => b.seatId))
    const others = new Set(
      db.seatLocks
        .filter((l) => l.sessionId === payload.sessionId && l.ownerId !== payload.ownerId && l.expiresAt > now)
        .map((l) => l.seatId),
    )
    for (const seat of payload.seats) {
      if (booked.has(seat) || blocked.has(seat) || others.has(seat)) {
        throw new Error(`Conflito de reserva: a poltrona ${seat} já foi ocupada.`)
      }
    }
    const code = 'CT-' + Math.random().toString(36).slice(2, 8).toUpperCase()
    const order: OrderRecord = {
      ...payload,
      code,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      status: 'confirmed',
      purchasedAt: new Date().toISOString(),
    }
    db.orders.unshift(order)
    db.seatLocks = db.seatLocks.filter((l) => !(l.sessionId === payload.sessionId && payload.seats.includes(l.seatId)))
    saveLocalStore(db)
    return { order }
  },

  async getMyOrders(token: string, userId: string): Promise<OrderRecord[]> {
    if (await isServerOnline()) {
      const res = await request<{ orders: OrderRecord[] }>('/api/bookings/my-orders', {}, token)
      return res.orders
    }
    const db = await loadLocalStore()
    return db.orders.filter((o) => o.userId === userId)
  },

  // Admin Operations
  async getAdminDashboard(token: string): Promise<AdminDashboardData> {
    if (await isServerOnline()) {
      return request('/api/admin/dashboard', {}, token)
    }
    const db = await loadLocalStore()
    const activeOrders = db.orders.filter((o) => o.status !== 'cancelled')
    return {
      metrics: {
        totalRevenue: activeOrders.reduce((s, o) => s + o.total, 0),
        ticketsSold: activeOrders.reduce((s, o) => s + o.seats.length, 0),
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
    }
  },

  async adminCreateMovie(token: string, payload: Partial<Film>): Promise<Film> {
    if (await isServerOnline()) {
      const res = await request<{ movie: Film }>('/api/admin/movies', { method: 'POST', body: JSON.stringify(payload) }, token)
      return res.movie
    }
    const db = await loadLocalStore()
    const created: Film = {
      id: `ct-movie-${Math.random().toString(36).slice(2, 7)}`,
      title: payload.title || 'Filme CineTeste',
      tagline: payload.tagline,
      overview: payload.overview || '',
      genres: payload.genres?.length ? payload.genres : ['Ficção científica'],
      duration: payload.duration || 120,
      rating: payload.rating || '14',
      year: payload.year || 2026,
      director: payload.director,
      cast: payload.cast || [],
      poster: payload.poster,
      backdrop: payload.backdrop,
      trailer: payload.trailer,
      score: payload.score || 8.5,
      featured: Boolean(payload.featured),
      isCustom: true,
      palette: ['#030b1e', '#1d4ed8', '#38bdf8'],
      motif: 'orb',
      times: ['14:30', '17:45', '20:30', '22:45'],
    }
    db.customMovies.unshift(created)
    saveLocalStore(db)
    return created
  },

  async adminDeleteMovie(token: string, id: string): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/admin/movies/${encodeURIComponent(id)}`, { method: 'DELETE' }, token)
      return
    }
    const db = await loadLocalStore()
    db.customMovies = db.customMovies.filter((m) => m.id !== id)
    saveLocalStore(db)
  },

  async adminCreateCinema(token: string, payload: Omit<CinemaUnit, 'id'>): Promise<CinemaUnit> {
    if (await isServerOnline()) {
      const res = await request<{ cinema: CinemaUnit }>('/api/admin/cinemas', { method: 'POST', body: JSON.stringify(payload) }, token)
      return res.cinema
    }
    const db = await loadLocalStore()
    const created: CinemaUnit = { id: `ct-${Math.random().toString(36).slice(2, 7)}`, ...payload }
    db.cinemas.push(created)
    saveLocalStore(db)
    return created
  },

  async adminDeleteCinema(token: string, id: string): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/admin/cinemas/${encodeURIComponent(id)}`, { method: 'DELETE' }, token)
      return
    }
    const db = await loadLocalStore()
    db.cinemas = db.cinemas.filter((c) => c.id !== id)
    db.rooms = db.rooms.filter((r) => r.cinemaId !== id)
    saveLocalStore(db)
  },

  async adminCreateRoom(token: string, payload: Omit<RoomUnit, 'id' | 'rows' | 'cols'>): Promise<RoomUnit> {
    if (await isServerOnline()) {
      const res = await request<{ room: RoomUnit }>('/api/admin/rooms', { method: 'POST', body: JSON.stringify(payload) }, token)
      return res.room
    }
    const db = await loadLocalStore()
    const created: RoomUnit = { id: `room-${Math.random().toString(36).slice(2, 7)}`, rows: 10, cols: 12, ...payload }
    db.rooms.push(created)
    saveLocalStore(db)
    return created
  },

  async adminDeleteRoom(token: string, id: string): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/admin/rooms/${encodeURIComponent(id)}`, { method: 'DELETE' }, token)
      return
    }
    const db = await loadLocalStore()
    db.rooms = db.rooms.filter((r) => r.id !== id)
    saveLocalStore(db)
  },

  async adminCreateSession(token: string, payload: Omit<CustomSessionInput, 'id'>): Promise<CustomSessionInput> {
    if (await isServerOnline()) {
      const res = await request<{ session: CustomSessionInput }>('/api/admin/sessions', { method: 'POST', body: JSON.stringify(payload) }, token)
      return res.session
    }
    const db = await loadLocalStore()
    const id = `${payload.filmId}__${payload.cinemaId}__${payload.date}__${payload.time.replace(':', '')}__${payload.roomNumber}${payload.format[0]}`
    const created: CustomSessionInput = { id, ...payload }
    db.customSessions = db.customSessions.filter((s) => s.id !== id)
    db.customSessions.unshift(created)
    saveLocalStore(db)
    return created
  },

  async adminDeleteSession(token: string, id: string): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/admin/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }, token)
      return
    }
    const db = await loadLocalStore()
    db.customSessions = db.customSessions.filter((s) => s.id !== id)
    saveLocalStore(db)
  },

  async adminToggleSeatBlock(token: string, sessionId: string, seatId: string, blocked: boolean, reason = 'Bloqueio Administrativo'): Promise<void> {
    if (await isServerOnline()) {
      await request(
        `/api/admin/sessions/${encodeURIComponent(sessionId)}/seat-block`,
        { method: 'POST', body: JSON.stringify({ seatId, blocked, reason }) },
        token,
      )
      return
    }
    const db = await loadLocalStore()
    db.seatBlocks = db.seatBlocks.filter((b) => !(b.sessionId === sessionId && b.seatId === seatId))
    if (blocked) db.seatBlocks.push({ sessionId, seatId, reason })
    saveLocalStore(db)
  },

  async adminUpdatePricing(token: string, pricing: Partial<PricingConfig>): Promise<PricingConfig> {
    if (await isServerOnline()) {
      const res = await request<{ pricing: PricingConfig }>('/api/admin/pricing', { method: 'PUT', body: JSON.stringify(pricing) }, token)
      return res.pricing
    }
    const db = await loadLocalStore()
    db.pricing = { ...db.pricing, ...pricing }
    saveLocalStore(db)
    return db.pricing
  },

  async adminCreateSnack(token: string, payload: Omit<Snack, 'id'>): Promise<Snack> {
    const { active = true, ...rest } = payload
    const normalized: Omit<Snack, 'id'> & { active: boolean } = { ...rest, active }
    if (await isServerOnline()) {
      const res = await request<{ snack: Snack }>('/api/admin/snacks', { method: 'POST', body: JSON.stringify(normalized) }, token)
      return res.snack
    }
    const db = await loadLocalStore()
    const created: Snack = { id: `snack-${Math.random().toString(36).slice(2, 7)}`, ...normalized }
    db.snacks.push(created)
    saveLocalStore(db)
    return created
  },

  async adminDeleteSnack(token: string, id: string): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/admin/snacks/${encodeURIComponent(id)}`, { method: 'DELETE' }, token)
      return
    }
    const db = await loadLocalStore()
    db.snacks = db.snacks.filter((s) => s.id !== id)
    saveLocalStore(db)
  },

  async adminUpdateOrderStatus(token: string, code: string, status: OrderRecord['status']): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/admin/orders/${encodeURIComponent(code)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, token)
      return
    }
    const db = await loadLocalStore()
    const order = db.orders.find((o) => o.code === code)
    if (order) order.status = status
    saveLocalStore(db)
  },

  async adminUpdateUserRole(token: string, id: string, role: UserRole): Promise<void> {
    if (await isServerOnline()) {
      await request(`/api/admin/users/${encodeURIComponent(id)}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, token)
      return
    }
    const db = await loadLocalStore()
    const user = db.users.find((u) => u.id === id)
    if (user) user.role = role
    saveLocalStore(db)
  },
}
