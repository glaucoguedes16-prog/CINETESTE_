import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { getSession, type Film, type Session } from '../data/catalog'
import { useFilm } from '../data/tmdb'
import { usePageVisible } from '../lib/device'
import { AccountButton } from './Account'
import { brl, formatCountdown, formatDateShort } from '../lib/format'
import { lineItems, totalOf, useBooking } from '../store/booking'
import { usePlatform } from '../store/platform'
import { Poster } from './Poster'
import { Logo } from './ui'

export const STEPS = [
  { slug: 'assentos', label: 'Poltronas' },
  { slug: 'bomboniere', label: 'Bomboniere' },
  { slug: 'pagamento', label: 'Pagamento' },
] as const
export type StepSlug = (typeof STEPS)[number]['slug']

export function useCheckout() {
  const { sessionId } = useParams()
  const cinemas = usePlatform((s) => s.cinemas)
  const rooms = usePlatform((s) => s.rooms)
  const pricing = usePlatform((s) => s.pricing)
  const session = useMemo(() => getSession(sessionId, cinemas, rooms, pricing), [sessionId, cinemas, rooms, pricing])
  const film = useFilm(session?.filmId)
  const current = useBooking((s) => s.sessionId)
  const startSession = useBooking((s) => s.startSession)

  useEffect(() => {
    if (session && current !== session.id) startSession(session.id)
  }, [session, current, startSession])

  const status = !session || film.isError ? 'invalid' : film.data ? 'ready' : 'loading'
  return { session, film: film.data, status } as CheckoutContext
}

export type CheckoutContext =
  | { status: 'ready'; session: Session; film: Film }
  | { status: 'loading'; session?: Session; film?: Film }
  | { status: 'invalid'; session?: Session; film?: Film }

export function LockTimerBadge() {
  const lockExpiresAt = useBooking((s) => s.lockExpiresAt)
  const seatsCount = useBooking((s) => s.seats.length)
  const sessionId = useBooking((s) => s.sessionId)
  const refreshAvailability = useBooking((s) => s.refreshAvailability)
  const pageVisible = usePageVisible()
  const [now, setNow] = useState(() => Date.now())
  const expiredRefreshedFor = useRef<number | null>(null)

  useEffect(() => {
    if (!lockExpiresAt || seatsCount === 0 || !pageVisible) return
    const currentNow = Date.now()
    setNow(currentNow)
    if (currentNow >= lockExpiresAt && sessionId && expiredRefreshedFor.current !== lockExpiresAt) {
      expiredRefreshedFor.current = lockExpiresAt
      void refreshAvailability(sessionId)
      return
    }
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= lockExpiresAt && sessionId && expiredRefreshedFor.current !== lockExpiresAt) {
        expiredRefreshedFor.current = lockExpiresAt
        void refreshAvailability(sessionId)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [lockExpiresAt, seatsCount, sessionId, refreshAvailability, pageVisible])

  if (!lockExpiresAt || seatsCount === 0) return null
  const remaining = Math.max(0, lockExpiresAt - now)
  const urgent = remaining < 120_000

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tabular-nums ${
        urgent ? 'border-amber-400/40 bg-amber-500/15 text-amber-200' : 'border-accent/35 bg-accent/10 text-accent-soft'
      }`}
      title="Tempo restante da reserva temporária das suas poltronas"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${urgent ? 'animate-ping bg-amber-400' : 'bg-accent'}`} />
      <span>Reserva: {formatCountdown(remaining)}</span>
    </div>
  )
}

export function PageLoader({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="fixed inset-0 grid place-items-center bg-ink">
      <div className="flex flex-col items-center gap-4 text-sm text-muted">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
        {label}
      </div>
    </div>
  )
}

export function StepNav({ step, sessionId, dark = false }: { step: StepSlug; sessionId: string; dark?: boolean }) {
  const index = STEPS.findIndex((s) => s.slug === step)
  const hasSeats = useBooking((s) => s.seats.length > 0)
  return (
    <ol className="flex items-center gap-1 text-[0.74rem] sm:gap-2 sm:text-[0.78rem]" aria-label="Etapas da compra">
      {STEPS.map((s, i) => {
        const done = i < index
        const active = i === index
        const reachable = i === 0 || hasSeats
        const cls = `rounded-full px-2 py-1 font-medium transition sm:px-3 ${
          active
            ? 'bg-gradient-to-r from-[#2563eb] to-[#38bdf8] text-white'
            : done
              ? 'text-fg/85 hover:text-accent'
              : dark
                ? 'text-white/40'
                : 'text-subtle'
        }`
        return (
          <li key={s.slug} className="flex items-center gap-1 sm:gap-2">
            {done && reachable ? (
              <Link viewTransition to={`/compra/${sessionId}/${s.slug}`} className={cls}>
                <span className="sm:hidden">{i + 1}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </Link>
            ) : (
              <span className={cls} aria-current={active ? 'step' : undefined}>
                <span className="sm:hidden">{active ? s.label : i + 1}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </span>
            )}
            {i < STEPS.length - 1 && <span className="text-white/20">—</span>}
          </li>
        )
      })}
    </ol>
  )
}

export function Summary({ film, session, children }: { film: Film; session: Session; children?: ReactNode }) {
  const seats = useBooking((s) => s.seats)
  const meia = useBooking((s) => s.meia)
  const snacks = useBooking((s) => s.snacks)
  const snackCatalog = usePlatform((s) => s.snacks)
  const items = useMemo(
    () => lineItems({ seats, meia, snacks }, { inteiraPrice: session.inteiraPrice, meiaPrice: session.meiaPrice }, snackCatalog),
    [seats, meia, snacks, session.inteiraPrice, session.meiaPrice, snackCatalog],
  )

  return (
    <aside
      className="enter-1 h-fit rounded-3xl border border-line bg-surface p-5 shadow-2xl sm:p-6 md:sticky md:top-24"
      style={{ viewTransitionName: 'order-summary' }}
    >
      <div className="flex gap-4">
        <Poster film={film} bare className="w-16 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-fg">{film.title}</p>
          <p className="mt-1 text-xs font-medium text-accent">{session.cinemaName}</p>
          <p className="mt-0.5 text-sm text-muted">
            {formatDateShort(session.date)} · {session.time}
          </p>
          <p className="text-xs text-subtle">
            {session.roomName} · {session.format}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {seats.map((s) => (
            <span key={s} className="rounded-md border border-accent/35 bg-accent/15 px-2.5 py-0.5 text-xs font-bold text-accent">
              {s}
            </span>
          ))}
        </div>
        <LockTimerBadge />
      </div>

      {items.length > 0 && (
        <ul className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
          {items.map((i) => (
            <li key={i.label} className="flex justify-between gap-3">
              <span className="text-fg/80">
                {i.qty}× {i.label}
              </span>
              <span className="tabular-nums text-fg/80">{brl(i.qty * i.unit)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex items-baseline justify-between border-t border-line pt-5">
        <span className="text-sm text-muted">Total</span>
        <span className="text-2xl font-bold tabular-nums tracking-tight text-white">{brl(totalOf(items))}</span>
      </div>
      {children && <div className="mt-6">{children}</div>}
    </aside>
  )
}

export function CheckoutShell({
  step,
  film,
  session,
  title,
  subtitle,
  children,
  action,
}: {
  step: StepSlug
  film: Film
  session: Session
  title: string
  subtitle?: string
  children: ReactNode
  action: ReactNode
}) {
  return (
    <div className="min-h-dvh bg-ink">
      <header className="glass sticky top-0 z-40 border-b border-line" style={{ viewTransitionName: 'checkout-header' }}>
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
          <Link viewTransition to="/" className="shrink-0 text-[0.8rem] text-fg" aria-label="CineTeste, início">
            <Logo />
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <div className="hidden md:block">
              <LockTimerBadge />
            </div>
            <StepNav step={step} sessionId={session.id} />
            <AccountButton compact />
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-[1160px] gap-8 px-4 py-8 sm:gap-10 sm:px-8 sm:py-12 md:grid-cols-[1fr_350px] md:py-16">
        <div className="min-w-0">
          <h1 className="headline enter text-3xl sm:text-4xl lg:text-5xl">{title}</h1>
          {subtitle && <p className="enter-1 mt-3 text-base text-muted sm:text-lg">{subtitle}</p>}
          <div className="enter-2 mt-8 sm:mt-10">{children}</div>
        </div>
        <Summary film={film} session={session}>
          {action}
        </Summary>
      </main>
    </div>
  )
}
