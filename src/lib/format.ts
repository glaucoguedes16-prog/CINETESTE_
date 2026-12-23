export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function toISODate(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function parseISODate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function dayLabel(iso: string, today = toISODate(new Date())) {
  if (iso === today) return 'Hoje'
  const t = parseISODate(today)
  const tomorrow = toISODate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1))
  if (iso === tomorrow) return 'Amanhã'
  return parseISODate(iso).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
}

export const dayNumber = (iso: string) => parseISODate(iso).getDate()

export const formatDateLong = (iso: string) =>
  parseISODate(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const formatDateShort = (iso: string) => {
  const d = parseISODate(iso)
  const wd = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
  return `${cap(wd)}, ${formatDayMonth(iso)}`
}

export const formatDayMonth = (iso: string) =>
  parseISODate(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace(/\./g, '').replace(' de ', ' ')

export const formatDuration = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`

export function isPast(date: string, time: string) {
  const [h, m] = time.split(':').map(Number)
  const d = parseISODate(date)
  d.setHours(h, m)
  return d.getTime() < Date.now()
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000))
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

export function seededRandom(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let a = h >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
