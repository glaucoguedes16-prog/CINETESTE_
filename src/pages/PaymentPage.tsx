import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { getSnack } from '../data/catalog'
import { brl } from '../lib/format'
import { cineApi, type OrderSnackItem } from '../services/api'
import { useAccount } from '../store/account'
import { LOCK_OWNER_ID, lineItems, totalOf, useBooking } from '../store/booking'
import { usePlatform } from '../store/platform'
import { CheckoutShell, PageLoader, useCheckout } from '../components/Checkout'
import { Button, Stepper } from '../components/ui'

const METHODS = [
  { id: 'pix', label: 'Pix Instantâneo', hint: 'Aprovação na hora com QR Code.' },
  { id: 'card', label: 'Cartão de crédito', hint: 'Em até 3× sem juros.' },
  { id: 'wallet', label: 'Carteira digital', hint: 'Apple Pay, Google Pay ou Samsung Pay.' },
] as const

export default function PaymentPage() {
  const ctx = useCheckout()
  const navigate = useNavigate()
  const state = useBooking()
  const snackCatalog = usePlatform((s) => s.snacks)
  const [method, setMethod] = useState<(typeof METHODS)[number]['id']>('pix')
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const user = useAccount((s) => s.user)
  const token = useAccount((s) => s.token)
  const openAuth = useAccount((s) => s.openAuth)
  const prependOrder = useAccount((s) => s.prependOrder)

  if (ctx.status === 'invalid') return <Navigate to="/" replace />
  if (ctx.status === 'loading') return <PageLoader />
  if (state.seats.length === 0) return <Navigate to={`/compra/${ctx.session.id}/assentos`} replace />

  const { film, session } = ctx
  const total = totalOf(lineItems(state, { inteiraPrice: session.inteiraPrice, meiaPrice: session.meiaPrice }, snackCatalog))

  const pay = async () => {
    if (!user || !token) {
      openAuth('login')
      return
    }
    setError(null)
    setPaying(true)

    try {
      const snackItems: OrderSnackItem[] = []
      for (const [id, qty] of Object.entries(state.snacks)) {
        const snack = getSnack(id, snackCatalog)
        if (snack && qty > 0) {
          snackItems.push({ id: snack.id, name: snack.name, qty, unitPrice: snack.price })
        }
      }

      const inteiraQty = Math.max(0, state.seats.length - state.meia)
      const { order } = await cineApi.createOrder(token, user, {
        ownerId: LOCK_OWNER_ID,
        sessionId: session.id,
        cinemaId: session.cinemaId,
        cinemaName: session.cinemaName,
        filmId: film.id,
        filmTitle: film.title,
        poster: film.poster,
        date: session.date,
        time: session.time,
        room: session.room,
        roomName: session.roomName,
        format: session.format,
        seats: state.seats,
        inteiraQty,
        meiaQty: state.meia,
        snacks: snackItems,
        paymentMethod: method,
        total,
      })

      prependOrder(order)
      state.setConfirmedCode(order.code)
      navigate(`/compra/${session.id}/confirmado`, { viewTransition: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir a reserva.')
      await state.refreshAvailability(session.id)
    } finally {
      setPaying(false)
    }
  }

  return (
    <CheckoutShell
      step="pagamento"
      film={film}
      session={session}
      title="Pagamento."
      subtitle="Confira o tipo dos seus ingressos e finalize sua reserva."
      action={
        !user ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">Entre ou crie sua conta para emitir os ingressos digitais com QR Code.</p>
            <Button variant="accent" className="w-full" onClick={() => openAuth('login')}>
              Entrar para finalizar
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Button variant="accent" className="w-full" onClick={() => void pay()} disabled={paying}>
              {paying ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/25 border-t-white" /> Emitindo ingresso…
                </>
              ) : (
                `Confirmar e pagar ${brl(total)}`
              )}
            </Button>
            <p className="text-center text-[0.72rem] text-muted">
              Emitindo para <strong className="text-fg">{user.email}</strong>
            </p>
          </div>
        )
      }
    >
      <TicketTypes inteiraPrice={session.inteiraPrice} meiaPrice={session.meiaPrice} technology={session.technology} />

      <h2 className="eyebrow mt-12 mb-4">Forma de pagamento</h2>
      <fieldset className="space-y-3">
        <legend className="sr-only">Forma de pagamento</legend>
        {METHODS.map((m) => (
          <label
            key={m.id}
            className={`flex cursor-pointer items-center justify-between rounded-2xl border p-5 transition ${
              method === m.id ? 'border-accent bg-accent/10' : 'border-line bg-surface/60 hover:border-white/25'
            }`}
          >
            <div>
              <p className="font-semibold text-fg">{m.label}</p>
              <p className="text-sm text-muted">{m.hint}</p>
            </div>
            <input
              type="radio"
              name="method"
              value={m.id}
              checked={method === m.id}
              onChange={() => setMethod(m.id)}
              className="h-5 w-5 accent-[var(--color-accent)]"
            />
          </label>
        ))}
      </fieldset>

      {error && (
        <div role="alert" className="mt-6 rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <p className="mt-8 rounded-2xl border border-line bg-elevated/60 p-5 text-sm leading-relaxed text-muted">
        <span className="font-semibold text-fg">Reserva transacional ativa.</span> Suas poltronas ficam bloqueadas exclusivamente para você durante a conclusão do pedido. Nenhum pagamento financeiro real é processado.
      </p>
    </CheckoutShell>
  )
}

function TicketTypes({
  inteiraPrice,
  meiaPrice,
  technology,
}: {
  inteiraPrice: number
  meiaPrice: number
  technology: string
}) {
  const { seats, meia, setMeia } = useBooking()
  const inteira = seats.length - meia
  const rows = [
    {
      label: 'Inteira',
      hint: `Tarifa padrão · ${technology}.`,
      price: inteiraPrice,
      value: inteira,
      set: (v: number) => setMeia(seats.length - v),
    },
    {
      label: 'Meia-entrada',
      hint: 'Estudantes, professores, jovens de baixa renda, maiores de 60 e PCD. Documento na entrada.',
      price: meiaPrice,
      value: meia,
      set: setMeia,
    },
  ]
  return (
    <section>
      <h2 className="eyebrow mb-1">
        Ingressos · {seats.length} {seats.length === 1 ? 'poltrona' : 'poltronas'}
      </h2>
      <ul className="divide-y divide-line border-b border-line">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-6 py-5">
            <div>
              <p className="font-semibold text-fg">{r.label}</p>
              <p className="mt-0.5 max-w-sm text-sm text-muted">{r.hint}</p>
            </div>
            <div className="flex shrink-0 items-center gap-5">
              <span className="tabular-nums font-medium text-accent">{brl(r.price)}</span>
              <Stepper label={r.label} value={r.value} onChange={r.set} max={seats.length} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
