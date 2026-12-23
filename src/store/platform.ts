import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  DEFAULT_CINEMAS,
  DEFAULT_PRICING,
  DEFAULT_ROOMS,
  SNACKS,
  type CinemaUnit,
  type CustomSessionInput,
  type Film,
  type PricingConfig,
  type RoomUnit,
  type Snack,
} from '../data/catalog'
import { cineApi } from '../services/api'

interface PlatformState {
  selectedCinemaId: string
  cinemas: CinemaUnit[]
  rooms: RoomUnit[]
  pricing: PricingConfig
  snacks: Snack[]
  customMovies: Film[]
  customSessions: CustomSessionInput[]
  hydrated: boolean
  setSelectedCinemaId: (id: string) => void
  syncCatalog: () => Promise<void>
}

export const usePlatform = create<PlatformState>()(
  persist(
    (set) => ({
      selectedCinemaId: 'ct-paulista',
      cinemas: DEFAULT_CINEMAS,
      rooms: DEFAULT_ROOMS,
      pricing: DEFAULT_PRICING,
      snacks: SNACKS,
      customMovies: [],
      customSessions: [],
      hydrated: false,

      setSelectedCinemaId: (id) => set({ selectedCinemaId: id }),

      syncCatalog: async () => {
        try {
          const data = await cineApi.getCatalogOverview()
          set((state) => ({
            cinemas: data.cinemas.length > 0 ? data.cinemas : state.cinemas,
            rooms: data.rooms.length > 0 ? data.rooms : state.rooms,
            pricing: data.pricing ?? state.pricing,
            snacks: data.snacks.length > 0 ? data.snacks : state.snacks,
            customMovies: data.customMovies ?? [],
            customSessions: data.customSessions ?? [],
            hydrated: true,
          }))
        } catch {
          set({ hydrated: true })
        }
      },
    }),
    {
      name: 'cineteste-platform',
      partialize: ({ selectedCinemaId }) => ({ selectedCinemaId }),
    },
  ),
)
