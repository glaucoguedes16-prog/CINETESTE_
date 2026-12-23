import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { useFrame, useThree } from '@react-three/fiber'
import { SCREEN, SEAT_BY_ID } from './layout'
import { useScene, type SceneMode } from './sceneStore'
import { getPrefersReducedMotion } from '../lib/device'

type V = [number, number, number]

const SHOTS = {
  intro: { pos: [0, 34, 13] as V, target: [0, 0, 12.6] as V },
  overview: { pos: [0, 15.2, 31] as V, target: [0, 3.6, 9.4] as V },
  front: { pos: [0, 3.4, 3.2] as V, target: [0, 3.2, 13.5] as V },
  side: { pos: [11.5, 11.2, 19.5] as V, target: [-0.8, 3.4, 8.5] as V },
}

const screenCenter: V = [0, SCREEN.y - 0.15, SCREEN.z]

function seatShots(id: string) {
  const s = SEAT_BY_ID.get(id)
  if (!s) return null
  const [x, y, z] = s.position
  return {
    close: { pos: [x + 1.5, y + 1.7, z - 2.3] as V, target: [x, y + 0.55, z] as V },
    pov: { pos: [x, y + 1.18, z + 0.18] as V, target: screenCenter },
  }
}

const isOrbitMode = (m: SceneMode) => m === 'overview' || m === 'front' || m === 'side'

export function CameraRig() {
  const camera = useThree((s) => s.camera)
  const dom = useThree((s) => s.gl.domElement)
  const mode = useScene((s) => s.mode)
  const focusSeat = useScene((s) => s.focusSeat)
  const setMode = useScene((s) => s.setMode)

  const pos = useRef(new THREE.Vector3(...SHOTS.intro.pos))
  const target = useRef(new THREE.Vector3(...SHOTS.intro.target))
  const look = useRef({ yaw: 0, pitch: 0, tYaw: 0, tPitch: 0, zoom: 1, tZoom: 1 })
  const modeRef = useRef<SceneMode>(mode)
  const tlRef = useRef<gsap.core.Timeline | null>(null)
  const dirtyRef = useRef(true)
  const lastFrame = useRef({
    px: 0,
    py: 0,
    posX: 0,
    posY: 0,
    posZ: 0,
    tX: 0,
    tY: 0,
    tZ: 0,
    yaw: 0,
    pitch: 0,
    zoom: 1,
    mode: mode,
  })
  modeRef.current = mode

  useEffect(() => {
    const activePointers = new Set<number>()
    let down = false
    let pinching = false
    let lx = 0
    let ly = 0
    let pinchDist = 0

    const resetTouch = () => {
      activePointers.clear()
      down = false
      pinching = false
      pinchDist = 0
    }

    const onDown = (e: PointerEvent) => {
      activePointers.add(e.pointerId)
      if (activePointers.size >= 2) {
        down = false
        pinching = true
        return
      }
      down = true
      lx = e.clientX
      ly = e.clientY
    }

    const onMove = (e: PointerEvent) => {
      if (!down || pinching || !activePointers.has(e.pointerId)) return
      const m = modeRef.current
      if (!isOrbitMode(m) && m !== 'pov') return
      const l = look.current
      l.tYaw += (e.clientX - lx) * (m === 'pov' ? 0.0035 : 0.004)
      if (m === 'pov') l.tPitch -= (e.clientY - ly) * 0.0025
      const maxYaw = m === 'pov' ? 1.1 : 0.85
      l.tYaw = THREE.MathUtils.clamp(l.tYaw, -maxYaw, maxYaw)
      l.tPitch = THREE.MathUtils.clamp(l.tPitch, -0.35, 0.3)
      lx = e.clientX
      ly = e.clientY
      dirtyRef.current = true
    }

    const onUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId)
      if (activePointers.size === 0) {
        down = false
        pinching = false
      } else if (activePointers.size === 1) {
        pinching = false
        down = false
      }
    }

    const onPointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId)
      if (activePointers.size === 0) resetTouch()
      else down = false
    }

    const onWheel = (e: WheelEvent) => {
      if (!isOrbitMode(modeRef.current)) return
      look.current.tZoom = THREE.MathUtils.clamp(look.current.tZoom + e.deltaY * 0.0008, 0.52, 1.2)
      dirtyRef.current = true
    }

    const getPinchDistance = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX
      const dy = touches[0].clientY - touches[1].clientY
      return Math.hypot(dx, dy)
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        pinching = true
        down = false
        pinchDist = getPinchDistance(e.touches)
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && isOrbitMode(modeRef.current)) {
        pinching = true
        down = false
        const dist = getPinchDistance(e.touches)
        if (pinchDist > 0) {
          const delta = (pinchDist - dist) * 0.003
          look.current.tZoom = THREE.MathUtils.clamp(look.current.tZoom + delta, 0.52, 1.2)
          dirtyRef.current = true
        }
        pinchDist = dist
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchDist = 0
        pinching = false
      }
      if (e.touches.length === 0) resetTouch()
    }

    const onTouchCancel = () => {
      resetTouch()
    }

    dom.addEventListener('pointerdown', onDown)
    dom.addEventListener('lostpointercapture', resetTouch)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onPointerCancel)
    dom.addEventListener('wheel', onWheel, { passive: true })
    dom.addEventListener('touchstart', onTouchStart, { passive: true })
    dom.addEventListener('touchmove', onTouchMove, { passive: true })
    dom.addEventListener('touchend', onTouchEnd, { passive: true })
    dom.addEventListener('touchcancel', onTouchCancel, { passive: true })
    window.addEventListener('blur', resetTouch)

    return () => {
      dom.removeEventListener('pointerdown', onDown)
      dom.removeEventListener('lostpointercapture', resetTouch)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      dom.removeEventListener('wheel', onWheel)
      dom.removeEventListener('touchstart', onTouchStart)
      dom.removeEventListener('touchmove', onTouchMove)
      dom.removeEventListener('touchend', onTouchEnd)
      dom.removeEventListener('touchcancel', onTouchCancel)
      window.removeEventListener('blur', resetTouch)
    }
  }, [dom])

  useEffect(() => {
    const onVisibility = () => {
      const tl = tlRef.current
      if (!tl) return
      if (document.hidden) tl.pause()
      else tl.resume()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    const p = pos.current
    const t = target.current
    const fly = (tl: gsap.core.Timeline, shot: { pos: V; target: V }, duration: number, at?: number | string) => {
      tl.to(p, { x: shot.pos[0], y: shot.pos[1], z: shot.pos[2], duration, ease: 'power3.inOut' }, at)
      tl.to(t, { x: shot.target[0], y: shot.target[1], z: shot.target[2], duration, ease: 'power3.inOut' }, '<')
    }
    const speed = getPrefersReducedMotion() ? 0.01 : 1
    const tl = gsap.timeline({
      defaults: { overwrite: 'auto' },
      paused: typeof document !== 'undefined' && document.hidden,
    }).timeScale(1 / speed)
    tlRef.current = tl
    dirtyRef.current = true

    const l = look.current
    if (mode !== 'pov') {
      l.tYaw = 0
      l.tPitch = 0
    }

    if (mode === 'intro') {
      p.set(...SHOTS.intro.pos)
      t.set(...SHOTS.intro.target)
      fly(tl, SHOTS.overview, 2.5, 0.25)
      tl.call(() => setMode('overview'))
    } else if (mode === 'overview') {
      l.tZoom = 1
      fly(tl, SHOTS.overview, 1.6)
    } else if (mode === 'front') {
      l.tZoom = 1
      fly(tl, SHOTS.front, 1.6)
    } else if (mode === 'side') {
      l.tZoom = 1
      fly(tl, SHOTS.side, 1.6)
    } else if (mode === 'focus' && focusSeat) {
      const s = seatShots(focusSeat)
      if (s) {
        fly(tl, s.close, 1.5)
        fly(tl, s.pov, 1.6, '+=0.3')
        tl.call(() => setMode('pov'))
      }
    } else if ((mode === 'pov' || mode === 'show') && focusSeat) {
      const s = seatShots(focusSeat)
      if (s && p.distanceTo(new THREE.Vector3(...s.pov.pos)) > 0.05) {
        fly(tl, s.pov, mode === 'show' ? 2.4 : 1.5)
      }
    }

    return () => {
      tl.kill()
      if (tlRef.current === tl) tlRef.current = null
    }
  }, [mode, focusSeat, setMode])

  const dir = useRef(new THREE.Vector3())
  const tmp = useRef(new THREE.Vector3())
  useFrame((state, rawDt) => {
    if (document.hidden) return
    const dt = Math.min(rawDt, 0.1)
    const l = look.current
    const k = 1 - Math.exp(-dt * 6)
    const prev = lastFrame.current
    const m = modeRef.current
    const px = state.pointer.x
    const py = state.pointer.y
    const p = pos.current
    const t = target.current

    const yawDiff = Math.abs(l.tYaw - l.yaw)
    const pitchDiff = Math.abs(l.tPitch - l.pitch)
    const zoomDiff = Math.abs(l.tZoom - l.zoom)
    const animating = Boolean(tlRef.current?.isActive())
    const lookMoving = yawDiff > 0.0005 || pitchDiff > 0.0005 || zoomDiff > 0.0005
    const pointerChanged = Math.abs(px - prev.px) > 0.002 || Math.abs(py - prev.py) > 0.002
    const targetChanged =
      Math.abs(p.x - prev.posX) > 0.001 ||
      Math.abs(p.y - prev.posY) > 0.001 ||
      Math.abs(p.z - prev.posZ) > 0.001 ||
      Math.abs(t.x - prev.tX) > 0.001 ||
      Math.abs(t.y - prev.tY) > 0.001 ||
      Math.abs(t.z - prev.tZ) > 0.001

    if (!dirtyRef.current && !animating && !lookMoving && !pointerChanged && !targetChanged && m === prev.mode) {
      return
    }

    if (yawDiff > 0.0005) l.yaw += (l.tYaw - l.yaw) * k
    else l.yaw = l.tYaw
    if (pitchDiff > 0.0005) l.pitch += (l.tPitch - l.pitch) * k
    else l.pitch = l.tPitch
    if (zoomDiff > 0.0005) l.zoom += (l.tZoom - l.zoom) * k
    else l.zoom = l.tZoom

    if (isOrbitMode(m) || m === 'intro' || m === 'focus') {
      const rel = tmp.current.copy(p).sub(t)
      if (isOrbitMode(m)) rel.multiplyScalar(l.zoom)
      rel.applyAxisAngle(THREE.Object3D.DEFAULT_UP, l.yaw + (isOrbitMode(m) ? px * 0.04 : 0))
      camera.position.copy(t).add(rel)
      if (isOrbitMode(m)) camera.position.y += py * 0.4
      camera.lookAt(t)
    } else {
      camera.position.copy(p)
      const d = dir.current.copy(t).sub(p)
      const len = d.length()
      d.applyAxisAngle(THREE.Object3D.DEFAULT_UP, l.yaw + (m === 'pov' ? -px * 0.03 : 0))
      d.y += (l.pitch + (m === 'pov' ? py * 0.02 : 0)) * len
      camera.lookAt(tmp.current.copy(p).add(d))
    }

    prev.px = px
    prev.py = py
    prev.posX = p.x
    prev.posY = p.y
    prev.posZ = p.z
    prev.tX = t.x
    prev.tY = t.y
    prev.tZ = t.z
    prev.yaw = l.yaw
    prev.pitch = l.pitch
    prev.zoom = l.zoom
    prev.mode = m
    dirtyRef.current = false
  })

  return null
}
