import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

test('Estrutura completa de arquivos do CineTeste está presente', () => {
  const required = [
    'package.json',
    'index.html',
    'vite.config.ts',
    'tsconfig.json',
    'tsconfig.app.json',
    'tsconfig.node.json',
    'tsconfig.server.json',
    'public/favicon.svg',
    'src/main.tsx',
    'src/App.tsx',
    'src/index.css',
    'src/pages/Home.tsx',
    'src/pages/MovieDetailsPage.tsx',
    'src/pages/SeatsPage.tsx',
    'src/pages/SnacksPage.tsx',
    'src/pages/PaymentPage.tsx',
    'src/pages/ConfirmedPage.tsx',
    'src/pages/MyTickets.tsx',
    'src/pages/ProfilePage.tsx',
    'src/pages/AdminPage.tsx',
    'src/components/Account.tsx',
    'src/components/Checkout.tsx',
    'src/components/Layout.tsx',
    'src/components/Poster.tsx',
    'src/components/RatingBadge.tsx',
    'src/components/Ticket.tsx',
    'src/components/ui.tsx',
    'src/three/Theater.tsx',
    'src/three/Room.tsx',
    'src/three/Seats.tsx',
    'src/three/SeatLabels.tsx',
    'src/three/Screen.tsx',
    'src/three/Lights.tsx',
    'src/three/CameraRig.tsx',
    'src/three/Popcorn.tsx',
    'src/three/layout.ts',
    'src/three/sceneStore.ts',
    'src/three/textures.ts',
    'src/services/api.ts',
    'src/store/account.ts',
    'src/store/booking.ts',
    'src/store/platform.ts',
    'src/data/catalog.ts',
    'src/data/tmdb.ts',
    'src/lib/format.ts',
    'src/lib/useReveal.ts',
    'server/index.ts',
    'server/db.ts',
    'server/middleware/auth.ts',
    'server/middleware/errorHandler.ts',
    'server/middleware/security.ts',
    'server/migrations/001_initial_schema.sql',
    'server/migrations/runMigrations.ts',
    'server/routes/auth.ts',
    'server/routes/bookings.ts',
    'server/routes/catalog.ts',
    'server/routes/admin.ts',
    'api/tmdb.ts',
  ]

  for (const rel of required) {
    const full = path.join(ROOT, rel)
    assert.equal(fs.existsSync(full), true, `Arquivo ausente: ${rel}`)
    assert.ok(fs.statSync(full).size > 0, `Arquivo vazio: ${rel}`)
  }
})

test('Integração Backend Express: Auth, Locks de Poltronas, Pedidos e RBAC Admin', async (t) => {
  let createApp
  try {
    ;({ createApp } = await import('../server/index.ts'))
  } catch (err) {
    t.skip(`Execução direta de .ts requer Node >= 22.6 ou tsx: ${err.message}`)
    return
  }

  const app = createApp()
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    // 1. Health check & Security Headers
    const healthRes = await fetch(`${baseUrl}/api/health`)
    assert.equal(healthRes.status, 200)
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY')

    // 2. Register & Login
    const email = `teste-${Date.now()}@cineteste.com.br`
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Usuário Teste', email, password: 'Password123!' }),
    })
    assert.equal(regRes.status, 201)
    const regData = await regRes.json()
    assert.ok(regData.token)
    assert.equal(regData.user.role, 'user')

    // 3. RBAC: regular user cannot access /api/admin/dashboard
    const forbiddenRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${regData.token}` },
    })
    assert.equal(forbiddenRes.status, 403)

    // 4. Transactional Seat Lock & Conflict Detection
    const sessionId = 'horizonte-de-vidro__ct-paulista__2026-12-20__2020__1L'
    const lock1 = await fetch(`${baseUrl}/api/bookings/sessions/${sessionId}/lock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: ['E5', 'E6'], ownerId: 'owner-A' }),
    })
    assert.equal(lock1.status, 200)

    const lockConflict = await fetch(`${baseUrl}/api/bookings/sessions/${sessionId}/lock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: ['E6'], ownerId: 'owner-B' }),
    })
    assert.equal(lockConflict.status, 409)

    // 5. Order creation enforces server-side price calculation
    const orderRes = await fetch(`${baseUrl}/api/bookings/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        ownerId: 'owner-A',
        sessionId,
        cinemaId: 'ct-paulista',
        cinemaName: 'CineTeste Paulista',
        filmId: 'horizonte-de-vidro',
        filmTitle: 'Horizonte de Vidro',
        date: '2026-12-20',
        time: '20:20',
        room: 1,
        roomName: 'Sala 1 · Laser 4K',
        format: 'Legendado',
        seats: ['E5', 'E6'],
        inteiraQty: 1,
        meiaQty: 1,
        snacks: [{ id: 'pipoca-m', qty: 1 }],
        paymentMethod: 'pix',
        total: 0.01, // tampered total must be ignored by server
      }),
    })
    assert.equal(orderRes.status, 201)
    const { order } = await orderRes.json()
    // 48 (inteira) + 24 (meia) + 25 (pipoca-m) = 97
    assert.equal(order.total, 97)
    assert.deepEqual(order.seats, ['E5', 'E6'])
  } finally {
    server.close()
  }
})
