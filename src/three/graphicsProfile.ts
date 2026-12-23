import { prefersSaveData } from '../lib/device'

export type GraphicsTier = 'low' | 'medium' | 'high'

export interface GraphicsProfile {
  tier: GraphicsTier
  initialDpr: number
  minDpr: number
  maxDpr: number
  antialias: boolean
  powerPreference: WebGLPowerPreference
  envResolution: number
  washLightsPerSide: 1 | 2 | 3
  useRectAreaLight: boolean
  usePhysicalSeats: boolean
  seatRoundedSegments: number
  seatCylinderSegments: number
  popcornMax: number
  popcornLatheSegments: number
  popcornCupSegments: number
  popcornDetail: 0 | 1
  popcornStripeWidth: number
  useContactShadows: boolean
  contactShadowResolution: number
  screenMaxAnisotropy: number
  screenTitleScale: number
  screenImageSize: 'w780' | 'w1280'
  shaderOctaves: 3 | 4 | 5
  labelAtlasScale: number
  labelAnisotropy: number
  rowMarkerAnisotropy: number
}

const PROFILES: Record<GraphicsTier, GraphicsProfile> = {
  low: {
    tier: 'low',
    initialDpr: 1,
    minDpr: 0.75,
    maxDpr: 1.25,
    antialias: false,
    powerPreference: 'default',
    envResolution: 32,
    washLightsPerSide: 1,
    useRectAreaLight: false,
    usePhysicalSeats: false,
    seatRoundedSegments: 1,
    seatCylinderSegments: 8,
    popcornMax: 120,
    popcornLatheSegments: 24,
    popcornCupSegments: 20,
    popcornDetail: 0,
    popcornStripeWidth: 256,
    useContactShadows: false,
    contactShadowResolution: 64,
    screenMaxAnisotropy: 2,
    screenTitleScale: 0.5,
    screenImageSize: 'w780',
    shaderOctaves: 3,
    labelAtlasScale: 0.5,
    labelAnisotropy: 2,
    rowMarkerAnisotropy: 1,
  },
  medium: {
    tier: 'medium',
    initialDpr: 1.25,
    minDpr: 1,
    maxDpr: 1.5,
    antialias: true,
    powerPreference: 'default',
    envResolution: 64,
    washLightsPerSide: 2,
    useRectAreaLight: false,
    usePhysicalSeats: false,
    seatRoundedSegments: 1,
    seatCylinderSegments: 10,
    popcornMax: 180,
    popcornLatheSegments: 36,
    popcornCupSegments: 28,
    popcornDetail: 0,
    popcornStripeWidth: 256,
    useContactShadows: true,
    contactShadowResolution: 128,
    screenMaxAnisotropy: 4,
    screenTitleScale: 0.75,
    screenImageSize: 'w780',
    shaderOctaves: 4,
    labelAtlasScale: 0.75,
    labelAnisotropy: 4,
    rowMarkerAnisotropy: 2,
  },
  high: {
    tier: 'high',
    initialDpr: 1.75,
    minDpr: 1,
    maxDpr: 1.75,
    antialias: true,
    powerPreference: 'high-performance',
    envResolution: 128,
    washLightsPerSide: 3,
    useRectAreaLight: true,
    usePhysicalSeats: true,
    seatRoundedSegments: 2,
    seatCylinderSegments: 14,
    popcornMax: 260,
    popcornLatheSegments: 64,
    popcornCupSegments: 48,
    popcornDetail: 1,
    popcornStripeWidth: 512,
    useContactShadows: true,
    contactShadowResolution: 256,
    screenMaxAnisotropy: 8,
    screenTitleScale: 1,
    screenImageSize: 'w1280',
    shaderOctaves: 5,
    labelAtlasScale: 1,
    labelAnisotropy: 8,
    rowMarkerAnisotropy: 4,
  },
}

let cachedTier: GraphicsTier | null = null

export function detectGraphicsTier(): GraphicsTier {
  if (cachedTier) return cachedTier
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'high'

  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency ?? 4
  const memory = nav.deviceMemory
  const isCoarse = window.matchMedia('(pointer: coarse)').matches
  const isSmallScreen = window.innerWidth < 768
  const isMobile = isCoarse || isSmallScreen || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  const saveData = prefersSaveData()

  if (saveData || (memory !== undefined && memory <= 3) || cores <= 4) {
    cachedTier = 'low'
  } else if (isMobile || (memory !== undefined && memory <= 6) || cores <= 6) {
    cachedTier = 'medium'
  } else {
    cachedTier = 'high'
  }

  return cachedTier
}

export function getGraphicsProfile(tier: GraphicsTier = detectGraphicsTier()): GraphicsProfile {
  return PROFILES[tier]
}

export function lowerTier(tier: GraphicsTier): GraphicsTier {
  if (tier === 'high') return 'medium'
  return 'low'
}

export function clampInitialDpr(profile: GraphicsProfile): number {
  if (typeof window === 'undefined') return profile.initialDpr
  const native = window.devicePixelRatio || 1
  return Math.max(profile.minDpr, Math.min(native, profile.initialDpr))
}

let cachedWebGL: boolean | null = null

export function isWebGLAvailable(): boolean {
  if (cachedWebGL !== null) return cachedWebGL
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    const gl =
      (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null)
    const ok = Boolean(gl)
    if (gl) {
      const loseExt = gl.getExtension('WEBGL_lose_context')
      loseExt?.loseContext()
    }
    cachedWebGL = ok
    return ok
  } catch {
    cachedWebGL = false
    return false
  }
}
