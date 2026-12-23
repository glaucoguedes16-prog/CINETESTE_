import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { cineApi, type OrderRecord, type UserProfile } from '../services/api'

interface AccountState {
  user: UserProfile | null
  token: string | null
  orders: OrderRecord[]
  authOpen: boolean
  authInitialMode: 'login' | 'signup'
  loginWithCredentials: (email: string, password: string) => Promise<void>
  registerAccount: (payload: { name: string; email: string; password: string; phone?: string }) => Promise<void>
  updateProfile: (payload: {
    name?: string
    email?: string
    phone?: string
    preferredCinemaId?: string
    newPassword?: string
  }) => Promise<void>
  refreshOrders: () => Promise<void>
  prependOrder: (order: OrderRecord) => void
  logout: () => void
  openAuth: (mode?: 'login' | 'signup') => void
  closeAuth: () => void
}

export const useAccount = create<AccountState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      orders: [],
      authOpen: false,
      authInitialMode: 'login',

      loginWithCredentials: async (email, password) => {
        const res = await cineApi.login(email, password)
        const orders = await cineApi.getMyOrders(res.token, res.user.id)
        set({ user: res.user, token: res.token, orders, authOpen: false })
      },

      registerAccount: async (payload) => {
        const res = await cineApi.register(payload)
        set({ user: res.user, token: res.token, orders: [], authOpen: false })
      },

      updateProfile: async (payload) => {
        const { token, user } = get()
        if (!token || !user) throw new Error('Faça login para atualizar seu perfil.')
        const res = await cineApi.updateProfile(token, user.id, payload)
        set({ user: res.user, token: res.token })
      },

      refreshOrders: async () => {
        const { token, user } = get()
        if (!token || !user) {
          set({ orders: [] })
          return
        }
        const orders = await cineApi.getMyOrders(token, user.id)
        set({ orders })
      },

      prependOrder: (order) => {
        set((s) => ({
          orders: s.orders.some((o) => o.code === order.code) ? s.orders : [order, ...s.orders],
        }))
      },

      logout: () => set({ user: null, token: null, orders: [] }),
      openAuth: (mode = 'login') => set({ authOpen: true, authInitialMode: mode }),
      closeAuth: () => set({ authOpen: false }),
    }),
    {
      name: 'cineteste-account',
      partialize: ({ user, token }) => ({ user, token }),
    },
  ),
)

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
