import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Float, Lightformer } from '@react-three/drei'
import { seededRandom } from '../lib/format'
import { stripeTexture } from './textures'
import {
  clampInitialDpr,
  detectGraphicsTier,
  getGraphicsProfile,
  isWebGLAvailable,
  type GraphicsProfile,
} from './graphicsProfile'
import { usePageVisible, usePrefersReducedMotion } from '../lib/device'

const SCALE = { P: 0.82, M: 1, G: 1.16 } as const
export type BucketSize = keyof typeof SCALE

export interface SnackDisplay {
  size: BucketSize
  cups: 0 | 1 | 2
}

const RIM_Y = 1.6
const RIM_R = 0.86

function kernelGeometry(detail: 0 | 1) {
  const g = new THREE.IcosahedronGeometry(0.11, detail)
  const p = g.attributes.position
  const rand = seededRandom('kernel')
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.multiplyScalar(0.75 + rand() * 0.55)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

function Bucket({ size, count, profile, reducedMotion }: { size: BucketSize; count: number; profile: GraphicsProfile; reducedMotion: boolean }) {
  const invalidate = useThree((s) => s.invalidate)
  const group = useRef<THREE.Group>(null)
  const kernels = useRef<THREE.InstancedMesh>(null)
  const stripes = useMemo(() => stripeTexture('#1d4ed8', '#f1f5f9', 16, profile.popcornStripeWidth), [profile.popcornStripeWidth])
  const shell = useMemo(() => {
    const pts = [
      [0, 0],
      [0.55, 0],
      [0.57, 0.03],
      [RIM_R, RIM_Y],
      [RIM_R + 0.03, RIM_Y + 0.03],
      [RIM_R, RIM_Y + 0.05],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    return new THREE.LatheGeometry(pts, profile.popcornLatheSegments)
  }, [profile.popcornLatheSegments])
  const kernelGeo = useMemo(() => kernelGeometry(profile.popcornDetail), [profile.popcornDetail])
  const maxKernels = profile.popcornMax

  useEffect(() => () => stripes.dispose(), [stripes])
  useEffect(() => () => shell.dispose(), [shell])
  useEffect(() => () => kernelGeo.dispose(), [kernelGeo])

  useLayoutEffect(() => {
    if (!kernels.current) return
    const rand = seededRandom('heap')
    const o = new THREE.Object3D()
    const color = new THREE.Color()
    for (let i = 0; i < maxKernels; i++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * RIM_R * 0.98
      const dome = Math.cos((r / RIM_R) * Math.PI * 0.5) * 0.55
      o.position.set(Math.cos(a) * r, RIM_Y - 0.05 + rand() * dome, Math.sin(a) * r)
      o.rotation.set(rand() * 6, rand() * 6, rand() * 6)
      const s = 0.8 + rand() * 0.5
      o.scale.set(s, s * (0.8 + rand() * 0.3), s)
      o.updateMatrix()
      kernels.current.setMatrixAt(i, o.matrix)
      kernels.current.setColorAt(i, color.setHSL(0.11 + rand() * 0.02, 0.52 + rand() * 0.2, 0.8 + rand() * 0.12))
    }
    kernels.current.instanceMatrix.needsUpdate = true
    if (kernels.current.instanceColor) kernels.current.instanceColor.needsUpdate = true
  }, [maxKernels, kernelGeo])

  useEffect(() => {
    const g = group.current
    if (!g) return
    const s = SCALE[size]
    gsap.killTweensOf(g.scale)
    if (reducedMotion) {
      g.scale.set(s, s, s)
      invalidate()
      return
    }
    const tween = gsap.to(g.scale, { x: s, y: s, z: s, duration: 0.9, ease: 'elastic.out(1, 0.6)' })
    return () => {
      tween.kill()
    }
  }, [size, reducedMotion, invalidate])

  useEffect(() => {
    if (!kernels.current) return
    const scaledBase = Math.round(maxKernels * 0.42)
    const scaledStep = Math.round(maxKernels * 0.19)
    kernels.current.count = Math.min(maxKernels, Math.max(48, scaledBase + count * scaledStep))
    invalidate()
  }, [count, maxKernels, invalidate])

  return (
    <group ref={group}>
      <mesh geometry={shell}>
        <meshStandardMaterial map={stripes} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <instancedMesh ref={kernels} args={[kernelGeo, undefined, maxKernels]}>
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
    </group>
  )
}

function cupTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, 64, 256)
  ctx.fillStyle = '#1d4ed8'
  ctx.fillRect(0, 96, 64, 70)
  ctx.fillStyle = '#38bdf8'
  ctx.fillRect(0, 90, 64, 6)
  ctx.fillRect(0, 166, 64, 6)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function Cup({
  visible,
  x,
  z,
  delay = 0,
  segments,
  reducedMotion,
}: {
  visible: boolean
  x: number
  z: number
  delay?: number
  segments: number
  reducedMotion: boolean
}) {
  const invalidate = useThree((s) => s.invalidate)
  const group = useRef<THREE.Group>(null)
  const posRef = useRef({ x, z })
  const label = useMemo(cupTexture, [])
  const body = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.25, 0],
          [0.26, 0.02],
          [0.34, 1.05],
          [0.35, 1.07],
        ].map(([px, py]) => new THREE.Vector2(px, py)),
        segments,
      ),
    [segments],
  )

  useEffect(() => () => label.dispose(), [label])
  useEffect(() => () => body.dispose(), [body])

  useLayoutEffect(() => {
    posRef.current = { x, z }
  }, [x, z])

  useEffect(() => {
    const g = group.current
    if (!g) return
    gsap.killTweensOf(g.scale)
    if (reducedMotion) {
      gsap.killTweensOf(g.position)
      g.visible = visible
      g.scale.setScalar(visible ? 1 : 0.001)
      g.position.set(posRef.current.x, 0, posRef.current.z)
      invalidate()
      return
    }
    gsap.killTweensOf(g.position, 'y')
    if (visible) {
      g.visible = true
      const t1 = gsap.fromTo(g.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.9, delay, ease: 'back.out(1.6)' })
      const t2 = gsap.fromTo(g.position, { y: -0.6 }, { y: 0, duration: 0.9, delay, ease: 'power3.out' })
      return () => {
        t1.kill()
        t2.kill()
      }
    }
    const t3 = gsap.to(g.scale, {
      x: 0.001,
      y: 0.001,
      z: 0.001,
      duration: 0.35,
      ease: 'power2.in',
      onComplete: () => {
        g.visible = false
      },
    })
    return () => {
      t3.kill()
    }
  }, [visible, delay, reducedMotion, invalidate])

  useEffect(() => {
    const g = group.current
    if (!g) return
    if (reducedMotion) {
      g.position.x = x
      g.position.z = z
      invalidate()
      return
    }
    const tween = gsap.to(g.position, { x, z, duration: 0.8, ease: 'power3.inOut' })
    return () => {
      tween.kill()
    }
  }, [x, z, reducedMotion, invalidate])

  const lidSegs = Math.max(16, segments)
  return (
    <group ref={group} scale={0.001} visible={false}>
      <mesh geometry={body}>
        <meshStandardMaterial map={label} roughness={0.42} side={THREE.DoubleSide} />
      </mesh>
      <mesh position-y={1.09}>
        <cylinderGeometry args={[0.37, 0.36, 0.06, lidSegs]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.28} />
      </mesh>
      <mesh position-y={1.13}>
        <cylinderGeometry args={[0.2, 0.3, 0.05, lidSegs]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.28} />
      </mesh>
      <mesh position={[0.05, 1.42, 0]} rotation-z={-0.18}>
        <cylinderGeometry args={[0.022, 0.022, 0.7, 10]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.35} />
      </mesh>
    </group>
  )
}

function Showcase({
  display,
  count,
  profile,
  reducedMotion,
}: {
  display: SnackDisplay
  count: number
  profile: GraphicsProfile
  reducedMotion: boolean
}) {
  const invalidate = useThree((s) => s.invalidate)
  const rig = useRef<THREE.Group>(null)
  const bucketSlot = useRef<THREE.Group>(null)

  useEffect(() => {
    const slot = bucketSlot.current
    if (!slot) return
    const x = display.cups === 0 ? 0 : display.cups === 1 ? -0.45 : -0.6
    if (reducedMotion) {
      slot.position.x = x
      invalidate()
      return
    }
    const tween = gsap.to(slot.position, { x, duration: 0.9, ease: 'power3.inOut' })
    return () => {
      tween.kill()
    }
  }, [display.cups, reducedMotion, invalidate])

  useFrame(({ clock }) => {
    if (reducedMotion || document.hidden || !rig.current) return
    rig.current.rotation.y = Math.sin(clock.elapsedTime * 0.45) * 0.35
  })

  return (
    <group ref={rig} position-y={-0.95}>
      <group ref={bucketSlot}>
        <Bucket size={display.size} count={count} profile={profile} reducedMotion={reducedMotion} />
      </group>
      <Cup
        visible={display.cups >= 1}
        x={display.cups === 1 ? 0.85 : 0.95}
        z={0.35}
        segments={profile.popcornCupSegments}
        reducedMotion={reducedMotion}
      />
      <Cup
        visible={display.cups >= 2}
        x={0.7}
        z={-0.55}
        delay={0.12}
        segments={profile.popcornCupSegments}
        reducedMotion={reducedMotion}
      />
    </group>
  )
}

class PopcornErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

export function PopcornFallback({ display }: { display: SnackDisplay }) {
  const scaleLabel = display.size === 'P' ? 'Pequena' : display.size === 'G' ? 'Grande' : 'Média'
  const bucketScale = display.size === 'P' ? 'scale-90' : display.size === 'G' ? 'scale-105' : 'scale-100'
  return (
    <div className="flex h-full w-full items-center justify-center gap-4 px-6 pb-8">
      <div className={`transition-transform duration-500 ${bucketScale}`} aria-hidden>
        <svg viewBox="0 0 120 130" className="h-32 w-28 drop-shadow-[0_14px_24px_rgba(37,99,235,0.45)] sm:h-36 sm:w-32">
          <g fill="#fef3c7">
            <circle cx="42" cy="36" r="14" />
            <circle cx="60" cy="28" r="16" />
            <circle cx="78" cy="37" r="14" />
            <circle cx="51" cy="40" r="11" fill="#fde68a" />
            <circle cx="69" cy="40" r="12" fill="#fde68a" />
          </g>
          <polygon points="24,44 96,44 82,118 38,118" fill="#1d4ed8" />
          <polygon points="36,44 48,44 50,118 44,118" fill="#f1f5f9" />
          <polygon points="60,44 72,44 68,118 60,118" fill="#f1f5f9" />
          <polygon points="84,44 92,44 80,118 76,118" fill="#f1f5f9" opacity="0.7" />
          <rect x="21" y="40" width="78" height="8" rx="4" fill="#38bdf8" />
        </svg>
      </div>
      {display.cups > 0 && (
        <div className="flex items-end gap-2" aria-hidden>
          {Array.from({ length: display.cups }, (_, i) => (
            <svg key={i} viewBox="0 0 60 110" className="h-24 w-12 drop-shadow-[0_10px_18px_rgba(56,189,248,0.3)] sm:h-28 sm:w-14">
              <line x1="34" y1="6" x2="29" y2="30" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
              <polygon points="10,32 50,32 43,102 17,102" fill="#f8fafc" />
              <polygon points="13,56 47,56 45,78 15,78" fill="#1d4ed8" />
              <rect x="7" y="27" width="46" height="7" rx="3.5" fill="#e2e8f0" />
            </svg>
          ))}
        </div>
      )}
      <div className="sr-only">
        Pipoca {scaleLabel} com {display.cups} {display.cups === 1 ? 'bebida' : 'bebidas'}.
      </div>
    </div>
  )
}

export default function PopcornScene({ display, count }: { display: SnackDisplay; count: number }) {
  const profile = useMemo(() => getGraphicsProfile(detectGraphicsTier()), [])
  const [webglReady] = useState<boolean>(() => isWebGLAvailable())
  const [contextLost, setContextLost] = useState(false)
  const [contextFatal, setContextFatal] = useState(false)
  const pageVisible = usePageVisible()
  const reducedMotion = usePrefersReducedMotion()

  const canvasElRef = useRef<HTMLCanvasElement | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  const lostCountRef = useRef(0)

  const handleCreated = useCallback(({ gl }: { gl: { domElement: HTMLCanvasElement } }) => {
    const el = gl.domElement
    if (canvasElRef.current === el) return
    cleanupRef.current?.()
    canvasElRef.current = el

    const onLost = (e: Event) => {
      e.preventDefault()
      lostCountRef.current += 1
      setContextLost(true)
      if (lostCountRef.current >= 2) setContextFatal(true)
    }
    const onRestored = () => {
      setContextLost(false)
      setContextFatal(false)
    }

    el.addEventListener('webglcontextlost', onLost, false)
    el.addEventListener('webglcontextrestored', onRestored, false)
    cleanupRef.current = () => {
      el.removeEventListener('webglcontextlost', onLost, false)
      el.removeEventListener('webglcontextrestored', onRestored, false)
    }
  }, [])

  useEffect(() => {
    return () => {
      cleanupRef.current?.()
      cleanupRef.current = null
      canvasElRef.current = null
    }
  }, [])

  const fallback = <PopcornFallback display={display} />
  if (!webglReady || contextFatal) return fallback

  return (
    <PopcornErrorBoundary fallback={fallback}>
      <div className="relative h-full w-full">
        {contextLost && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface/80">
            {fallback}
          </div>
        )}
        <Canvas
          dpr={clampInitialDpr(profile)}
          frameloop={pageVisible && !contextLost && !reducedMotion ? 'always' : 'demand'}
          camera={{ position: [0, 1.1, 4.9], fov: 34 }}
          gl={{ antialias: profile.antialias, alpha: true, powerPreference: profile.powerPreference }}
          onCreated={handleCreated}
        >
          <ambientLight intensity={0.45} />
          <directionalLight position={[3, 5, 3]} intensity={2.2} color="#e0f2fe" />
          <spotLight position={[-4, 3, -3]} intensity={32} angle={0.5} penumbra={1} color="#38bdf8" />
          <Float speed={reducedMotion ? 0 : 1.2} rotationIntensity={reducedMotion ? 0 : 0.15} floatIntensity={reducedMotion ? 0 : 0.35}>
            <Showcase display={display} count={count} profile={profile} reducedMotion={reducedMotion} />
          </Float>
          {profile.useContactShadows && (
            <ContactShadows
              position={[0, -1.05, 0]}
              opacity={0.65}
              scale={6}
              blur={2.6}
              far={2}
              frames={1}
              resolution={profile.contactShadowResolution}
            />
          )}
          <Environment resolution={profile.tier === 'low' ? 32 : 64} frames={1}>
            <Lightformer form="rect" intensity={2.2} position={[0, 3, 4]} scale={[6, 3, 1]} />
            <Lightformer form="rect" intensity={1.8} color="#38bdf8" position={[-4, 1, -2]} scale={[3, 6, 1]} />
          </Environment>
        </Canvas>
      </div>
    </PopcornErrorBoundary>
  )
}
