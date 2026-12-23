import { seededRandom } from '../lib/format'

export const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const
export const SEATS_PER_ROW = 12
export const SEAT_GAP = 0.95
export const ROW_DEPTH = 1.4
export const ROW_RISE = 0.42
export const FIRST_ROW_Z = 6.5
export const AISLE_HALF = 0.8

export const ROOM = {
  halfWidth: 8,
  front: -1,
  back: FIRST_ROW_Z + ROWS.length * ROW_DEPTH + 0.8,
  height: 11,
}

export const SCREEN = { width: 13, height: 5.44, y: 4.7, z: -0.9 }

export interface SeatInfo {
  id: string
  row: string
  number: number
  index: number
  position: [number, number, number]
}

export const rowZ = (i: number) => FIRST_ROW_Z + i * ROW_DEPTH
export const rowY = (i: number) => i * ROW_RISE

function seatX(n: number) {
  const half = SEATS_PER_ROW / 2
  const side = n < half ? -1 : 1
  const k = n < half ? half - 1 - n : n - half
  return side * (AISLE_HALF + SEAT_GAP / 2 + 0.05 + k * SEAT_GAP)
}

export const SEATS: SeatInfo[] = ROWS.flatMap((row, r) =>
  Array.from({ length: SEATS_PER_ROW }, (_, n) => ({
    id: `${row}${n + 1}`,
    row,
    number: n + 1,
    index: r * SEATS_PER_ROW + n,
    position: [seatX(n), rowY(r), rowZ(r) + 0.12] as [number, number, number],
  })),
)

export const SEAT_BY_ID = new Map(SEATS.map((s) => [s.id, s]))

export function floorAt(z: number) {
  const i = Math.floor((z - (FIRST_ROW_Z - ROW_DEPTH / 2)) / ROW_DEPTH)
  return Math.max(0, Math.min(ROWS.length - 1, i)) * ROW_RISE
}

export function occupiedSeats(sessionId: string, extraUnavailable: string[] = []): Set<string> {
  const rand = seededRandom(sessionId)
  const fill = 0.2 + rand() * 0.24
  const out = new Set<string>(extraUnavailable)
  for (const s of SEATS) {
    const r = ROWS.indexOf(s.row as (typeof ROWS)[number])
    const center = 1 - Math.abs(s.number - (SEATS_PER_ROW + 1) / 2) / (SEATS_PER_ROW / 2)
    const depth = Math.sin((r / (ROWS.length - 1)) * Math.PI * 0.85 + 0.3)
    const p = fill * (0.35 + 0.85 * center * depth)
    if (rand() < p) out.add(s.id)
  }
  return out
}
