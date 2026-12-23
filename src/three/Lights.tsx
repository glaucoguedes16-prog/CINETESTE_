import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { ROOM, SCREEN, SEAT_BY_ID } from './layout'
import { sceneLevel, useScene } from './sceneStore'
import type { GraphicsProfile } from './graphicsProfile'

let rectAreaInitialized = false
function ensureRectAreaLib() {
  if (!rectAreaInitialized) {
    RectAreaLightUniformsLib.init()
    rectAreaInitialized = true
  }
}

const damp = (a: number, b: number, lambda: number, dt: number) => a + (b - a) * (1 - Math.exp(-lambda * dt))

export function Lights({ palette, profile }: { palette: [string, string, string]; profile: GraphicsProfile }) {
  const scene = useThree((s) => s.scene)
  const ambient = useRef<THREE.AmbientLight>(null)
  const wash = useRef<THREE.Group>(null)
  const screenRectLight = useRef<THREE.RectAreaLight>(null)
  const screenDirLight = useRef<THREE.DirectionalLight>(null)
  const seatLight = useRef<THREE.PointLight>(null)

  const lastState = useRef({
    lights: -1,
    screen: -1,
    seatIntensity: -1,
    seatId: null as string | null,
  })

  if (profile.useRectAreaLight) {
    ensureRectAreaLib()
  }

  const idle = useMemo(() => new THREE.Color('#dbeafe'), [])
  const film = useMemo(() => new THREE.Color(palette[1]).lerp(new THREE.Color(palette[2]), 0.35), [palette])

  useEffect(() => {
    lastState.current.lights = -1
    lastState.current.screen = -1
  }, [palette, profile.tier])

  useEffect(() => {
    if (screenRectLight.current) {
      screenRectLight.current.lookAt(0, SCREEN.y, 20)
    }
  }, [profile.useRectAreaLight])

  const washZ = useMemo(() => {
    if (profile.washLightsPerSide === 1) return [11]
    if (profile.washLightsPerSide === 2) return [6, 16]
    return [4, 12, 18]
  }, [profile.washLightsPerSide])

  const washIntensityBase = profile.washLightsPerSide === 1 ? 42 : profile.washLightsPerSide === 2 ? 32 : 28

  useFrame((_, rawDt) => {
    if (document.hidden) return
    const dt = Math.min(rawDt, 0.1)
    const { lights, focusSeat, mode } = useScene.getState()
    const prev = lastState.current

    if (Math.abs(sceneLevel.lights - lights) > 0.001) {
      sceneLevel.lights = damp(sceneLevel.lights, lights, 1.4, dt)
    } else {
      sceneLevel.lights = lights
    }
    const L = sceneLevel.lights

    const lightsChanged = Math.abs(L - prev.lights) > 0.002
    if (lightsChanged) {
      if (ambient.current) ambient.current.intensity = 0.06 + 0.28 * L
      scene.environmentIntensity = 0.08 + 0.32 * L
      if (wash.current) {
        const children = wash.current.children
        for (let i = 0; i < children.length; i++) {
          ;(children[i] as THREE.PointLight).intensity = washIntensityBase * L
        }
      }
      prev.lights = L
    }

    if (Math.abs(sceneLevel.screen - prev.screen) > 0.002 || lightsChanged || prev.screen < 0) {
      if (screenRectLight.current) {
        screenRectLight.current.color.copy(idle).lerp(film, sceneLevel.screen)
        screenRectLight.current.intensity = 2.4 + 1.2 * (1 - sceneLevel.screen) * L
      }
      if (screenDirLight.current) {
        screenDirLight.current.color.copy(idle).lerp(film, sceneLevel.screen)
        screenDirLight.current.intensity = 0.55 + 0.55 * (1 - sceneLevel.screen) * L + 0.35 * sceneLevel.screen
      }
      prev.screen = sceneLevel.screen
    }

    if (seatLight.current) {
      const seat = focusSeat ? SEAT_BY_ID.get(focusSeat) : null
      const want = seat && (mode === 'focus' || mode === 'pov') ? 6.5 : 0
      if (seat && prev.seatId !== seat.id) {
        seatLight.current.position.set(seat.position[0], seat.position[1] + 2.4, seat.position[2] - 0.6)
        prev.seatId = seat.id
      } else if (!seat) {
        prev.seatId = null
      }
      const cur = seatLight.current.intensity
      if (Math.abs(cur - want) > 0.01) {
        const next = damp(cur, want, 3, dt)
        seatLight.current.intensity = Math.abs(next - want) <= 0.01 ? want : next
        prev.seatIntensity = seatLight.current.intensity
      } else if (prev.seatIntensity !== want) {
        seatLight.current.intensity = want
        prev.seatIntensity = want
      }
    }
  })

  const W = ROOM.halfWidth - 0.6
  return (
    <>
      <ambientLight ref={ambient} color="#bfdbfe" intensity={0.34} />
      <group ref={wash}>
        {washZ.flatMap((z) =>
          [-1, 1].map((s) => (
            <pointLight
              key={`${z}${s}`}
              position={[s * W, 5.5 + z * 0.15, z]}
              color="#38bdf8"
              distance={profile.washLightsPerSide === 1 ? 20 : 14}
              decay={2}
              intensity={washIntensityBase}
            />
          )),
        )}
      </group>

      {profile.useRectAreaLight ? (
        <rectAreaLight
          ref={screenRectLight}
          position={[0, SCREEN.y, SCREEN.z + 0.2]}
          width={SCREEN.width}
          height={SCREEN.height}
          rotation-y={0}
          intensity={3.6}
        />
      ) : (
        <directionalLight
          ref={screenDirLight}
          position={[0, SCREEN.y + 1.5, SCREEN.z + 1]}
          color="#dbeafe"
          intensity={1.0}
        />
      )}

      <pointLight ref={seatLight} color="#00e5ff" distance={5} decay={2} intensity={0} />

      <Environment resolution={profile.envResolution} frames={1}>
        <Lightformer form="rect" intensity={2.6} color="#e0f2fe" position={[0, 4, -10]} scale={[14, 6, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#38bdf8" position={[-9, 4, 6]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#38bdf8" position={[9, 4, 6]} rotation-y={-Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>
    </>
  )
}
