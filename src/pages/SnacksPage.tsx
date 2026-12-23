import { Suspense, lazy, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { getSnack, type Snack, type SnackCategory } from '../data/catalog'
import { brl } from '../lib/format'
import { useBooking } from '../store/booking'
import { usePlatform } from '../store/platform'
import { CheckoutShell, PageLoader, useCheckout } from '../components/Checkout'
import { Button, Stepper } from '../components/ui'
import type { SnackDisplay } from '../three/Popcorn'

const PopcornScene = lazy(() => import('../three/Popcorn'))
const CATEGORIES: SnackCategory[] = ['Pipoca', 'Combos', 'Bebidas', 'Doces']
const DEFAULT_DISPLAY: SnackDisplay = { size: 'M', cups: 0 }

const displayOf = (s: Snack | undefined): SnackDisplay => (s?.size ? { size: s.size, cups: s.cups ?? 0 } : DEFAULT_DISPLAY)
const firstShown = (cart: Record<string, number>, list: Snack[]) => list.find((s) => s.size && cart[s.id])?.id ?? null

function ShowcaseLoader() {
  return (
    <div className="grid h-full w-full place-items-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
    </div>
  )
}

export default function SnacksPage() {
  const ctx = useCheckout()
  const navigate = useNavigate()
  const snackCatalog = usePlatform((s) => s.snacks)
  const seats = useBooking((s) => s.seats)
  const snacks = useBooking((s) => s.snacks)
  const setSnack = useBooking((s) => s.setSnack)
  const [shown, setShown] = useState<string | null>(() => firstShown(useBooking.getState().snacks, snackCatalog))

  if (ctx.status === 'invalid') return <Navigate to="/" replace />
  if (ctx.status === 'loading') return <PageLoader />
  if (seats.length === 0) return <Navigate to={`/compra/${ctx.session.id}/assentos`} replace />

  const popcornCount = snackCatalog.filter((s) => s.size).reduce((n, s) => n + (snacks[s.id] ?? 0), 0)
  const hasAny = Object.keys(snacks).length > 0
  const shownSnack = shown ? getSnack(shown, snackCatalog) : undefined

  const change = (s: Snack, v: number) => {
    const prev = snacks[s.id] ?? 0
    setSnack(s.id, v)
    if (!s.size) return
    if (v > prev) setShown(s.id)
    else if (v === 0 && shown === s.id) setShown(firstShown({ ...snacks, [s.id]: 0 }, snackCatalog))
  }

  return (
    <CheckoutShell
      step="bomboniere"
      film={ctx.film}
      session={ctx.session}
      title="Bomboniere."
      subtitle="Adicione combos CineTeste ou pule esta etapa. Entregamos diretamente na sua poltrona antes do trailer."
      action={
        <Button variant="accent" className="w-full" onClick={() => navigate(`/compra/${ctx.session.id}/pagamento`, { viewTransition: true })}>
          {hasAny ? 'Continuar para pagamento' : 'Pular bomboniere'}
        </Button>
      }
    >
      <div className="relative -mt-2 mb-8 h-64 overflow-hidden rounded-3xl border border-line bg-[radial-gradient(ellipse_at_center,#0f2859_0%,#050b18_75%)] sm:-mt-4 sm:h-80">
        <Suspense fallback={<ShowcaseLoader />}>
          <PopcornScene display={displayOf(shownSnack)} count={popcornCount} />
        </Suspense>
        <div
          key={shownSnack?.id ?? 'none'}
          className="pointer-events-none absolute inset-x-4 bottom-3 animate-[fade-up_.5s_var(--ease-cinema)_both] text-xs sm:inset-x-5 sm:bottom-4"
        >
          {shownSnack ? (
            <>
              <span className="font-semibold text-accent">{shownSnack.name}</span>
              <span className="text-white/60"> · {shownSnack.description}</span>
            </>
          ) : (
            <span className="text-white/55">Adicione uma pipoca ou um combo para visualizar em 3D</span>
          )}
        </div>
      </div>

      {CATEGORIES.map((cat) => {
        const list = snackCatalog.filter((s) => s.category === cat)
        if (list.length === 0) return null
        return (
          <section key={cat} className="mt-10 first:mt-0">
            <h2 className="eyebrow">{cat}</h2>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {list.map((s) => (
                <li key={s.id} className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:py-5">
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">{s.name}</p>
                    <p className="mt-0.5 text-sm text-muted">{s.description}</p>
                  </div>
                  <div className="flex w-full shrink-0 items-center justify-between gap-4 sm:w-auto sm:justify-end sm:gap-6">
                    <span className="tabular-nums font-medium text-accent">{brl(s.price)}</span>
                    <Stepper label={s.name} value={snacks[s.id] ?? 0} onChange={(v) => change(s, v)} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </CheckoutShell>
  )
}
