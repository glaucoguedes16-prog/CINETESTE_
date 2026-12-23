import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, Html, PerformanceMonitor } from '@react-three/drei'
import { CameraRig } from './CameraRig'
import { Lights } from './Lights'
import { Room } from './Room'
import { Screen } from './Screen'
import { SeatLabels } from './SeatLabels'
import { Seats } from './Seats'
import { ROWS, SEATS_PER_ROW, SEAT_BY_ID } from './layout'
import { useScene } from './sceneStore'
import {
  clampInitialDpr,
  detectGraphicsTier,
  getGraphicsProfile,
  isWebGLAvailable,
  lowerTier,
  type GraphicsTier,
} from './graphicsProfile'
import { usePageVisible } from '../lib/device'

interface Props {
  occupied: Set<string>
  selected: string[]
  palette: [string, string, string]
  caption: string
  image?: string
  interactive?: boolean
  onSeatClick?: (id: string) => void
}

interface ErrorBoundaryState {
  hasError: boolean
}

class WebGLErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch() {
    // Fallback rendered declaratively below
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

function TheaterFallback({
  occupied,
  selected,
  caption,
  image,
  interactive,
  onSeatClick,
  reason,
}: {
  occupied: Set<string>
  selected: string[]
  caption: string
  image?: string
  interactive: boolean
  onSeatClick?: (id: string) => void
  reason?: string
}) {
  if (!interactive) {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#02040a] p-6">
        {image && (
          <img
            src={image}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
        )}
        <div className="relative z-10 rounded-3xl border border-line bg-surface/90 px-6 py-5 text-center shadow-2xl">
          <p className="eyebrow">CineTeste</p>
          <p className="mt-2 text-base font-semibold text-fg">{caption}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_top,#0a1938_0%,#02040a_72%)] px-3 pt-36 pb-48 sm:px-6">
      <div className="w-full max-w-2xl rounded-3xl border border-line bg-surface/95 p-4 shadow-2xl sm:p-6">
        <div className="text-center">
          <p className="eyebrow">Seleção Interativa 2D</p>
          <p className="mt-1 text-xs text-muted">
            {reason ?? 'Modo leve ativado para melhor desempenho neste aparelho.'}
          </p>
        </div>

        <div className="mx-auto mt-4 max-w-md rounded-xl border border-accent/35 bg-accent/10 py-1.5 text-center text-[0.68rem] font-bold uppercase tracking-[0.22em] text-accent">
          Tela Laser 4K · {caption}
        </div>

        <div className="mt-5 space-y-1.5 overflow-x-auto pb-2">
          {ROWS.map((row) => (
            <div key={row} className="flex min-w-max items-center justify-center gap-1">
              <span className="w-4 text-center text-[0.7rem] font-bold text-accent">{row}</span>
              {Array.from({ length: SEATS_PER_ROW }, (_, idx) => {
                const num = idx + 1
                const id = `${row}${num}`
                const isSel = selected.includes(id)
                const isOcc = !isSel && occupied.has(id)
                return (
                  <span key={id} className="contents">
                    {num === 7 && <span className="w-2.5 sm:w-4" />}
                    <button
                      type="button"
                      disabled={isOcc}
                      aria-label={`Fila ${row} poltrona ${num}${isSel ? ', selecionada' : isOcc ? ', ocupada' : ', disponível'}`}
                      onClick={() => onSeatClick?.(id)}
                      className={`h-7 w-7 rounded text-[0.65rem] font-bold transition sm:h-8 sm:w-8 ${
                        isSel
                          ? 'bg-[#00e5ff] text-ink shadow-[0_0_12px_rgba(0,229,255,0.45)]'
                          : isOcc
                            ? 'cursor-not-allowed bg-elevated/45 text-subtle/45'
                            : 'bg-[#1d4ed8] text-white active:scale-95 hover:bg-accent'
                      }`}
                    >
                      {num}
                    </button>
                  </span>
                )
              })}
              <span className="w-4 text-center text-[0.7rem] font-bold text-accent">{row}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Theater({
  occupied,
  selected,
  palette,
  caption,
  image,
  interactive = true,
  onSeatClick,
}: Props) {
  const [tier, setTier] = useState<GraphicsTier>(() => detectGraphicsTier())
  const profile = useMemo(() => getGraphicsProfile(tier), [tier])
  const [dpr, setDpr] = useState<number>(() => clampInitialDpr(getGraphicsProfile(detectGraphicsTier())))
  const [webglReady] = useState<boolean>(() => isWebGLAvailable())
  const [contextLost, setContextLost] = useState(false)
  const [contextFatal, setContextFatal] = useState(false)
  const pageVisible = usePageVisible()

  const canvasElRef = useRef<HTMLCanvasElement | null>(null)
  const cleanupListenersRef = useRef<(() => void) | null>(null)
  const lostCountRef = useRef(0)

  const handleCreated = useCallback(({ gl, camera }: { gl: { domElement: HTMLCanvasElement }; camera: { layers: { enable: (n: number) => void } } }) => {
    camera.layers.enable(1)
    const el = gl.domElement
    if (canvasElRef.current === el) return
    cleanupListenersRef.current?.()
    canvasElRef.current = el

    const onLost = (e: Event) => {
      e.preventDefault()
      lostCountRef.current += 1
      setContextLost(true)
      if (lostCountRef.current >= 2) {
        setContextFatal(true)
      }
    }
    const onRestored = () => {
      setContextLost(false)
      setContextFatal(false)
    }

    el.addEventListener('webglcontextlost', onLost, false)
    el.addEventListener('webglcontextrestored', onRestored, false)
    cleanupListenersRef.current = () => {
      el.removeEventListener('webglcontextlost', onLost, false)
      el.removeEventListener('webglcontextrestored', onRestored, false)
    }
  }, [])

  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.()
      cleanupListenersRef.current = null
      canvasElRef.current = null
    }
  }, [])

  const fallback = (
    <TheaterFallback
      occupied={occupied}
      selected={selected}
      caption={caption}
      image={image}
      interactive={interactive}
      onSeatClick={onSeatClick}
      reason={
        contextFatal
          ? 'O contexto gráfico 3D foi interrompido. Continue escolhendo suas poltronas no mapa 2D.'
          : 'WebGL indisponível neste navegador. Continue escolhendo suas poltronas no mapa 2D.'
      }
    />
  )

  if (!webglReady || contextFatal) {
    return fallback
  }

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div className="relative h-full w-full">
        {contextLost && (
          <div className="glass absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <p className="text-sm font-medium text-fg">Restaurando visualização 3D…</p>
            <p className="text-xs text-muted">Você também pode alternar para o Mapa 2D nos controles abaixo.</p>
          </div>
        )}

        <Canvas
          dpr={dpr}
          frameloop={pageVisible && !contextLost ? 'always' : 'demand'}
          gl={{
            antialias: profile.antialias,
            powerPreference: profile.powerPreference,
            stencil: false,
            depth: true,
          }}
          camera={{ fov: 48, near: 0.1, far: 120, position: [0, 34, 13] }}
          onPointerMissed={() => useScene.getState().setHovered(null)}
          onCreated={handleCreated}
          className="touch-none"
        >
          <color attach="background" args={['#02040a']} />
          <fog attach="fog" args={['#02040a', 34, 72]} />
          <PerformanceMonitor
            onDecline={() => {
              setDpr(profile.minDpr)
            }}
            onIncline={() => {
              setDpr(clampInitialDpr(profile))
            }}
            onFallback={() => {
              const next = lowerTier(tier)
              if (next !== tier) {
                setTier(next)
                setDpr(getGraphicsProfile(next).minDpr)
              } else {
                setDpr(profile.minDpr)
              }
            }}
          />
          <AdaptiveDpr pixelated={false} />

          <Suspense fallback={null}>
            <Lights palette={palette} profile={profile} />
          </Suspense>
          <Room />
          <Screen palette={palette} caption={caption} image={image} profile={profile} />
          <Seats occupied={occupied} selected={selected} interactive={interactive} profile={profile} onSeatClick={onSeatClick} />
          {interactive && <SeatLabels occupied={occupied} selected={selected} profile={profile} />}
          <CameraRig />
          {interactive && <HoverLabel occupied={occupied} selected={selected} />}
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  )
}

function HoverLabel({ occupied, selected }: { occupied: Set<string>; selected: string[] }) {
  const hovered = useScene((s) => s.hovered)
  const mode = useScene((s) => s.mode)
  const preview = useScene((s) => s.preview)
  const isElevated = mode === 'overview' || mode === 'front' || mode === 'side'
  if (!hovered || !isElevated) return null
  const seat = SEAT_BY_ID.get(hovered)
  if (!seat) return null
  const status = selected.includes(hovered) ? 'Selecionada' : occupied.has(hovered) ? 'Ocupada' : 'Disponível'
  return (
    <Html
      position={[seat.position[0], seat.position[1] + 1.75, seat.position[2]]}
      center
      style={{ pointerEvents: 'none' }}
      zIndexRange={[20, 0]}
    >
      <div className="glass whitespace-nowrap rounded-2xl border border-line px-3 py-1.5 text-xs font-medium text-fg shadow-xl">
        Fila {seat.row} · Poltrona {seat.number}
        <span className={status === 'Ocupada' ? 'text-muted' : 'text-accent'}> — {status}</span>
        {preview && <span className="block text-center text-[0.68rem] text-white/60">Clique para ver a tela daqui</span>}
      </div>
    </Html>
  )
}
