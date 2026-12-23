import { create } from 'zustand'

export type SceneMode = 'intro' | 'overview' | 'front' | 'side' | 'focus' | 'pov' | 'show'

interface SceneState {
  mode: SceneMode
  focusSeat: string | null
  hovered: string | null
  lights: number
  playing: boolean
  showNumbers: boolean
  preview: boolean
  setMode: (mode: SceneMode) => void
  focus: (seat: string) => void
  setHovered: (seat: string | null) => void
  setLights: (v: number) => void
  setPlaying: (v: boolean) => void
  toggleNumbers: () => void
  setPreview: (v: boolean) => void
  resetScene: () => void
}

export const useScene = create<SceneState>()((set) => ({
  mode: 'intro',
  focusSeat: null,
  hovered: null,
  lights: 1,
  playing: false,
  showNumbers: true,
  preview: false,
  setMode: (mode) => set({ mode }),
  focus: (seat) => set({ focusSeat: seat, mode: 'focus', hovered: null }),
  setHovered: (hovered) => set({ hovered }),
  setLights: (lights) => set({ lights }),
  setPlaying: (playing) => set({ playing }),
  toggleNumbers: () => set((s) => ({ showNumbers: !s.showNumbers })),
  setPreview: (preview) => set({ preview }),
  resetScene: () =>
    set({ mode: 'intro', focusSeat: null, hovered: null, lights: 1, playing: false, preview: false, showNumbers: true }),
}))

export const sceneLevel = { lights: 1, screen: 0 }
