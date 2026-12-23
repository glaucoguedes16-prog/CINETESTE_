import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { AISLE_HALF, FIRST_ROW_Z, ROOM, ROWS, ROW_DEPTH, ROW_RISE, SCREEN, floorAt, rowZ } from './layout'
import { sceneLevel } from './sceneStore'
import { coneTexture } from './textures'

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  const g = new THREE.BoxGeometry(w, h, d)
  g.translate(x, y, z)
  return g
}

function merge(list: THREE.BufferGeometry[]) {
  const m = mergeGeometries(list)!
  list.forEach((g) => g.dispose())
  return m
}

const LED = new THREE.Color('#38bdf8')
const SCONCE = new THREE.Color('#60a5fa')

const SCONCES = [1.6, 5.4, 9.4, 13.4, 17.4].flatMap((z) =>
  [-1, 1].map((side) => ({ side, z, y: floorAt(z) + 3.6 })),
)

export function Room() {
  const { structure, steps, leds } = useMemo(() => {
    const W = ROOM.halfWidth
    const A = AISLE_HALF
    const stepsList: THREE.BufferGeometry[] = []
    const ledList: THREE.BufferGeometry[] = []

    for (let i = 1; i < ROWS.length; i++) {
      const h = i * ROW_RISE
      const z = rowZ(i)
      for (const side of [-1, 1]) {
        const pw = W - A
        const px = side * (A + pw / 2)
        stepsList.push(box(pw, h, ROW_DEPTH, px, h / 2, z))
        ledList.push(box(pw - 0.2, 0.018, 0.03, px, h + 0.002, z - ROW_DEPTH / 2 + 0.02))
      }
      stepsList.push(box(A * 2, h - ROW_RISE / 2, ROW_DEPTH / 2, 0, (h - ROW_RISE / 2) / 2, z - ROW_DEPTH / 4))
      stepsList.push(box(A * 2, h, ROW_DEPTH / 2, 0, h / 2, z + ROW_DEPTH / 4))
      ledList.push(box(A * 2 - 0.1, 0.018, 0.03, 0, h - ROW_RISE / 2 + 0.002, z - ROW_DEPTH / 2 + 0.02))
      ledList.push(box(A * 2 - 0.1, 0.018, 0.03, 0, h + 0.002, z + 0.02))
    }
    const lastH = (ROWS.length - 1) * ROW_RISE
    const backDepth = ROOM.back - (rowZ(ROWS.length - 1) + ROW_DEPTH / 2)
    stepsList.push(box(W * 2, lastH, backDepth, 0, lastH / 2, ROOM.back - backDepth / 2))

    const z0 = FIRST_ROW_Z - ROW_DEPTH / 2
    const z1 = rowZ(ROWS.length - 1) + ROW_DEPTH / 2
    const len = Math.hypot(z1 - z0, lastH)
    const angle = Math.atan2(lastH, z1 - z0)
    const struct: THREE.BufferGeometry[] = []
    for (const side of [-1, 1]) {
      const rail = new THREE.BoxGeometry(0.06, 0.06, len)
      rail.rotateX(-angle)
      rail.translate(side * (W - 0.12), 1.0 + lastH / 2, (z0 + z1) / 2)
      struct.push(rail)
      const strip = new THREE.BoxGeometry(0.03, 0.012, len)
      strip.rotateX(-angle)
      strip.translate(side * (W - 0.12), 0.965 + lastH / 2, (z0 + z1) / 2)
      ledList.push(strip)
    }

    for (let z = ROOM.front + 1.6; z < ROOM.back; z += 2) {
      for (const side of [-1, 1]) {
        struct.push(box(0.22, ROOM.height, 0.14, side * (W - 0.11), ROOM.height / 2, z + 1.6))
      }
    }
    for (const s of SCONCES) struct.push(box(0.08, 0.36, 0.16, s.side * (W - 0.04), s.y, s.z))
    struct.push(box(SCREEN.width + 0.7, SCREEN.height + 0.7, 0.12, 0, SCREEN.y, SCREEN.z - 0.06))
    ledList.push(box(SCREEN.width + 0.74, 0.025, 0.03, 0, SCREEN.y + SCREEN.height / 2 + 0.35, SCREEN.z + 0.01))
    ledList.push(box(SCREEN.width + 0.74, 0.025, 0.03, 0, SCREEN.y - SCREEN.height / 2 - 0.35, SCREEN.z + 0.01))

    return { structure: merge(struct), steps: merge(stepsList), leds: merge(ledList) }
  }, [])

  useEffect(() => {
    return () => {
      structure.dispose()
      steps.dispose()
      leds.dispose()
    }
  }, [structure, steps, leds])

  const ledMat = useRef<THREE.MeshBasicMaterial>(null)
  const lastLights = useRef(-1)
  useFrame(() => {
    if (document.hidden || !ledMat.current) return
    if (Math.abs(sceneLevel.lights - lastLights.current) <= 0.002) return
    lastLights.current = sceneLevel.lights
    ledMat.current.color.copy(LED).multiplyScalar(0.28 + sceneLevel.lights * 0.95)
  })

  const W = ROOM.halfWidth
  const L = ROOM.back - ROOM.front
  const midZ = (ROOM.back + ROOM.front) / 2

  return (
    <group>
      <mesh position={[0, 0, (ROOM.front + FIRST_ROW_Z) / 2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[W * 2, FIRST_ROW_Z - ROOM.front + ROW_DEPTH]} />
        <meshStandardMaterial color="#070d1d" roughness={0.95} />
      </mesh>
      <mesh geometry={steps}>
        <meshStandardMaterial color="#0a1329" roughness={0.9} />
      </mesh>

      <mesh position={[-W, ROOM.height / 2, midZ]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[L, ROOM.height]} />
        <meshStandardMaterial color="#0e1a36" roughness={0.84} />
      </mesh>
      <mesh position={[W, ROOM.height / 2, midZ]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[L, ROOM.height]} />
        <meshStandardMaterial color="#0e1a36" roughness={0.84} />
      </mesh>
      <mesh position={[0, ROOM.height, midZ]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[W * 2, L]} />
        <meshStandardMaterial color="#040711" roughness={1} />
      </mesh>
      <mesh position={[0, ROOM.height / 2, ROOM.front]}>
        <planeGeometry args={[W * 2, ROOM.height]} />
        <meshStandardMaterial color="#03060f" roughness={1} />
      </mesh>
      <mesh position={[0, ROOM.height / 2, ROOM.back]} rotation-y={Math.PI}>
        <planeGeometry args={[W * 2, ROOM.height]} />
        <meshStandardMaterial color="#081024" roughness={1} />
      </mesh>
      <mesh position={[0, ROOM.height - 1.6, ROOM.back - 0.02]} rotation-y={Math.PI}>
        <planeGeometry args={[0.9, 0.5]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>

      <mesh geometry={structure}>
        <meshStandardMaterial color="#0b152c" roughness={0.55} metalness={0.28} />
      </mesh>
      <mesh geometry={leds}>
        <meshBasicMaterial ref={ledMat} toneMapped={false} />
      </mesh>

      <SconceGlows />
    </group>
  )
}

function SconceGlows() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const map = useMemo(coneTexture, [])
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.5, 3.4)
    g.translate(0, 1.7, 0)
    return g
  }, [])
  const count = SCONCES.length * 2

  useEffect(() => {
    return () => {
      map.dispose()
      geometry.dispose()
    }
  }, [map, geometry])

  useLayoutEffect(() => {
    if (!ref.current) return
    const o = new THREE.Object3D()
    let i = 0
    for (const s of SCONCES) {
      for (const dir of [1, -1]) {
        o.position.set(s.side * (ROOM.halfWidth - 0.05), s.y + dir * 0.14, s.z)
        o.rotation.set(0, (-s.side * Math.PI) / 2, dir === 1 ? 0 : Math.PI)
        o.scale.set(1, dir === 1 ? 1 : 0.8, 1)
        o.updateMatrix()
        ref.current.setMatrixAt(i++, o.matrix)
      }
    }
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [])

  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const lastLights = useRef(-1)
  useFrame(() => {
    if (document.hidden || !mat.current) return
    if (Math.abs(sceneLevel.lights - lastLights.current) <= 0.002) return
    lastLights.current = sceneLevel.lights
    mat.current.opacity = 0.16 + sceneLevel.lights * 0.88
  })

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]}>
      <meshBasicMaterial
        ref={mat}
        map={map}
        color={SCONCE}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </instancedMesh>
  )
}

export { SCONCES }
