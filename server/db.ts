import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, 'data')
const DB_FILE = path.join(DATA_DIR, 'cineteste.db.json')

export type UserRole = 'user' | 'admin'

export interface DbUser {
  id: string
  name: string
  email: string
  passwordHash: string
  role: UserRole
  phone?: string
  preferredCinemaId?: string
  createdAt: string
}

export interface PasswordResetRecord {
  email: string
  code: string
  expiresAt: number
  attempts: number
}

export interface DbCinema {
  id: string
  name: string
  city: string
  address: string
  hours: string
}

export interface DbRoom {
  id: string
  cinemaId: string
  number: number
  name: string
  technology: 'Laser 4K' | 'IMAX Laser' | 'Sala VIP Dolby Atmos'
  rows: number
  cols: number
  priceMultiplier: number
}

export interface DbMovie {
  id: string
  title: string
  tagline?: string
  overview: string
  genres: string[]
  duration?: number
  rating?: 'L' | '10' | '12' | '14' | '16' | '18'
  year?: number
  director?: string
  cast: string[]
  poster?: string
  backdrop?: string
  trailer?: string
  score?: number
  featured: boolean
  active: boolean
  palette: [string, string, string]
  motif?: 'orb' | 'rails' | 'waves' | 'orbit' | 'eclipse' | 'gears'
  times?: string[]
  createdAt: string
}

export interface DbSession {
  id: string
  filmId: string
  cinemaId: string
  roomId: string
  roomNumber: number
  date: string
  time: string
  format: 'Legendado' | 'Dublado'
}

export interface SeatLock {
  sessionId: string
  seatId: string
  ownerId: string
  expiresAt: number
}

export interface SeatBlock {
  sessionId: string
  seatId: string
  reason: string
}

export interface PricingConfig {
  inteira: number
  meia: number
  vipSurcharge: number
  imaxSurcharge: number
  lockTtlSeconds: number
}

export interface DbSnack {
  id: string
  name: string
  description: string
  price: number
  category: 'Pipoca' | 'Combos' | 'Bebidas' | 'Doces'
  size?: 'P' | 'M' | 'G'
  cups?: 1 | 2
  active: boolean
}

export interface OrderSnackItem {
  id: string
  name: string
  qty: number
  unitPrice: number
}

export interface DbOrder {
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

export interface DatabaseSchema {
  version: number
  users: DbUser[]
  passwordResets: PasswordResetRecord[]
  cinemas: DbCinema[]
  rooms: DbRoom[]
  customMovies: DbMovie[]
  customSessions: DbSession[]
  seatLocks: SeatLock[]
  seatBlocks: SeatBlock[]
  pricing: PricingConfig
  snacks: DbSnack[]
  orders: DbOrder[]
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':')
  if (!salt || !key) return false
  const derived = crypto.scryptSync(password, salt, 64)
  const keyBuf = Buffer.from(key, 'hex')
  if (derived.length !== keyBuf.length) return false
  return crypto.timingSafeEqual(derived, keyBuf)
}

function defaultSeed(): DatabaseSchema {
  const now = new Date().toISOString()
  const isProd = process.env.NODE_ENV === 'production'
  const enableDemo = !isProd || process.env.ENABLE_DEMO_ACCOUNTS === 'true'

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@cineteste.com.br').trim().toLowerCase()
  let adminPassword = process.env.ADMIN_PASSWORD?.trim() ?? ''
  if (!adminPassword) {
    if (isProd) {
      adminPassword = crypto.randomBytes(18).toString('base64url')
      console.warn(
        `[CineTeste Security] ADMIN_PASSWORD não definida em produção. Senha inicial gerada para ${adminEmail}: ${adminPassword}`,
      )
    } else {
      adminPassword = 'admin123'
    }
  }

  const users: DbUser[] = [
    {
      id: 'usr-admin-01',
      name: 'Administrador CineTeste',
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      role: 'admin',
      phone: '(11) 99999-0001',
      preferredCinemaId: 'ct-paulista',
      createdAt: now,
    },
  ]

  if (enableDemo) {
    users.push({
      id: 'usr-demo-01',
      name: 'Marina Silva',
      email: 'cliente@cineteste.com.br',
      passwordHash: hashPassword('cliente123'),
      role: 'user',
      phone: '(11) 98888-2026',
      preferredCinemaId: 'ct-paulista',
      createdAt: now,
    })
  }

  return {
    version: 1,
    users,
    passwordResets: [],
    cinemas: [
      {
        id: 'ct-paulista',
        name: 'CineTeste Paulista',
        city: 'São Paulo · SP',
        address: 'Av. Paulista, 1578 — Bela Vista, São Paulo',
        hours: 'Todos os dias, das 11h às 00h30',
      },
      {
        id: 'ct-barra',
        name: 'CineTeste Barra Ocean',
        city: 'Rio de Janeiro · RJ',
        address: 'Av. das Américas, 4666 — Barra da Tijuca, Rio de Janeiro',
        hours: 'Todos os dias, das 12h às 00h30',
      },
      {
        id: 'ct-jardins',
        name: 'CineTeste Jardins VIP',
        city: 'São Paulo · SP',
        address: 'Rua Oscar Freire, 920 — Jardins, São Paulo',
        hours: 'Todos os dias, das 13h às 01h00',
      },
    ],
    rooms: [
      { id: 'room-p1', cinemaId: 'ct-paulista', number: 1, name: 'Sala 1 · Laser 4K', technology: 'Laser 4K', rows: 10, cols: 12, priceMultiplier: 1.0 },
      { id: 'room-p2', cinemaId: 'ct-paulista', number: 2, name: 'Sala 2 · IMAX Laser', technology: 'IMAX Laser', rows: 10, cols: 12, priceMultiplier: 1.25 },
      { id: 'room-p3', cinemaId: 'ct-paulista', number: 3, name: 'Sala 3 · VIP Atmos', technology: 'Sala VIP Dolby Atmos', rows: 10, cols: 12, priceMultiplier: 1.4 },
      { id: 'room-b1', cinemaId: 'ct-barra', number: 1, name: 'Sala 1 · Laser 4K', technology: 'Laser 4K', rows: 10, cols: 12, priceMultiplier: 1.0 },
      { id: 'room-b2', cinemaId: 'ct-barra', number: 2, name: 'Sala 2 · IMAX Laser', technology: 'IMAX Laser', rows: 10, cols: 12, priceMultiplier: 1.25 },
      { id: 'room-j1', cinemaId: 'ct-jardins', number: 1, name: 'Sala 1 · VIP Atmos', technology: 'Sala VIP Dolby Atmos', rows: 10, cols: 12, priceMultiplier: 1.4 },
      { id: 'room-j2', cinemaId: 'ct-jardins', number: 2, name: 'Sala 2 · Laser 4K', technology: 'Laser 4K', rows: 10, cols: 12, priceMultiplier: 1.0 },
    ],
    customMovies: [],
    customSessions: [],
    seatLocks: [],
    seatBlocks: [],
    pricing: {
      inteira: 48,
      meia: 24,
      vipSurcharge: 18,
      imaxSurcharge: 12,
      lockTtlSeconds: 600,
    },
    snacks: [
      { id: 'pipoca-p', name: 'Pipoca Pequena', description: 'Salgada na hora com manteiga clarificada.', price: 19, category: 'Pipoca', size: 'P', active: true },
      { id: 'pipoca-m', name: 'Pipoca Média', description: 'Salgada ou caramelizada. Ideal para um.', price: 25, category: 'Pipoca', size: 'M', active: true },
      { id: 'pipoca-g', name: 'Pipoca Grande CineTeste', description: 'Balde colecionável azul-elétrico. Para dividir.', price: 32, category: 'Pipoca', size: 'G', active: true },
      { id: 'combo-solo', name: 'Combo Solo Electric', description: 'Pipoca média + bebida 500 ml.', price: 36, category: 'Combos', size: 'M', cups: 1, active: true },
      { id: 'combo-dupla', name: 'Combo Dupla Premier', description: 'Pipoca grande + 2 bebidas 500 ml.', price: 56, category: 'Combos', size: 'G', cups: 2, active: true },
      { id: 'refri', name: 'Refrigerante Gelado', description: '500 ml, normal ou zero açúcar.', price: 12, category: 'Bebidas', active: true },
      { id: 'agua', name: 'Água Mineral Crystal', description: '500 ml, com ou sem gás.', price: 7, category: 'Bebidas', active: true },
      { id: 'cha', name: 'Chá Gelado Artesanal', description: 'Pêssego ou limão siciliano, 450 ml.', price: 12, category: 'Bebidas', active: true },
      { id: 'chocolate', name: 'Chocolate Belga ao Leite', description: 'Barra artesanal de 90 g.', price: 12, category: 'Doces', active: true },
      { id: 'gomas', name: 'Balas de Goma CineMix', description: 'Sortidas, embalagem 120 g.', price: 10, category: 'Doces', active: true },
      { id: 'nachos', name: 'Nachos Supreme', description: 'Tortilhas crocantes com cheddar quente.', price: 26, category: 'Doces', active: true },
    ],
    orders: [],
  }
}

let cache: DatabaseSchema | null = null

export function ensureDatabase(): DatabaseSchema {
  if (cache) return cache
  fs.mkdirSync(DATA_DIR, { recursive: true })
  if (!fs.existsSync(DB_FILE)) {
    cache = defaultSeed()
    persistDatabase(cache)
    return cache
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8')
    cache = JSON.parse(raw) as DatabaseSchema
  } catch {
    cache = defaultSeed()
    persistDatabase(cache)
  }
  return cache
}

export function persistDatabase(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8')
  fs.renameSync(tmpFile, DB_FILE)
  cache = db
}

export function mutateDatabase<T>(fn: (db: DatabaseSchema) => T): T {
  const db = ensureDatabase()
  const now = Date.now()
  db.seatLocks = db.seatLocks.filter((l) => l.expiresAt > now)
  db.passwordResets = db.passwordResets.filter((r) => r.expiresAt > now)
  const result = fn(db)
  persistDatabase(db)
  return result
}
