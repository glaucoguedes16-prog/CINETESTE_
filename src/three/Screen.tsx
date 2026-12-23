import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { SCREEN } from './layout'
import { sceneLevel, useScene } from './sceneStore'
import { radialTexture, screenTitleTexture } from './textures'
import type { GraphicsProfile } from './graphicsProfile'
import { tmdbImageUrl } from '../data/tmdb'

const vertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

function buildFragmentShader(octaves: number) {
  return `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  varying vec2 vUv;
  uniform float uTime;
  uniform float uPlay;
  uniform sampler2D uTitle;
  uniform sampler2D uImage;
  uniform float uHasImage;
  uniform float uWaiting;
  uniform float uImageAspect;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < ${octaves}; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    vec2 c = (uv - 0.5) * vec2(2.39, 1.0);

    vec3 idle = vec3(0.84, 0.90, 0.97) * (0.58 + 0.42 * smoothstep(1.5, 0.1, length(c * vec2(0.55, 1.0))));
    float title = texture2D(uTitle, uv).a;
    idle = mix(idle, vec3(0.03, 0.09, 0.22), title * 0.94);

    vec3 col = idle;
    float playMask = uPlay * (1.0 - uWaiting);

    if (playMask > 0.005) {
      float t = uTime;
      vec3 film;
      float flicker = 1.0;

      if (uHasImage > 0.5) {
        vec2 iuv = uv - 0.5;
        iuv.y *= uImageAspect / 2.39;
        iuv *= 0.94 - 0.03 * sin(t * 0.06);
        vec3 img = texture2D(uImage, iuv + 0.5).rgb;
        film = img * (1.0 - 0.08 * length(c * vec2(0.35, 0.8)));
      } else {
        vec2 q = vec2(fbm(uv * 2.2 + vec2(t * 0.03, 0.0)), fbm(uv * 2.2 + vec2(5.2, t * 0.025)));
        float n = fbm(uv * vec2(3.2, 1.8) + q * 1.6 + vec2(t * 0.02, -t * 0.015));
        film = mix(uC1, uC2, smoothstep(0.25, 0.75, n));
        film = mix(film, uC3, smoothstep(0.55, 0.9, n + q.x * 0.25) * 0.85);
        float horizon = smoothstep(0.02, 0.0, abs(uv.y - 0.42 - 0.03 * sin(uv.x * 6.0 + t * 0.2)));
        film += uC3 * horizon * 0.35;
        film *= 0.55 + 0.7 * smoothstep(0.1, 0.85, q.y);
        film *= 1.0 - 0.35 * length(c * vec2(0.4, 0.9));
        film += (hash(uv * vec2(1931.0, 811.0) + fract(t * 7.0)) - 0.5) * 0.06;
        flicker = 0.97 + 0.03 * sin(t * 37.0);
      }
      col = mix(idle, film * flicker, playMask);
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
}

interface Props {
  palette: [string, string, string]
  caption: string
  image?: string
  profile: GraphicsProfile
}

export function Screen({ palette, caption, image, profile }: Props) {
  const gl = useThree((s) => s.gl)
  const title = useMemo(
    () => screenTitleTexture('CineTeste', caption, profile.screenTitleScale, profile.labelAnisotropy),
    [caption, profile.screenTitleScale, profile.labelAnisotropy],
  )
  const halo = useMemo(() => radialTexture('rgba(147,197,253,1)', profile.tier === 'low' ? 128 : 256), [profile.tier])
  const fragmentShader = useMemo(() => buildFragmentShader(profile.shaderOctaves), [profile.shaderOctaves])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uPlay: { value: 0 },
          uTitle: { value: title },
          uImage: { value: null as THREE.Texture | null },
          uHasImage: { value: 0 },
          uWaiting: { value: 0 },
          uImageAspect: { value: 16 / 9 },
          uC1: { value: new THREE.Color(palette[0]) },
          uC2: { value: new THREE.Color(palette[1]) },
          uC3: { value: new THREE.Color(palette[2]) },
        },
      }),
    [title, palette, fragmentShader],
  )
  const uniforms = material.uniforms

  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => title.dispose(), [title])
  useEffect(() => () => halo.dispose(), [halo])

  useEffect(() => {
    uniforms.uHasImage.value = 0
    uniforms.uWaiting.value = image ? 1 : 0
    if (!image) {
      uniforms.uImage.value = null
      return
    }
    let tex: THREE.Texture | undefined
    let alive = true
    const sizedImage = tmdbImageUrl(image, profile.screenImageSize) ?? image
    const useLocalProxy =
      typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
    const imageUrl = useLocalProxy ? sizedImage.replace('https://image.tmdb.org', '/tmdb-img') : sizedImage
    const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), profile.screenMaxAnisotropy)

    new THREE.TextureLoader().setCrossOrigin('anonymous').load(
      imageUrl,
      (t) => {
        if (!alive) {
          t.dispose()
          return
        }
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = maxAniso
        t.generateMipmaps = true
        t.minFilter = THREE.LinearMipmapLinearFilter
        tex = t
        uniforms.uImage.value = t
        uniforms.uImageAspect.value = t.image.width / t.image.height
        uniforms.uHasImage.value = 1
        uniforms.uWaiting.value = 0
      },
      undefined,
      () => {
        if (alive) uniforms.uWaiting.value = 0
      },
    )
    return () => {
      alive = false
      uniforms.uImage.value = null
      tex?.dispose()
    }
  }, [image, uniforms, gl, profile.screenImageSize, profile.screenMaxAnisotropy])

  const haloMat = useRef<THREE.MeshBasicMaterial>(null)
  const filmTint = useMemo(() => new THREE.Color(palette[1]).lerp(new THREE.Color(palette[2]), 0.4), [palette])
  const idleTint = useMemo(() => new THREE.Color('#93c5fd'), [])
  const lastHaloLights = useRef(-1)
  const lastHaloPlay = useRef(-1)

  useFrame((_, rawDt) => {
    if (document.hidden) return
    const dt = Math.min(rawDt, 0.1)
    const playing = useScene.getState().playing ? 1 : 0
    if (Math.abs(playing - sceneLevel.screen) > 0.001) {
      sceneLevel.screen += (playing - sceneLevel.screen) * (1 - Math.exp(-dt * 1.2))
    } else {
      sceneLevel.screen = playing
    }

    if (sceneLevel.screen > 0.002) {
      uniforms.uTime.value += dt
    }
    if (uniforms.uPlay.value !== sceneLevel.screen) {
      uniforms.uPlay.value = sceneLevel.screen
    }

    if (
      haloMat.current &&
      (Math.abs(sceneLevel.lights - lastHaloLights.current) > 0.002 ||
        Math.abs(sceneLevel.screen - lastHaloPlay.current) > 0.002)
    ) {
      haloMat.current.color.copy(idleTint).lerp(filmTint, sceneLevel.screen)
      haloMat.current.opacity = 0.11 + 0.1 * sceneLevel.lights
      lastHaloLights.current = sceneLevel.lights
      lastHaloPlay.current = sceneLevel.screen
    }
  })

  return (
    <group position={[0, SCREEN.y, SCREEN.z]}>
      <mesh material={material}>
        <planeGeometry args={[SCREEN.width, SCREEN.height]} />
      </mesh>
      <mesh position-z={0.05} scale={[SCREEN.width * 1.7, SCREEN.height * 2.4, 1]}>
        <planeGeometry />
        <meshBasicMaterial
          ref={haloMat}
          map={halo}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
