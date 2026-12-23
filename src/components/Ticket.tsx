import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { brl, formatDayMonth } from '../lib/format'

interface Props {
  title: string
  cinemaName?: string
  date: string
  time: string
  room: number
  roomName?: string
  format?: string
  sessionId: string
  seats: string[]
  code: string
  total: number
  status?: 'confirmed' | 'checked_in' | 'cancelled'
}

export function Ticket({
  title,
  cinemaName = 'CineTeste Paulista',
  date,
  time,
  room,
  roomName,
  format = 'Legendado',
  sessionId,
  seats,
  code,
  total,
  status = 'confirmed',
}: Props) {
  const [qr, setQr] = useState<string>()
  useEffect(() => {
    let alive = true
    QRCode.toDataURL(`CINETESTE:${code}:${sessionId}:${seats.join(',')}`, {
      margin: 0,
      width: 240,
      color: { dark: '#04091a', light: '#00000000' },
    })
      .then((url) => {
        if (alive) setQr(url)
      })
      .catch(() => {
        if (alive) setQr(undefined)
      })
    return () => {
      alive = false
    }
  }, [code, sessionId, seats])

  const field = (label: string, value: string, big = false) => (
    <div className="min-w-0">
      <p className="text-[0.58rem] font-bold uppercase tracking-[0.18em] text-[#0f172a]/50">{label}</p>
      <p className={`mt-0.5 break-words font-bold text-[#04091a] ${big ? 'text-xl sm:text-2xl' : 'text-sm'}`}>{value}</p>
    </div>
  )

  const badgeLabel =
    status === 'checked_in' ? 'CHECK-IN OK' : status === 'cancelled' ? 'CANCELADO' : 'CONFIRMADO'
  const badgeColor =
    status === 'cancelled' ? 'border-red-600 text-red-600' : 'border-[#1d4ed8] text-[#1d4ed8]'

  return (
    <div className="flex w-full max-w-[600px] flex-col overflow-hidden rounded-2xl border border-accent/30 bg-[#f8fafc] text-[#04091a] shadow-[0_40px_120px_-20px_rgba(37,99,235,0.45)] sm:flex-row print:flex-row print:border-black/20 print:shadow-none">
      <div className="relative flex-1 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[0.62rem] font-extrabold tracking-[0.26em] text-[#1d4ed8] sm:text-[0.65rem] sm:tracking-[0.3em]">
            CINETESTE <span className="font-semibold text-[#04091a]/45">DIGITAL PASS</span>
          </p>
          <p className="text-[0.58rem] font-bold uppercase tracking-[0.16em] text-[#04091a]/50">
            Admite {seats.length} {seats.length === 1 ? 'pessoa' : 'pessoas'}
          </p>
        </div>

        <p className="mt-3 text-xl leading-tight font-extrabold tracking-tight uppercase sm:text-[1.7rem]">{title}</p>
        <p className="mt-1 text-xs font-semibold text-[#1d4ed8]">
          {cinemaName} · {roomName ?? `Sala ${room}`} · {format}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {field('Data', formatDayMonth(date))}
          {field('Hora', time)}
          {field('Sala', String(room), true)}
          {field(seats.length > 1 ? 'Poltronas' : 'Poltrona', seats.join(' '), seats.length <= 2)}
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-2 border-t border-slate-200 pt-3.5">
          {field('Assento', 'Reclinável · Couro')}
          <span className={`-rotate-3 rounded border-2 px-2.5 py-0.5 text-[0.64rem] font-black tracking-[0.18em] ${badgeColor}`}>
            {badgeLabel}
          </span>
          <p className="text-lg font-extrabold tabular-nums text-[#04091a]">{brl(total)}</p>
        </div>
      </div>

      <div className="relative flex shrink-0 flex-row items-center justify-center gap-4 border-t-2 border-dashed border-slate-300 bg-slate-100/80 p-4 sm:w-[156px] sm:flex-col sm:gap-2 sm:border-t-0 sm:border-l-2 print:w-[156px] print:flex-col print:border-t-0 print:border-l-2">
        <span className="absolute -top-3 -left-3 hidden h-6 w-6 rounded-full bg-ink sm:block print:block print:bg-white" />
        <span className="absolute -bottom-3 -left-3 hidden h-6 w-6 rounded-full bg-ink sm:block print:block print:bg-white" />
        {qr ? <img src={qr} alt={`QR code do ingresso ${code}`} className="h-24 w-24 sm:h-28 sm:w-28" /> : <div className="h-24 w-24 rounded bg-slate-200/80 sm:h-28 sm:w-28" />}
        <p className="font-mono text-xs font-bold tracking-wider text-[#04091a] sm:text-[0.68rem]">{code}</p>
      </div>
    </div>
  )
}
