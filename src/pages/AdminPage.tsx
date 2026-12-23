import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { LOCAL_FILMS, nextDays, sessionsFor, type Rating, type SnackCategory } from '../data/catalog'
import { brl, formatDateShort } from '../lib/format'
import { cineApi, type AdminDashboardData, type OrderRecord, type UserRole } from '../services/api'
import { useAccount } from '../store/account'
import { usePlatform } from '../store/platform'
import { ROWS, SEATS_PER_ROW } from '../three/layout'
import { Button, ButtonLink, Section } from '../components/ui'

type AdminTab = 'overview' | 'movies' | 'cinemas' | 'sessions' | 'pricing' | 'orders' | 'users'

export default function AdminPage() {
  const user = useAccount((s) => s.user)
  const token = useAccount((s) => s.token)
  const openAuth = useAccount((s) => s.openAuth)
  const syncCatalog = usePlatform((s) => s.syncCatalog)

  const [tab, setTab] = useState<AdminTab>('overview')
  const [data, setData] = useState<AdminDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const toastTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current)
  }, [])

  const notify = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200)
  }

  const loadDashboard = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const res = await cineApi.getAdminDashboard(token)
      setData(res)
      await syncCatalog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar painel administrativo.')
    } finally {
      setLoading(false)
    }
  }, [token, syncCatalog])

  useEffect(() => {
    if (user?.role === 'admin' && token) {
      void loadDashboard()
    } else {
      setLoading(false)
    }
  }, [user, token, loadDashboard])

  if (!user || !token) {
    return (
      <Section className="min-h-[80vh] pt-32 pb-28">
        <p className="eyebrow">Acesso Administrativo</p>
        <h1 className="headline mt-3 text-4xl sm:text-5xl">Autenticação necessária.</h1>
        <p className="mt-3 max-w-md text-muted">Entre com uma conta de administrador CineTeste para gerenciar programação, salas e reservas.</p>
        <Button variant="accent" className="mt-6" onClick={() => openAuth('login')}>
          Entrar como Administrador
        </Button>
      </Section>
    )
  }

  if (user.role !== 'admin') {
    return (
      <Section className="min-h-[80vh] pt-32 pb-28">
        <p className="eyebrow text-red-400">403 · Acesso Negado</p>
        <h1 className="headline mt-3 text-4xl sm:text-5xl">Permissão insuficiente.</h1>
        <p className="mt-3 max-w-md text-muted">
          Sua conta ({user.email}) possui perfil de cliente padrão e não tem acesso ao painel administrativo.
        </p>
        <ButtonLink to="/" variant="ghost" className="mt-6">
          Voltar para o início
        </ButtonLink>
      </Section>
    )
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Visão Geral' },
    { id: 'movies', label: 'Filmes' },
    { id: 'cinemas', label: 'Cinemas & Salas' },
    { id: 'sessions', label: 'Sessões & Poltronas' },
    { id: 'pricing', label: 'Preços & Bomboniere' },
    { id: 'orders', label: 'Pedidos & Check-in' },
    { id: 'users', label: 'Usuários' },
  ]

  return (
    <Section className="min-h-[85vh] pt-28 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">CineTeste Control Center</p>
          <h1 className="headline mt-2 text-3xl sm:text-5xl">Painel Administrativo.</h1>
        </div>
        <Button variant="ghost" size="sm" onClick={() => void loadDashboard()} disabled={loading}>
          {loading ? 'Atualizando…' : 'Atualizar dados'}
        </Button>
      </div>

      {toast && (
        <div role="status" className="mt-6 rounded-2xl border border-accent/45 bg-accent/15 px-4 py-3 text-sm font-medium text-accent-soft">
          {toast}
        </div>
      )}

      {error && (
        <div role="alert" className="mt-6 rounded-2xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Navegação por abas */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-line pb-4" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-gradient-to-r from-[#2563eb] to-[#38bdf8] text-white shadow-lg'
                : 'border border-line bg-surface text-fg/80 hover:border-accent/50 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          {tab === 'overview' && <OverviewTab data={data} />}
          {tab === 'movies' && <MoviesTab token={token} data={data} onReload={loadDashboard} onNotify={notify} />}
          {tab === 'cinemas' && <CinemasTab token={token} data={data} onReload={loadDashboard} onNotify={notify} />}
          {tab === 'sessions' && <SessionsTab token={token} data={data} onReload={loadDashboard} onNotify={notify} />}
          {tab === 'pricing' && <PricingTab token={token} data={data} onReload={loadDashboard} onNotify={notify} />}
          {tab === 'orders' && <OrdersTab token={token} data={data} onReload={loadDashboard} onNotify={notify} />}
          {tab === 'users' && <UsersTab token={token} currentUserId={user.id} data={data} onReload={loadDashboard} onNotify={notify} />}
        </div>
      )}
    </Section>
  )
}

function OverviewTab({ data }: { data: AdminDashboardData }) {
  const cards = [
    { label: 'Receita Total', value: brl(data.metrics.totalRevenue), accent: true },
    { label: 'Ingressos Vendidos', value: String(data.metrics.ticketsSold), accent: true },
    { label: 'Pedidos Confirmados', value: String(data.metrics.ordersCount) },
    { label: 'Usuários Cadastrados', value: String(data.metrics.usersCount) },
    { label: 'Unidades de Cinema', value: String(data.metrics.cinemasCount) },
    { label: 'Salas Configuradas', value: String(data.metrics.roomsCount) },
    { label: 'Filmes Próprios', value: String(data.metrics.customMoviesCount) },
    { label: 'Sessões Agendadas', value: String(data.metrics.customSessionsCount) },
  ]
  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-3xl border border-line bg-surface p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">{c.label}</p>
            <p className={`headline mt-3 text-3xl ${c.accent ? 'text-accent' : 'text-fg'}`}>{c.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold">Últimas reservas emitidas</h2>
        {data.orders.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nenhuma venda registrada até o momento.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-muted">
                <tr>
                  <th className="py-2.5 pr-4">Código</th>
                  <th className="py-2.5 pr-4">Filme</th>
                  <th className="py-2.5 pr-4">Cliente</th>
                  <th className="py-2.5 pr-4">Sessão</th>
                  <th className="py-2.5 pr-4">Poltronas</th>
                  <th className="py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.orders.slice(0, 6).map((o) => (
                  <tr key={o.code}>
                    <td className="py-3 pr-4 font-mono text-xs font-bold text-accent">{o.code}</td>
                    <td className="py-3 pr-4 font-medium">{o.filmTitle}</td>
                    <td className="py-3 pr-4 text-muted">{o.userName}</td>
                    <td className="py-3 pr-4 text-xs text-muted">
                      {formatDateShort(o.date)} · {o.time}
                    </td>
                    <td className="py-3 pr-4 font-semibold">{o.seats.join(', ')}</td>
                    <td className="py-3 text-right font-semibold tabular-nums">{brl(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function MoviesTab({
  token,
  data,
  onReload,
  onNotify,
}: {
  token: string
  data: AdminDashboardData
  onReload: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const [title, setTitle] = useState('')
  const [tagline, setTagline] = useState('')
  const [overview, setOverview] = useState('')
  const [genres, setGenres] = useState('Ficção científica, Aventura')
  const [duration, setDuration] = useState('128')
  const [rating, setRating] = useState<Rating>('14')
  const [director, setDirector] = useState('')
  const [poster, setPoster] = useState('')
  const [backdrop, setBackdrop] = useState('')
  const [busy, setBusy] = useState(false)

  const createMovie = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !overview.trim()) return
    setBusy(true)
    try {
      await cineApi.adminCreateMovie(token, {
        title: title.trim(),
        tagline: tagline.trim() || undefined,
        overview: overview.trim(),
        genres: genres
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
        duration: Number(duration) || 120,
        rating,
        director: director.trim() || undefined,
        poster: poster.trim() || undefined,
        backdrop: backdrop.trim() || undefined,
        featured: true,
      })
      setTitle('')
      setTagline('')
      setOverview('')
      setDirector('')
      setPoster('')
      setBackdrop('')
      onNotify('Filme cadastrado com sucesso no catálogo.')
      await onReload()
    } finally {
      setBusy(false)
    }
  }

  const input = 'mt-1 h-10 w-full rounded-xl border border-line bg-elevated px-3.5 text-sm text-fg outline-none focus:border-accent'

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
      <form onSubmit={(e) => void createMovie(e)} className="rounded-3xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold">Cadastrar filme próprio</h2>
        <div className="mt-4 space-y-3.5">
          <div>
            <label className="text-xs text-muted">Título *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={input} required />
          </div>
          <div>
            <label className="text-xs text-muted">Subtítulo / Tagline</label>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} className={input} />
          </div>
          <div>
            <label className="text-xs text-muted">Sinopse *</label>
            <textarea
              value={overview}
              onChange={(e) => setOverview(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-xl border border-line bg-elevated p-3 text-sm text-fg outline-none focus:border-accent"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted">Duração (min)</label>
              <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} className={input} />
            </div>
            <div>
              <label className="text-xs text-muted">Classificação</label>
              <select value={rating} onChange={(e) => setRating(e.target.value as Rating)} className={input}>
                {(['L', '10', '12', '14', '16', '18'] as const).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted">Direção</label>
              <input value={director} onChange={(e) => setDirector(e.target.value)} className={input} />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted">Gêneros (separados por vírgula)</label>
            <input value={genres} onChange={(e) => setGenres(e.target.value)} className={input} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted">URL do Pôster (opcional)</label>
              <input value={poster} onChange={(e) => setPoster(e.target.value)} placeholder="https://..." className={input} />
            </div>
            <div>
              <label className="text-xs text-muted">URL do Backdrop (opcional)</label>
              <input value={backdrop} onChange={(e) => setBackdrop(e.target.value)} placeholder="https://..." className={input} />
            </div>
          </div>
        </div>
        <Button type="submit" variant="accent" className="mt-5 w-full" disabled={busy}>
          {busy ? 'Salvando…' : 'Publicar filme no catálogo'}
        </Button>
      </form>

      <div className="rounded-3xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold">Filmes cadastrados ({data.customMovies.length})</h2>
        {data.customMovies.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nenhum filme exclusivo cadastrado ainda. Os filmes do catálogo padrão e TMDB seguem ativos.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {data.customMovies.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{m.title}</p>
                  <p className="text-xs text-muted">
                    {m.genres.join(', ')} · {m.duration} min · Classificação {m.rating}
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    void cineApi.adminDeleteMovie(token, m.id).then(() => {
                      onNotify('Filme removido.')
                      return onReload()
                    })
                  }
                >
                  Remover
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function CinemasTab({
  token,
  data,
  onReload,
  onNotify,
}: {
  token: string
  data: AdminDashboardData
  onReload: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const [cName, setCName] = useState('')
  const [cCity, setCCity] = useState('')
  const [cAddress, setCAddress] = useState('')

  const [rCinemaId, setRCinemaId] = useState(data.cinemas[0]?.id ?? 'ct-paulista')
  const [rName, setRName] = useState('')
  const [rTech, setRTech] = useState<'Laser 4K' | 'IMAX Laser' | 'Sala VIP Dolby Atmos'>('Laser 4K')

  const input = 'mt-1 h-10 w-full rounded-xl border border-line bg-elevated px-3.5 text-sm text-fg outline-none focus:border-accent'

  const addCinema = async (e: FormEvent) => {
    e.preventDefault()
    if (!cName.trim() || !cCity.trim() || !cAddress.trim()) return
    await cineApi.adminCreateCinema(token, {
      name: cName.trim(),
      city: cCity.trim(),
      address: cAddress.trim(),
      hours: 'Todos os dias, das 11h às 00h30',
    })
    setCName('')
    setCCity('')
    setCAddress('')
    onNotify('Unidade de cinema adicionada.')
    await onReload()
  }

  const addRoom = async (e: FormEvent) => {
    e.preventDefault()
    if (!rCinemaId || !rName.trim()) return
    const existing = data.rooms.filter((r) => r.cinemaId === rCinemaId)
    await cineApi.adminCreateRoom(token, {
      cinemaId: rCinemaId,
      number: existing.length + 1,
      name: rName.trim(),
      technology: rTech,
      priceMultiplier: rTech === 'Sala VIP Dolby Atmos' ? 1.4 : rTech === 'IMAX Laser' ? 1.25 : 1.0,
    })
    setRName('')
    onNotify('Sala cadastrada com sucesso.')
    await onReload()
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={(e) => void addCinema(e)} className="rounded-3xl border border-line bg-surface p-6">
          <h2 className="text-lg font-bold">Nova unidade de cinema</h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className="text-xs text-muted">Nome da unidade</label>
              <input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Ex: CineTeste Morumbi" className={input} required />
            </div>
            <div>
              <label className="text-xs text-muted">Cidade / UF</label>
              <input value={cCity} onChange={(e) => setCCity(e.target.value)} placeholder="São Paulo · SP" className={input} required />
            </div>
            <div>
              <label className="text-xs text-muted">Endereço</label>
              <input value={cAddress} onChange={(e) => setCAddress(e.target.value)} placeholder="Av. Roque Petroni Jr, 1089" className={input} required />
            </div>
          </div>
          <Button type="submit" variant="accent" className="mt-5 w-full">
            Cadastrar unidade
          </Button>
        </form>

        <form onSubmit={(e) => void addRoom(e)} className="rounded-3xl border border-line bg-surface p-6">
          <h2 className="text-lg font-bold">Nova sala de exibição</h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className="text-xs text-muted">Unidade CineTeste</label>
              <select value={rCinemaId} onChange={(e) => setRCinemaId(e.target.value)} className={input}>
                {data.cinemas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted">Nome da sala</label>
              <input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="Ex: Sala 4 · IMAX Laser" className={input} required />
            </div>
            <div>
              <label className="text-xs text-muted">Tecnologia de projeção e áudio</label>
              <select
                value={rTech}
                onChange={(e) => setRTech(e.target.value as 'Laser 4K' | 'IMAX Laser' | 'Sala VIP Dolby Atmos')}
                className={input}
              >
                <option value="Laser 4K">Laser 4K</option>
                <option value="IMAX Laser">IMAX Laser</option>
                <option value="Sala VIP Dolby Atmos">Sala VIP Dolby Atmos</option>
              </select>
            </div>
          </div>
          <Button type="submit" variant="accent" className="mt-5 w-full">
            Adicionar sala (120 poltronas 3D)
          </Button>
        </form>
      </div>

      <div className="rounded-3xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold">Unidades e Salas Ativas</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {data.cinemas.map((c) => {
            const cinemaRooms = data.rooms.filter((r) => r.cinemaId === c.id)
            return (
              <div key={c.id} className="rounded-2xl border border-line bg-elevated/60 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-fg">{c.name}</p>
                    <p className="text-xs text-accent">{c.city}</p>
                  </div>
                  {data.cinemas.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        void cineApi.adminDeleteCinema(token, c.id).then(() => {
                          onNotify('Unidade removida.')
                          return onReload()
                        })
                      }
                      className="text-xs text-red-400 hover:underline"
                    >
                      Excluir
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">{c.address}</p>
                <ul className="mt-4 space-y-2 border-t border-line pt-3 text-xs">
                  {cinemaRooms.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <span>
                        <strong>{r.name}</strong> ({r.rows * r.cols} lugares)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void cineApi.adminDeleteRoom(token, r.id).then(() => {
                            onNotify('Sala removida.')
                            return onReload()
                          })
                        }
                        className="text-red-400 hover:underline"
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function SessionsTab({
  token,
  data,
  onReload,
  onNotify,
}: {
  token: string
  data: AdminDashboardData
  onReload: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const allFilms = [...data.customMovies, ...LOCAL_FILMS]
  const today = nextDays(1)[0]

  const [filmId, setFilmId] = useState(allFilms[0]?.id ?? 'horizonte-de-vidro')
  const [cinemaId, setCinemaId] = useState(data.cinemas[0]?.id ?? 'ct-paulista')
  const availableRooms = data.rooms.filter((r) => r.cinemaId === cinemaId)
  const [roomId, setRoomId] = useState(availableRooms[0]?.id ?? 'room-p1')
  const [date, setDate] = useState(today)
  const [time, setTime] = useState('20:30')
  const [format, setFormat] = useState<'Legendado' | 'Dublado'>('Legendado')

  // Seat Blocker state
  const sampleSessions = sessionsFor(allFilms[0], today, cinemaId, data.cinemas, data.rooms, data.pricing, data.customSessions)
  const [blockSessionId, setBlockSessionId] = useState(sampleSessions[0]?.id ?? '')

  const blockedSet = new Set(data.seatBlocks.filter((b) => b.sessionId === blockSessionId).map((b) => b.seatId))

  const createSession = async (e: FormEvent) => {
    e.preventDefault()
    const chosenRoom = availableRooms.find((r) => r.id === roomId) ?? availableRooms[0]
    if (!chosenRoom) return
    const created = await cineApi.adminCreateSession(token, {
      filmId,
      cinemaId,
      roomId: chosenRoom.id,
      roomNumber: chosenRoom.number,
      date,
      time,
      format,
    })
    setBlockSessionId(created.id)
    onNotify('Sessão criada e publicada.')
    await onReload()
  }

  const toggleBlock = async (seatId: string) => {
    if (!blockSessionId) return
    const nextBlocked = !blockedSet.has(seatId)
    await cineApi.adminToggleSeatBlock(token, blockSessionId, seatId, nextBlocked)
    onNotify(nextBlocked ? `Poltrona ${seatId} bloqueada.` : `Poltrona ${seatId} liberada.`)
    await onReload()
  }

  const input = 'mt-1 h-10 w-full rounded-xl border border-line bg-elevated px-3.5 text-sm text-fg outline-none focus:border-accent'

  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
        <form onSubmit={(e) => void createSession(e)} className="rounded-3xl border border-line bg-surface p-6">
          <h2 className="text-lg font-bold">Agendar nova sessão</h2>
          <div className="mt-4 space-y-3.5">
            <div>
              <label className="text-xs text-muted">Filme</label>
              <select value={filmId} onChange={(e) => setFilmId(e.target.value)} className={input}>
                {allFilms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted">Unidade</label>
                <select
                  value={cinemaId}
                  onChange={(e) => {
                    const nextCinema = e.target.value
                    setCinemaId(nextCinema)
                    const firstRoom = data.rooms.find((r) => r.cinemaId === nextCinema)
                    if (firstRoom) setRoomId(firstRoom.id)
                  }}
                  className={input}
                >
                  {data.cinemas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted">Sala</label>
                <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className={input}>
                  {availableRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-muted">Data</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} required />
              </div>
              <div>
                <label className="text-xs text-muted">Horário</label>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={input} required />
              </div>
              <div>
                <label className="text-xs text-muted">Áudio / Legenda</label>
                <select value={format} onChange={(e) => setFormat(e.target.value as 'Legendado' | 'Dublado')} className={input}>
                  <option value="Legendado">Legendado</option>
                  <option value="Dublado">Dublado</option>
                </select>
              </div>
            </div>
          </div>
          <Button type="submit" variant="accent" className="mt-5 w-full">
            Criar sessão
          </Button>
        </form>

        {/* Bloqueio Administrativo de Poltronas */}
        <div className="rounded-3xl border border-line bg-surface p-6">
          <h2 className="text-lg font-bold">Bloqueio de Poltronas (Sala 3D)</h2>
          <p className="mt-1 text-xs text-muted">
            Poltronas bloqueadas ficam indisponíveis em tempo real no mapa 3D e 2D da sessão selecionada.
          </p>
          <div className="mt-3">
            <label className="text-xs text-muted">ID da Sessão</label>
            <input
              value={blockSessionId}
              onChange={(e) => setBlockSessionId(e.target.value)}
              placeholder="Ex: horizonte-de-vidro__ct-paulista__2026-12-15__2020__1L"
              className={input}
            />
          </div>

          <div className="mt-5 space-y-1.5 overflow-x-auto pb-2">
            {ROWS.map((row) => (
              <div key={row} className="flex items-center justify-center gap-1">
                <span className="w-5 text-center text-xs font-bold text-accent">{row}</span>
                {Array.from({ length: SEATS_PER_ROW }, (_, idx) => {
                  const num = idx + 1
                  const seatId = `${row}${num}`
                  const isBlocked = blockedSet.has(seatId)
                  return (
                    <span key={seatId} className="contents">
                      {num === 7 && <span className="w-2.5" />}
                      <button
                        type="button"
                        onClick={() => void toggleBlock(seatId)}
                        title={isBlocked ? `${seatId} (Bloqueada — clique para liberar)` : `${seatId} (Livre — clique para bloquear)`}
                        className={`h-6 w-6 rounded text-[0.62rem] font-bold transition ${
                          isBlocked ? 'bg-red-500 text-white' : 'bg-elevated text-fg/80 hover:bg-accent hover:text-ink'
                        }`}
                      >
                        {num}
                      </button>
                    </span>
                  )
                })}
              </div>
            ))}
          </div>
          <p className="mt-2 text-center text-[0.7rem] text-muted">
            Vermelho = bloqueada administrativamente ({blockedSet.size} nesta sessão)
          </p>
        </div>
      </div>

      {data.customSessions.length > 0 && (
        <div className="rounded-3xl border border-line bg-surface p-6">
          <h2 className="text-lg font-bold">Sessões customizadas cadastradas ({data.customSessions.length})</h2>
          <ul className="mt-4 divide-y divide-line">
            {data.customSessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <span className="font-semibold text-fg">{s.filmId}</span> ·{' '}
                  <span className="text-accent">{s.date} às {s.time}</span> · Sala {s.roomNumber} ({s.format})
                  <p className="font-mono text-[0.7rem] text-muted">{s.id}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setBlockSessionId(s.id)}>
                    Gerenciar poltronas
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() =>
                      void cineApi.adminDeleteSession(token, s.id).then(() => {
                        onNotify('Sessão removida.')
                        return onReload()
                      })
                    }
                  >
                    Excluir
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function PricingTab({
  token,
  data,
  onReload,
  onNotify,
}: {
  token: string
  data: AdminDashboardData
  onReload: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const [inteira, setInteira] = useState(String(data.pricing.inteira))
  const [meia, setMeia] = useState(String(data.pricing.meia))
  const [imaxSurcharge, setImaxSurcharge] = useState(String(data.pricing.imaxSurcharge))
  const [vipSurcharge, setVipSurcharge] = useState(String(data.pricing.vipSurcharge))

  const [sName, setSName] = useState('')
  const [sDesc, setSDesc] = useState('')
  const [sPrice, setSPrice] = useState('28')
  const [sCategory, setSCategory] = useState<SnackCategory>('Combos')

  const savePricing = async (e: FormEvent) => {
    e.preventDefault()
    await cineApi.adminUpdatePricing(token, {
      inteira: Number(inteira),
      meia: Number(meia),
      imaxSurcharge: Number(imaxSurcharge),
      vipSurcharge: Number(vipSurcharge),
    })
    onNotify('Tabela de preços atualizada.')
    await onReload()
  }

  const addSnack = async (e: FormEvent) => {
    e.preventDefault()
    if (!sName.trim()) return
    await cineApi.adminCreateSnack(token, {
      name: sName.trim(),
      description: sDesc.trim() || 'Item exclusivo CineTeste.',
      price: Number(sPrice) || 20,
      category: sCategory,
    })
    setSName('')
    setSDesc('')
    onNotify('Item adicionado à bomboniere.')
    await onReload()
  }

  const input = 'mt-1 h-10 w-full rounded-xl border border-line bg-elevated px-3.5 text-sm text-fg outline-none focus:border-accent'

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <form onSubmit={(e) => void savePricing(e)} className="h-fit rounded-3xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold">Tarifas de Ingressos (R$)</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-muted">Inteira Base (Laser 4K)</label>
            <input type="number" step="0.5" value={inteira} onChange={(e) => setInteira(e.target.value)} className={input} />
          </div>
          <div>
            <label className="text-xs text-muted">Meia-entrada Base</label>
            <input type="number" step="0.5" value={meia} onChange={(e) => setMeia(e.target.value)} className={input} />
          </div>
          <div>
            <label className="text-xs text-muted">Adicional Sala IMAX</label>
            <input type="number" step="0.5" value={imaxSurcharge} onChange={(e) => setImaxSurcharge(e.target.value)} className={input} />
          </div>
          <div>
            <label className="text-xs text-muted">Adicional Sala VIP Atmos</label>
            <input type="number" step="0.5" value={vipSurcharge} onChange={(e) => setVipSurcharge(e.target.value)} className={input} />
          </div>
        </div>
        <Button type="submit" variant="accent" className="mt-5 w-full">
          Salvar tabela de preços
        </Button>
      </form>

      <div className="space-y-6 rounded-3xl border border-line bg-surface p-6">
        <form onSubmit={(e) => void addSnack(e)} className="space-y-3 border-b border-line pb-6">
          <h2 className="text-lg font-bold">Cardápio da Bomboniere</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Nome do item" className={input} required />
            <select value={sCategory} onChange={(e) => setSCategory(e.target.value as SnackCategory)} className={input}>
              {(['Pipoca', 'Combos', 'Bebidas', 'Doces'] as const).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input type="number" step="0.5" value={sPrice} onChange={(e) => setSPrice(e.target.value)} placeholder="Preço (R$)" className={input} required />
          </div>
          <div className="flex gap-3">
            <input value={sDesc} onChange={(e) => setSDesc(e.target.value)} placeholder="Descrição curta" className={input} />
            <Button type="submit" variant="accent" size="sm" className="mt-1 shrink-0">
              Adicionar
            </Button>
          </div>
        </form>

        <ul className="divide-y divide-line">
          {data.snacks.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div>
                <p className="font-semibold">
                  {s.name} <span className="text-xs font-normal text-accent">({s.category})</span>
                </p>
                <p className="text-xs text-muted">{s.description}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold tabular-nums">{brl(s.price)}</span>
                <button
                  type="button"
                  onClick={() =>
                    void cineApi.adminDeleteSnack(token, s.id).then(() => {
                      onNotify('Item removido.')
                      return onReload()
                    })
                  }
                  className="text-xs text-red-400 hover:underline"
                >
                  Excluir
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function OrdersTab({
  token,
  data,
  onReload,
  onNotify,
}: {
  token: string
  data: AdminDashboardData
  onReload: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const changeStatus = async (code: string, status: OrderRecord['status']) => {
    await cineApi.adminUpdateOrderStatus(token, code, status)
    onNotify(`Pedido ${code} atualizado para ${status}.`)
    await onReload()
  }

  return (
    <div className="rounded-3xl border border-line bg-surface p-6">
      <h2 className="text-lg font-bold">Pedidos e Controle de Portaria ({data.orders.length})</h2>
      {data.orders.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nenhum pedido emitido ainda.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-muted">
              <tr>
                <th className="py-2.5 pr-4">Código</th>
                <th className="py-2.5 pr-4">Filme / Cinema</th>
                <th className="py-2.5 pr-4">Cliente</th>
                <th className="py-2.5 pr-4">Poltronas</th>
                <th className="py-2.5 pr-4">Total</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {data.orders.map((o) => (
                <tr key={o.code}>
                  <td className="py-3 pr-4 font-mono text-xs font-bold text-accent">{o.code}</td>
                  <td className="py-3 pr-4">
                    <p className="font-semibold">{o.filmTitle}</p>
                    <p className="text-xs text-muted">
                      {o.cinemaName} · {o.date} {o.time}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-xs text-muted">
                    {o.userName}
                    <br />
                    {o.userEmail}
                  </td>
                  <td className="py-3 pr-4 font-bold">{o.seats.join(', ')}</td>
                  <td className="py-3 pr-4 font-semibold tabular-nums">{brl(o.total)}</td>
                  <td className="py-3">
                    <select
                      value={o.status}
                      onChange={(e) => void changeStatus(o.code, e.target.value as OrderRecord['status'])}
                      className="h-9 rounded-xl border border-line bg-elevated px-2.5 text-xs font-medium text-fg"
                    >
                      <option value="confirmed">Confirmado</option>
                      <option value="checked_in">Check-in Realizado</option>
                      <option value="cancelled">Cancelado</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function UsersTab({
  token,
  currentUserId,
  data,
  onReload,
  onNotify,
}: {
  token: string
  currentUserId: string
  data: AdminDashboardData
  onReload: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const toggleRole = async (id: string, role: UserRole) => {
    await cineApi.adminUpdateUserRole(token, id, role)
    onNotify('Permissão de usuário atualizada.')
    await onReload()
  }

  return (
    <div className="rounded-3xl border border-line bg-surface p-6">
      <h2 className="text-lg font-bold">Usuários e Controle de Acesso ({data.users.length})</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase text-muted">
            <tr>
              <th className="py-2.5 pr-4">Nome</th>
              <th className="py-2.5 pr-4">E-mail</th>
              <th className="py-2.5 pr-4">Telefone</th>
              <th className="py-2.5">Perfil (RBAC)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {data.users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 pr-4 font-semibold">{u.name}</td>
                <td className="py-3 pr-4 text-muted">{u.email}</td>
                <td className="py-3 pr-4 text-xs text-muted">{u.phone || '—'}</td>
                <td className="py-3">
                  <select
                    value={u.role}
                    disabled={u.id === currentUserId}
                    onChange={(e) => void toggleRole(u.id, e.target.value as UserRole)}
                    className="h-9 rounded-xl border border-line bg-elevated px-3 text-xs font-semibold text-fg disabled:opacity-50"
                  >
                    <option value="user">Cliente (user)</option>
                    <option value="admin">Administrador (admin)</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
