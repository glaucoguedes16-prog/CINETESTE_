import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { MAX_SEATS, getSnack, type Snack } from '../data/catalog'
import { cineApi } from '../services/api'

function getOrCreateLockOwnerId(): string {
  const key = 'cineteste-lock-owner'
  try {
    let id = sessionStorage.getItem(key)
    if (!id) {
      id = `lock-${Math.random().toString(36).slice(2, 11)}`
      sessionStorage.setItem(key, id)
    }
    return id
  } catch {
    return 'lock-browser-session'
  }
}

export const LOCK_OWNER_ID = getOrCreateLockOwnerId()

interface BookingState {
  sessionId: string | null
  seats: string[]
  meia: number
  snacks: Record<string, number>
  bookingCode: string | null
  lockExpiresAt: number | null
  liveUnavailable: string[]

  startSession: (id: string) => void
  refreshAvailability: (id: string) => Promise<void>
  toggleSeat: (id: string) => Promise<{ ok: boolean; error?: string }>
  setMeia: (n: number) => void
  setSnack: (id: string, qty: number) => void
  setConfirmedCode: (code: string) => void
  reset: () => void
}

const initial = {
  sessionId: null,
  seats: [] as string[],
  meia: 0,
  snacks: {} as Record<string, number>,
  bookingCode: null as string | null,
  lockExpiresAt: null as number | null,
  liveUnavailable: [] as string[],
}

const seatOrder = (a: string, b: string) => a[0].localeCompare(b[0]) || Number(a.slice(1)) - Number(b.slice(1))

export const useBooking = create<BookingState>()(
  persist(
    (set, get) => ({
      ...initial,

      startSession: (id) => {
        if (get().sessionId !== id) {
          const prev = get().sessionId
          if (prev) void cineApi.releaseLocks(prev, LOCK_OWNER_ID)
          set({ ...initial, sessionId: id })
        }
      },

      refreshAvailability: async (id) => {
        try {
          const status = await cineApi.getSessionSeats(id, LOCK_OWNER_ID)
          const unavailable = Array.from(new Set([...status.bookedSeats, ...status.blockedSeats, ...status.lockedByOthers]))
          const earliestExpiry = status.myLocks.length > 0 ? Math.min(...status.myLocks.map((l) => l.expiresAt)) : null
          set((s) => {
            const validSeats = s.seats.filter((seat) => !unavailable.includes(seat))
            return {
              liveUnavailable: unavailable,
              seats: validSeats,
              meia: Math.min(s.meia, validSeats.length),
              lockExpiresAt: earliestExpiry ?? s.lockExpiresAt,
            }
          })
        } catch {
          // keep current local state on transient failure
        }
      },

      toggleSeat: async (id) => {
        const { sessionId, seats, meia } = get()
        if (!sessionId) return { ok: false, error: 'Sessão inválida.' }

        const exists = seats.includes(id)
        const nextSeats = exists ? seats.filter((s) => s !== id) : [...seats, id].sort(seatOrder)
        if (!exists && seats.length >= MAX_SEATS) {
          return { ok: false, error: `Máximo de ${MAX_SEATS} poltronas por compra.` }
        }

        try {
          if (nextSeats.length === 0) {
            await cineApi.releaseLocks(sessionId, LOCK_OWNER_ID)
            set({ seats: [], meia: 0, lockExpiresAt: null })
          } else {
            const lock = await cineApi.lockSeats(sessionId, nextSeats, LOCK_OWNER_ID)
            set({
              seats: nextSeats,
              meia: Math.min(meia, nextSeats.length),
              lockExpiresAt: lock.expiresAt,
            })
          }
          return { ok: true }
        } catch (err) {
          await get().refreshAvailability(sessionId)
          return { ok: false, error: err instanceof Error ? err.message : 'Poltrona indisponível.' }
        }
      },

      setMeia: (n) => set({ meia: Math.max(0, Math.min(n, get().seats.length)) }),

      setSnack: (id, qty) => {
        const snacks = { ...get().snacks }
        if (qty <= 0) delete snacks[id]
        else snacks[id] = Math.min(qty, 10)
        set({ snacks })
      },

      setConfirmedCode: (code) => set({ bookingCode: code, lockExpiresAt: null }),

      reset: () => {
        const prev = get().sessionId
        if (prev) void cineApi.releaseLocks(prev, LOCK_OWNER_ID)
        set(initial)
      },
    }),
    {
      name: 'cineteste-booking',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ sessionId, seats, meia, snacks, bookingCode, lockExpiresAt }) => ({
        sessionId,
        seats,
        meia,
        snacks,
        bookingCode,
        lockExpiresAt,
      }),
    },
  ),
)

export interface LineItem {
  label: string
  qty: number
  unit: number
}

export function lineItems(
  s: Pick<BookingState, 'seats' | 'meia' | 'snacks'>,
  prices: { inteiraPrice: number; meiaPrice: number } = { inteiraPrice: 48, meiaPrice: 24 },
  snackCatalog?: Snack[],
): LineItem[] {
  const items: LineItem[] = []
  const inteira = Math.max(0, s.seats.length - s.meia)
  if (inteira > 0) {
    items.push({ label: 'Inteira', qty: inteira, unit: prices.inteiraPrice })
  }
  if (s.meia > 0) {
    items.push({ label: 'Meia-entrada', qty: s.meia, unit: prices.meiaPrice })
  }
  for (const [id, qty] of Object.entries(s.snacks)) {
    const snack = getSnack(id, snackCatalog)
    if (snack && qty > 0) items.push({ label: snack.name, qty, unit: snack.price })
  }
  return items
}

export const totalOf = (items: LineItem[]) => items.reduce((sum, i) => sum + i.qty * i.unit, 0)
