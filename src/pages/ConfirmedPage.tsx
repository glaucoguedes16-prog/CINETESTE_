import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { gsap } from '../lib/useReveal'
import { useAccount } from '../store/account'
import { lineItems, totalOf, useBooking } from '../store/booking'
import { usePlatform } from '../store/platform'
import { PageLoader, useCheckout } from '../components/Checkout'
import { Ticket } from '../components/Ticket'
import { Button } from '../components/ui'
import { occupiedSeats } from '../three/layout'
import { useScene } from '../three/sceneStore'

const Theater = lazy(() => import('../three/Theater'))

export default function ConfirmedPage() {
  const ctx = useCheckout()
  const navigate = useNavigate()
  const booking = useBooking()
  const snackCatalog = usePlatform((s) => s.snacks)
  const orders = useAccount((s) => s.orders)
  const [showTicket, setShowTicket] = useState(false)
  const ticketRef = useRef<HTMLDivElement>(null)
  const sessionId = ctx.session?.id
  const occupied = useMemo(
    () => (sessionId ? occupiedSeats(sessionId, booking.liveUnavailable) : new Set<string>()),
    [sessionId, booking.liveUnavailable],
  )
  const firstSeat = booking.seats[0]

  useEffect(() => {
    if (!firstSeat) return
    const scene = useScene.getState()
    scene.resetScene()
    useScene.setState({ focusSeat: firstSeat, mode: 'show', playing: true })
    const timers = [
      window.setTimeout(() => scene.setLights(0.06), 1800),
      window.setTimeout(() => setShowTicket(true), 4200),
    ]
    return () => timers.forEach(clearTimeout)
  }, [firstSeat])

  useLayoutEffect(() => {
    if (!showTicket || !ticketRef.current) return
    gsap.fromTo(
      ticketRef.current,
      { autoAlpha: 0, y: 30, scale: 0.94, filter: 'blur(8px)' },
      { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.1, ease: 'power3.out' },
    )
  }, [showTicket])

  if (ctx.status === 'invalid') return <Navigate to="/" replace />
  if (ctx.status === 'loading') return <PageLoader />
  if (!booking.bookingCode || !firstSeat) return <Navigate to={`/compra/${ctx.session.id}/assentos`} replace />

  const { film, session } = ctx
  const savedOrder = orders.find((o) => o.code === booking.bookingCode)
  const finalTotal =
    savedOrder?.total ??
    totalOf(lineItems(booking, { inteiraPrice: session.inteiraPrice, meiaPrice: session.meiaPrice }, snackCatalog))

  return (
    <div className="fixed inset-0 bg-ink">
      <Suspense fallback={<PageLoader label="Preparando a sessão…" />}>
        <Theater
          occupied={occupied}
          selected={booking.seats}
          palette={film.palette}
          caption={`${film.title} · ${session.time}`}
          image={film.screen ?? film.backdrop}
          interactive={false}
        />
      </Suspense>

      {!showTicket && (
        <button
          type="button"
          onClick={() => setShowTicket(true)}
          className="glass absolute right-6 bottom-6 z-20 rounded-full border border-line px-4 py-2 text-xs font-medium text-fg/80 transition hover:border-accent hover:text-accent"
        >
          Ver ingresso agora ›
        </button>
      )}

      {showTicket && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-black/55 px-4 backdrop-blur-xs">
          <div ref={ticketRef} className="flex w-full flex-col items-center gap-6">
            <Ticket
              title={film.title}
              cinemaName={session.cinemaName}
              date={session.date}
              time={session.time}
              room={session.room}
              roomName={session.roomName}
              format={session.format}
              sessionId={session.id}
              seats={booking.seats}
              code={booking.bookingCode}
              total={finalTotal}
            />
            <p className="text-center text-sm text-white/80">
              Reserva confirmada! Apresente o QR Code na entrada da sala. Bom filme.
            </p>
            <div className="no-print flex flex-wrap justify-center gap-3">
              <Button variant="ghost" onClick={() => window.print()}>
                Imprimir / Salvar PDF
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  booking.reset()
                  navigate('/', { viewTransition: true })
                }}
              >
                Voltar ao início
              </Button>
              <Button
                variant="accent"
                onClick={() => {
                  booking.reset()
                  navigate('/meus-ingressos', { viewTransition: true })
                }}
              >
                Meus ingressos
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
