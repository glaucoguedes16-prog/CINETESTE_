import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { AISLE_HALF, ROWS, SEATS, SEATS_PER_ROW, rowY, rowZ } from './layout'
import { useScene } from './sceneStore'
import type { GraphicsProfile } from './graphicsProfile'

const CELL_W = 128
const CELL_H = 64

function labelAtlas(scale: number, maxAnisotropy: number) {
  const fullW = CELL_W * SEATS_PER_ROW
  const fullH = CELL_H * ROWS.length
  const c = document.createElement('canvas')
  c.width = Math.max(256, Math.round(fullW * scale))
  c.height = Math.max(128, Math.round(fullH * scale))
  const ctx = c.getContext('2d')!
  ctx.scale(c.width / fullW, c.height / fullH)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 34px Inter, -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif'
  for (const s of SEATS) {
    const col = s.number - 1
    const row = ROWS.indexOf(s.row as (typeof ROWS)[number])
    const x = col * CELL_W
    const y = row * CELL_H
    ctx.fillStyle = 'rgba(2, 6, 18, 0.72)'
    ctx.beginPath()
    ctx.roundRect(x + 14, y + 10, CELL_W - 28, CELL_H - 20, 14)
    ctx.fill()
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(s.id, x + CELL_W / 2, y + CELL_H / 2 + 1)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.anisotropy = maxAnisotropy
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function rowMarkerAtlas(scale: number, maxAnisotropy: number) {
  const fullW = 64 * ROWS.length
  const fullH = 64
  const c = document.createElement('canvas')
  c.width = Math.max(256, Math.round(fullW * scale))
  c.height = Math.max(32, Math.round(fullH * scale))
  const ctx = c.getContext('2d')!
  ctx.scale(c.width / fullW, c.height / fullH)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '800 36px Inter, -apple-system, sans-serif'
  ROWS.forEach((r, idx) => {
    const x = idx * 64
    ctx.fillStyle = 'rgba(6, 14, 34, 0.9)'
    ctx.beginPath()
    ctx.roundRect(x + 8, 8, 48, 48, 12)
    ctx.fill()
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = '#38bdf8'
    ctx.fillText(r, x + 32, 33)
  })
  const tex = new THREE.CanvasTexture(c)
  tex.anisotropy = maxAnisotropy
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const vertex = `
  attribute vec2 aCell;
  attribute vec3 aTint;
  attribute float aAlpha;
  uniform vec2 uGrid;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    vUv = (uv + aCell) / uGrid;
    vTint = aTint;
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`
const fragment = `
  precision mediump float;
  uniform sampler2D uMap;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    vec4 t = texture2D(uMap, vUv);
    gl_FragColor = vec4(t.rgb * vTint, t.a * vAlpha * uFade);
    #include <colorspace_fragment>
  }
`

export function SeatLabels({
  occupied,
  selected,
  profile,
}: {
  occupied: Set<string>
  selected: string[]
  profile: GraphicsProfile
}) {
  const gl = useThree((s) => s.gl)
  const mesh = useRef<THREE.InstancedMesh>(null)
  const rowMesh = useRef<THREE.InstancedMesh>(null)

  const maxAniso = gl.capabilities.getMaxAnisotropy()
  const map = useMemo(
    () => labelAtlas(profile.labelAtlasScale, Math.min(maxAniso, profile.labelAnisotropy)),
    [profile.labelAtlasScale, profile.labelAnisotropy, maxAniso],
  )
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.36, 0.18)
    const cells = new Float32Array(SEATS.length * 2)
    SEATS.forEach((s, i) => {
      cells[i * 2] = s.number - 1
      cells[i * 2 + 1] = ROWS.length - 1 - ROWS.indexOf(s.row as (typeof ROWS)[number])
    })
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2))
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(SEATS.length * 3).fill(1), 3))
    g.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array(SEATS.length).fill(1), 1))
    return g
  }, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        uniforms: { uMap: { value: map }, uFade: { value: 1 }, uGrid: { value: new THREE.Vector2(SEATS_PER_ROW, ROWS.length) } },
      }),
    [map],
  )

  const rowMap = useMemo(
    () => rowMarkerAtlas(profile.labelAtlasScale, Math.min(maxAniso, profile.rowMarkerAnisotropy)),
    [profile.labelAtlasScale, profile.rowMarkerAnisotropy, maxAniso],
  )
  const rowGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.32, 0.32)
    const cells = new Float32Array(ROWS.length * 2 * 2)
    const tints = new Float32Array(ROWS.length * 2 * 3).fill(1)
    const alphas = new Float32Array(ROWS.length * 2).fill(0.95)
    ROWS.forEach((_, idx) => {
      cells[idx * 4] = idx
      cells[idx * 4 + 1] = 0
      cells[idx * 4 + 2] = idx
      cells[idx * 4 + 3] = 0
    })
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2))
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3))
    g.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(alphas, 1))
    return g
  }, [])
  const rowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        uniforms: { uMap: { value: rowMap }, uFade: { value: 1 }, uGrid: { value: new THREE.Vector2(ROWS.length, 1) } },
      }),
    [rowMap],
  )

  useEffect(() => () => map.dispose(), [map])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => rowMap.dispose(), [rowMap])
  useEffect(() => () => rowGeo.dispose(), [rowGeo])
  useEffect(() => () => rowMat.dispose(), [rowMat])

  useLayoutEffect(() => {
    if (!mesh.current || !rowMesh.current) return
    mesh.current.layers.set(1)
    const o = new THREE.Object3D()
    SEATS.forEach((s, i) => {
      o.position.set(s.position[0], s.position[1] + 1.47, s.position[2] + 0.56)
      o.rotation.set(-0.75, 0, 0)
      o.updateMatrix()
      mesh.current!.setMatrixAt(i, o.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true

    rowMesh.current.layers.set(1)
    let k = 0
    ROWS.forEach((_, idx) => {
      for (const side of [-1, 1]) {
        o.position.set(side * (AISLE_HALF - 0.16), rowY(idx) + 0.24, rowZ(idx) - 0.35)
        o.rotation.set(-0.45, 0, 0)
        o.updateMatrix()
        rowMesh.current!.setMatrixAt(k++, o.matrix)
      }
    })
    rowMesh.current.instanceMatrix.needsUpdate = true
  }, [geometry, rowGeo])

  useEffect(() => {
    const tint = geometry.getAttribute('aTint') as THREE.InstancedBufferAttribute
    const alpha = geometry.getAttribute('aAlpha') as THREE.InstancedBufferAttribute
    const sel = new Set(selected)
    SEATS.forEach((s, i) => {
      if (sel.has(s.id)) {
        tint.setXYZ(i, 0.0, 0.9, 1.0)
        alpha.setX(i, 1)
      } else if (occupied.has(s.id)) {
        tint.setXYZ(i, 0.55, 0.62, 0.75)
        alpha.setX(i, 0.32)
      } else {
        tint.setXYZ(i, 0.96, 0.98, 1.0)
        alpha.setX(i, 0.95)
      }
    })
    tint.needsUpdate = true
    alpha.needsUpdate = true
  }, [geometry, occupied, selected])

  useFrame((_, rawDt) => {
    if (document.hidden || !mesh.current || !rowMesh.current) return
    const dt = Math.min(rawDt, 0.1)
    const { showNumbers, mode } = useScene.getState()
    const isElevated = mode === 'overview' || mode === 'front' || mode === 'side'

    const target = showNumbers && isElevated ? 1 : 0
    const u = material.uniforms.uFade
    if (Math.abs(u.value - target) > 0.005) {
      u.value += (target - u.value) * (1 - Math.exp(-dt * 8))
      if (Math.abs(u.value - target) <= 0.005) u.value = target
      mesh.current.visible = u.value > 0.01
    }

    const rowTarget = isElevated ? 1 : 0
    const ru = rowMat.uniforms.uFade
    if (Math.abs(ru.value - rowTarget) > 0.005) {
      ru.value += (rowTarget - ru.value) * (1 - Math.exp(-dt * 8))
      if (Math.abs(ru.value - rowTarget) <= 0.005) ru.value = rowTarget
      rowMesh.current.visible = ru.value > 0.01
    }
  })

  return (
    <group>
      <instancedMesh ref={mesh} args={[geometry, material, SEATS.length]} frustumCulled={false} renderOrder={2} />
      <instancedMesh ref={rowMesh} args={[rowGeo, rowMat, ROWS.length * 2]} frustumCulled={false} renderOrder={2} />
    </group>
  )
}
