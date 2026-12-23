import { useEffect, useState } from 'react'
import { brl } from '../lib/format'
import { useAccount } from '../store/account'
import { Ticket } from '../components/Ticket'
import { Button, ButtonLink, Section } from '../components/ui'

export default function MyTickets() {
  const user = useAccount((s) => s.user)
  const token = useAccount((s) => s.token)
  const orders = useAccount((s) => s.orders)
  const openAuth = useAccount((s) => s.openAuth)
  const refreshOrders = useAccount((s) => s.refreshOrders)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!user || !token) return
    let alive = true
    setLoading(true)
    void refreshOrders()
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [user, token, refreshOrders])

  return (
    <Section className="min-h-[82vh] pt-28 pb-24 sm:pt-32 sm:pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Bilheteria Digital</p>
          <h1 className="headline mt-3 text-3xl sm:text-5xl">Meus ingressos.</h1>
        </div>
        {orders.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => window.print()} className="no-print">
            Imprimir comprovantes
          </Button>
        )}
      </div>

      {!user ? (
        <div className="mt-10 rounded-3xl border border-line bg-surface p-6 sm:p-10">
          <p className="text-lg font-medium">Entre na sua conta para acessar seus ingressos e códigos QR.</p>
          <p className="mt-1 text-sm text-muted">Todas as suas compras ficam sincronizadas automaticamente.</p>
          <Button variant="accent" className="mt-6" onClick={() => openAuth('login')}>
            Entrar na conta
          </Button>
        </div>
      ) : loading && orders.length === 0 ? (
        <div className="mt-10 space-y-6">
          <div className="skeleton h-52 max-w-[600px] rounded-2xl" />
          <div className="skeleton h-52 max-w-[600px] rounded-2xl" />
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-line bg-surface p-6 sm:p-10">
          <p className="text-lg font-medium">Você ainda não possui ingressos emitidos.</p>
          <p className="mt-1 text-sm text-muted">Explore os filmes em cartaz e escolha sua poltrona na sala 3D.</p>
          <ButtonLink to="/#em-cartaz" variant="accent" className="mt-6">
            Explorar programação
          </ButtonLink>
        </div>
      ) : (
        <ul className="mt-12 space-y-10">
          {orders.map((o) => (
            <li key={o.code} className="space-y-3">
              <Ticket
                title={o.filmTitle}
                cinemaName={o.cinemaName}
                date={o.date}
                time={o.time}
                room={o.room}
                roomName={o.roomName}
                format={o.format}
                sessionId={o.sessionId}
                seats={o.seats}
                code={o.code}
                total={o.total}
                status={o.status}
              />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-1 text-xs text-muted">
                <span>
                  Ingressos: {o.inteiraQty > 0 ? `${o.inteiraQty} Inteira` : ''}
                  {o.inteiraQty > 0 && o.meiaQty > 0 ? ' + ' : ''}
                  {o.meiaQty > 0 ? `${o.meiaQty} Meia` : ''}
                </span>
                {o.snacks.length > 0 && (
                  <span>
                    · Bomboniere: {o.snacks.map((s) => `${s.qty}× ${s.name}`).join(', ')}
                  </span>
                )}
                <span>· Total: {brl(o.total)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
