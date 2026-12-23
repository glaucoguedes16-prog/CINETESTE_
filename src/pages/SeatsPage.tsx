import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { MAX_SEATS, nextDays, sessionsFor, type Film, type Session } from '../data/catalog'
import { usePageVisible } from '../lib/device'
import { brl, dayLabel, dayNumber, formatDuration, isPast } from '../lib/format'
import { useBooking } from '../store/booking'
import { usePlatform } from '../store/platform'
import { AccountButton } from '../components/Account'
import { LockTimerBadge, PageLoader, StepNav, useCheckout } from '../components/Checkout'
import { Poster } from '../components/Poster'
import { RatingBadge } from '../components/RatingBadge'
import { Button, Logo } from '../components/ui'
import { ROWS, SEATS_PER_ROW, SEAT_BY_ID, occupiedSeats } from '../three/layout'
import { useScene, type SceneMode } from '../three/sceneStore'

const Theater = lazy(() => import('../three/Theater'))

export default function SeatsPage() {
  const ctx = useCheckout()
  const navigate = useNavigate()
  const seats = useBooking((s) => s.seats)
  const liveUnavailable = useBooking((s) => s.liveUnavailable)
  const toggleSeat = useBooking((s) => s.toggleSeat)
  const refreshAvailability = useBooking((s) => s.refreshAvailability)
  const pageVisible = usePageVisible()

  const mode = useScene((s) => s.mode)
  const focusSeat = useScene((s) => s.focusSeat)
  const showNumbers = useScene((s) => s.showNumbers)
  const preview = useScene((s) => s.preview)
  const setMode = useScene((s) => s.setMode)
  const focus = useScene((s) => s.focus)
  const setPreview = useScene((s) => s.setPreview)
  const toggleNumbers = useScene((s) => s.toggleNumbers)

  const [toast, setToast] = useState<string | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const [miniMapOpen, setMiniMapOpen] = useState(false)
  const toastTimer = useRef<number | undefined>(undefined)
  const sessionId = ctx.session?.id

  useEffect(() => {
    if (!sessionId || !pageVisible) return
    void refreshAvailability(sessionId)
    const interval = window.setInterval(() => void refreshAvailability(sessionId), 15_000)
    return () => window.clearInterval(interval)
  }, [sessionId, refreshAvailability, pageVisible])

  const occupied = useMemo(
    () => (sessionId ? occupiedSeats(sessionId, liveUnavailable) : new Set<string>()),
    [sessionId, liveUnavailable],
  )

  useEffect(() => {
    useScene.getState().resetScene()
    useScene.getState().setPlaying(false)
    return () => {
      window.clearTimeout(toastTimer.current)
      document.body.style.cursor = ''
    }
  }, [sessionId])

  useEffect(() => {
    if (!miniMapOpen) return
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMiniMapOpen(false)
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [miniMapOpen])

  if (ctx.status === 'invalid') return <Navigate to="/" replace />
  if (ctx.status === 'loading') return <PageLoader label="Preparando a sala 3D…" />
  const { film, session } = ctx

  const flash = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }

  const onSeatClick = async (id: string) => {
    if (preview) {
      focus(id)
      return
    }
    if (occupied.has(id)) {
      flash('Esta poltrona está ocupada ou reservada.')
      return
    }
    if (!seats.includes(id) && seats.length >= MAX_SEATS) {
      flash(`Máximo de ${MAX_SEATS} poltronas por compra.`)
      return
    }
    const res = await toggleSeat(id)
    if (!res.ok && res.error) flash(res.error)
  }

  const seat = focusSeat ? SEAT_BY_ID.get(focusSeat) : null
  const inSeat = (mode === 'pov' || mode === 'focus') && seat
  const isElevated = mode === 'overview' || mode === 'front' || mode === 'side'

  const cameraPresets: { mode: SceneMode; label: string }[] = [
    { mode: 'overview', label: 'Geral' },
    { mode: 'front', label: 'Frente' },
    { mode: 'side', label: 'Lateral' },
  ]

  return (
    <div className="fixed inset-0 bg-ink">
      <Suspense fallback={<PageLoader label="Carregando sala 3D…" />}>
        <Theater
          occupied={occupied}
          selected={seats}
          palette={film.palette}
          caption={`${film.title} · ${session.time}`}
          image={film.screen ?? film.backdrop}
          onSeatClick={(id) => void onSeatClick(id)}
        />
      </Suspense>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-[#02040a]/95 via-[#02040a]/70 to-transparent pb-8 sm:pb-10">
        <div className="pointer-events-auto mx-auto flex max-w-[1400px] items-center justify-between gap-2 px-4 pt-3.5 sm:gap-3 sm:px-8 sm:pt-4">
          <Link viewTransition to="/" className="shrink-0 text-[0.78rem] text-fg sm:text-[0.8rem]" aria-label="CineTeste, início">
            <Logo />
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-5">
            <div className="hidden md:block">
              <LockTimerBadge />
            </div>
            <StepNav step="assentos" sessionId={session.id} dark />
            <AccountButton compact />
          </div>
        </div>

        <div className="pointer-events-auto mx-auto mt-3 flex max-w-[1400px] flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 sm:mt-3.5 sm:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              className="group flex min-w-0 items-center gap-2.5 text-left sm:gap-3"
              aria-label={`Sobre o filme ${film.title}`}
            >
              <Poster film={film} bare sizes="36px" className="w-8 shrink-0 rounded-lg ring-1 ring-line sm:w-9" />
              <span className="min-w-0">
                <span className="block max-w-[170px] truncate text-xs font-semibold sm:max-w-[240px] sm:text-sm">{film.title}</span>
                <span className="text-[0.7rem] text-accent transition group-hover:underline sm:text-xs">Sobre o filme ›</span>
              </span>
            </button>
            <SessionPicker
              film={film}
              session={session}
              onChange={(id) => navigate(`/compra/${id}/assentos`, { replace: true })}
            />
          </div>

          <div className="md:hidden">
            <LockTimerBadge />
          </div>
        </div>
      </header>

      {preview && isElevated && (
        <p className="glass pointer-events-none absolute bottom-48 left-1/2 z-10 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-full border border-accent/40 px-4 py-1.5 text-center text-xs font-medium text-accent-soft sm:bottom-44">
          Clique em qualquer poltrona para sentar e testar a visão da tela
        </p>
      )}

      {inSeat && mode === 'pov' && (
        <p className="pointer-events-none absolute inset-x-0 top-36 z-10 text-center text-xs text-white/60">
          Arraste para olhar ao redor da sala
        </p>
      )}

      {toast && (
        <div
          role="status"
          className="glass absolute top-36 left-1/2 z-20 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full border border-accent/50 px-5 py-2 text-center text-xs font-medium text-white shadow-xl sm:top-40 sm:text-sm"
        >
          {toast}
        </div>
      )}

      {/* Rodapé de controles 3D e seleção */}
      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#02040a]/95 via-[#02040a]/80 to-transparent pt-12 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pt-16 sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {isElevated && (
          <div className="mx-auto mb-3 flex max-w-[1160px] flex-wrap items-center justify-center gap-2 px-4 sm:mb-4 sm:justify-between sm:px-8">
            <div className="glass flex items-center gap-3 rounded-full border border-line px-3.5 py-1.5 text-[0.7rem] text-fg/85 sm:gap-3.5 sm:px-4 sm:text-xs">
              <Legend className="bg-[#1d4ed8]" label="Disponível" />
              <Legend className="bg-[#0f1526] ring-1 ring-white/15" label="Ocupada" />
              <Legend className="bg-[#00e5ff]" label="Sua" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <div className="glass flex rounded-full border border-line p-0.5">
                {cameraPresets.map((c) => (
                  <button
                    key={c.mode}
                    type="button"
                    onClick={() => setMode(c.mode)}
                    className={`min-h-8 rounded-full px-2.5 py-1 text-xs font-medium transition sm:px-3 ${
                      mode === c.mode ? 'bg-accent text-ink font-semibold' : 'text-fg/80 hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <Toggle active={showNumbers} onClick={toggleNumbers} icon={<HashIcon />}>
                Numeração
              </Toggle>
              <Toggle active={preview} onClick={() => setPreview(!preview)} icon={<EyeIcon />}>
                Vista da tela
              </Toggle>
              <Toggle active={miniMapOpen} onClick={() => setMiniMapOpen((m) => !m)} icon={<GridIcon />}>
                Mapa 2D
              </Toggle>
            </div>
          </div>
        )}

        <div className="mx-auto flex max-w-[1160px] flex-col gap-2.5 px-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-8">
          {inSeat ? (
            <div className="flex items-center gap-3 sm:gap-4">
              <div
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-sm font-bold sm:h-12 sm:w-12 ${
                  seats.includes(seat.id) ? 'bg-[#00e5ff] text-ink' : 'border border-line bg-surface text-fg'
                }`}
              >
                {seat.id}
              </div>
              <div className="min-w-0">
                <p className="font-semibold">
                  Fila {seat.row} · Poltrona {seat.number}
                </p>
                <p className="truncate text-xs text-muted">
                  {seats.includes(seat.id) ? 'Poltrona selecionada' : occupied.has(seat.id) ? 'Ocupada' : 'Disponível'} ·{' '}
                  {session.roomName}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex min-h-9 flex-wrap items-center gap-1.5 sm:min-h-11 sm:gap-2">
              {seats.length === 0 ? (
                <p className="text-xs text-muted sm:text-sm">Toque nas poltronas em azul para selecionar. Arraste para girar a sala 3D.</p>
              ) : (
                <>
                  {seats.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => focus(s)}
                      className="rounded-lg border border-accent/40 bg-accent/15 px-2.5 py-1 text-xs font-bold text-accent transition hover:bg-accent/25 sm:text-sm"
                      title="Sentar e testar visão da tela"
                    >
                      {s}
                    </button>
                  ))}
                  <span className="ml-1 hidden text-xs text-muted sm:inline">clique no código para sentar</span>
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3">
            {inSeat ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => setMode('overview')}>
                  Voltar para a sala
                </Button>
                {!occupied.has(seat.id) && (
                  <Button
                    variant={seats.includes(seat.id) ? 'ghost' : 'primary'}
                    size="sm"
                    onClick={() => void onSeatClick(seat.id)}
                  >
                    {seats.includes(seat.id) ? 'Desmarcar' : 'Marcar poltrona'}
                  </Button>
                )}
              </>
            ) : (
              seats.length > 0 && (
                <span className="text-xs tabular-nums text-fg/80 sm:text-sm">
                  {seats.length}× · a partir de <strong className="text-accent">{brl(seats.length * session.meiaPrice)}</strong>
                </span>
              )
            )}
            <Button
              variant="accent"
              disabled={seats.length === 0}
              onClick={() => navigate(`/compra/${session.id}/bomboniere`, { viewTransition: true })}
              className="ml-auto sm:ml-0"
            >
              Continuar
            </Button>
          </div>
        </div>
      </div>

      {/* Modal Mapa 2D Interativo */}
      {miniMapOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMiniMapOpen(false)
          }}
        >
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-surface p-4 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow truncate">{session.cinemaName}</p>
                <h3 className="mt-1 truncate text-base font-bold sm:text-lg">Mapa 2D · {session.roomName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setMiniMapOpen(false)}
                aria-label="Fechar mapa 2D"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-accent/30 bg-accent/10 py-1.5 text-center text-[0.68rem] font-bold uppercase tracking-[0.25em] text-accent">
              Tela Laser 4K
            </div>

            <div className="mt-5 space-y-1.5 overflow-x-auto pb-2">
              {ROWS.map((row) => (
                <div key={row} className="flex min-w-max items-center justify-center gap-1">
                  <span className="w-5 text-center text-xs font-bold text-accent">{row}</span>
                  {Array.from({ length: SEATS_PER_ROW }, (_, idx) => {
                    const num = idx + 1
                    const id = `${row}${num}`
                    const isSel = seats.includes(id)
                    const isOcc = !isSel && occupied.has(id)
                    return (
                      <span key={id} className="contents">
                        {num === 7 && <span className="w-3" />}
                        <button
                          type="button"
                          disabled={isOcc}
                          onClick={() => void onSeatClick(id)}
                          className={`h-7 w-7 rounded text-[0.65rem] font-bold transition sm:h-8 sm:w-8 ${
                            isSel
                              ? 'bg-[#00e5ff] text-ink'
                              : isOcc
                                ? 'cursor-not-allowed bg-elevated/40 text-subtle/40'
                                : 'bg-[#1d4ed8] text-white hover:bg-accent'
                          }`}
                        >
                          {num}
                        </button>
                      </span>
                    )
                  })}
                  <span className="w-5 text-center text-xs font-bold text-accent">{row}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <Button variant="accent" size="sm" onClick={() => setMiniMapOpen(false)}>
                Concluir visualização
              </Button>
            </div>
          </div>
        </div>
      )}

      <FilmInfo film={film} open={infoOpen} onClose={() => setInfoOpen(false)} />
    </div>
  )
}

function SessionPicker({ film, session, onChange }: { film: Film; session: Session; onChange: (id: string) => void }) {
  const cinemas = usePlatform((s) => s.cinemas)
  const rooms = usePlatform((s) => s.rooms)
  const pricing = usePlatform((s) => s.pricing)
  const customSessions = usePlatform((s) => s.customSessions)

  const days = nextDays(7).filter((d) =>
    sessionsFor(film, d, session.cinemaId, cinemas, rooms, pricing, customSessions).some((s) => !isPast(s.date, s.time)),
  )
  const times = sessionsFor(film, session.date, session.cinemaId, cinemas, rooms, pricing, customSessions)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative">
        <span className="sr-only">Dia</span>
        <select
          value={session.date}
          onChange={(e) => {
            const first = sessionsFor(film, e.target.value, session.cinemaId, cinemas, rooms, pricing, customSessions).find(
              (s) => !isPast(s.date, s.time),
            )
            if (first) onChange(first.id)
          }}
          className="glass h-9 appearance-none rounded-full border border-line pr-7 pl-3.5 text-xs font-medium text-fg outline-none focus:border-accent sm:pr-8 sm:pl-4"
        >
          {days.map((d) => (
            <option key={d} value={d}>
              {dayLabel(d)} {dayNumber(d)}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[0.55rem] text-accent sm:right-3">▼</span>
      </label>

      <div className="glass flex max-w-full overflow-x-auto rounded-full border border-line p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="radiogroup" aria-label="Horário">
        {times.map((s) => {
          const active = s.id === session.id
          const past = isPast(s.date, s.time)
          return (
            <button
              type="button"
              key={s.id}
              role="radio"
              aria-checked={active}
              disabled={past}
              onClick={() => onChange(s.id)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums transition disabled:opacity-25 sm:px-3 ${
                active ? 'bg-accent text-ink font-semibold' : 'text-fg/80 hover:text-white'
              }`}
            >
              {s.time}
            </button>
          )
        })}
      </div>

      <span className="hidden text-xs text-muted lg:inline">
        {session.cinemaName} · {session.roomName} · {session.format}
      </span>
    </div>
  )
}

function FilmInfo({ film, open, onClose }: { film: Film; open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open, onClose])

  return (
    <div className={`absolute inset-0 z-30 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/65 backdrop-blur-sm transition-opacity duration-500 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        role="dialog"
        aria-label={`Sobre ${film.title}`}
        className={`absolute top-0 right-0 h-full w-full max-w-md overflow-y-auto border-l border-line bg-surface p-6 transition-transform duration-500 ease-cinema sm:p-8 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-4 right-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-fg backdrop-blur-md hover:text-accent sm:top-5 sm:right-5"
        >
          ✕
        </button>
        {film.backdrop ? (
          <div className="-mx-6 -mt-6 mb-6 aspect-video overflow-hidden sm:-mx-8 sm:-mt-8">
            <img src={film.backdrop} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </div>
        ) : (
          <Poster film={film} className="w-40" />
        )}
        {film.logo ? (
          <img src={film.logo} alt={film.title} loading="lazy" decoding="async" className="max-h-20 max-w-[70%] object-contain object-left" />
        ) : (
          <h2 className="headline mt-6 text-2xl sm:text-3xl">{film.title}</h2>
        )}
        {film.tagline && <p className="mt-2 text-accent-soft">{film.tagline}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
          {film.rating && <RatingBadge rating={film.rating} />}
          {film.duration && <span>{formatDuration(film.duration)}</span>}
          {film.year && <span>· {film.year}</span>}
          {film.genres.length > 0 && <span>· {film.genres.join(', ')}</span>}
        </div>
        <p className="mt-6 text-sm leading-relaxed text-fg/85 sm:text-base">{film.overview}</p>
        {film.director && (
          <p className="mt-6 text-sm">
            <span className="eyebrow mr-2">Direção</span>
            {film.director}
          </p>
        )}
        {film.cast.length > 0 && (
          <p className="mt-3 text-sm">
            <span className="eyebrow mr-2">Elenco</span>
            {film.cast.join(', ')}
          </p>
        )}
      </aside>
    </div>
  )
}

function Toggle({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition sm:h-8 sm:px-3.5 ${
        active ? 'border-accent bg-accent text-ink font-semibold' : 'glass border-line text-fg/85 hover:border-accent/50'
      }`}
    >
      {icon}
      {children}
    </button>
  )
}

const HashIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16" />
  </svg>
)
const EyeIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)
const GridIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
)

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-[3px] ${className}`} />
      {label}
    </span>
  )
}
