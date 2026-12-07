import * as THREE from 'three'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { G, M, registerGlow } from '../three/materials'
import { useStore } from '../store'

const KEY_MAT = {
  glow: () => G.bulb,
  cone: () => M.speakerCone,
}
export const matFor = (key) => (KEY_MAT[key] ? KEY_MAT[key]() : M[key] || G[key] || M.ivory)

const _o = new THREE.Object3D()
/** One InstancedMesh for a geometry/material over many placements. */
export function Inst({ geometry, material, items, castShadow = true, receiveShadow = true, name, noExport = false }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = ref.current
    items.forEach((it, i) => {
      _o.position.set(...it.p)
      _o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0)
      if (Array.isArray(it.s)) _o.scale.set(...it.s)
      else _o.scale.setScalar(it.s ?? 1)
      _o.updateMatrix()
      m.setMatrixAt(i, _o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [items])
  const glowy = material.isMeshBasicMaterial
  return (
    <instancedMesh
      key={items.length}
      ref={ref}
      name={name}
      args={[geometry, material, items.length]}
      userData={noExport ? { noExport: true } : undefined}
      castShadow={castShadow && !glowy}
      receiveShadow={receiveShadow && !glowy}
    />
  )
}

/** Render every material part of an asset (from three/assets.js) at the given placements. */
export function Asset({ geo, items, mats = {}, castShadow = true, receiveShadow = true, noExport = false }) {
  return Object.entries(geo).map(([k, g]) => (
    <Inst key={k} geometry={g} material={mats[k] || matFor(k)} items={items} castShadow={castShadow} receiveShadow={receiveShadow} noExport={noExport} />
  ))
}

/* ---------------- Twinkling fairy lights (GPU points) ---------------- */
const fairyVert = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uScale;
  uniform float uGlow;
  varying float vTw;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = 0.65 + 0.35 * sin(uTime * (1.2 + fract(aPhase * 7.3) * 2.2) + aPhase * 6.2831);
    vTw = tw;
    gl_PointSize = aSize * uScale * (0.55 + 0.45 * uGlow) * (0.8 + 0.2 * tw) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`
const fairyFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uGlow;
  varying float vTw;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.18, 0.0, d);
    float halo = smoothstep(0.5, 0.0, d) * 0.45;
    float a = (core + halo * uGlow) * (0.45 + 0.55 * vTw);
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor * (core * 1.6 + halo) * (0.6 + 0.9 * uGlow), a);
  }`

export function FairyLights({ positions, size = 0.9, color = [1.0, 0.78, 0.42], name = 'fairy' }) {
  const { size: vp, camera } = useThree()
  const [geo, mat] = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const n = positions.length / 3
    const ph = new Float32Array(n), sz = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      ph[i] = Math.random()
      sz[i] = size * (0.75 + Math.random() * 0.5)
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1))
    g.computeBoundingSphere()
    const m = new THREE.ShaderMaterial({
      vertexShader: fairyVert,
      fragmentShader: fairyFrag,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uGlow: { value: 0.35 }, uColor: { value: new THREE.Color(...color) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    registerGlow(m, [1, 1, 1], 0.3)
    return [g, m]
  }, [positions, size])
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime
    const dpr = state.gl.getPixelRatio()
    mat.uniforms.uScale.value = (vp.height * dpr * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.06
  })
  return <points name={name} geometry={geo} material={mat} userData={{ noExport: true }} frustumCulled={false} />
}

/* ---------------- Section hit-box (tap to inspect) ---------------- */
const noRaycast = () => null
export function HitBox({ section }) {
  const select = useStore((s) => s.select)
  const mode = useStore((s) => s.mode)
  const phase = useStore((s) => s.phase)
  const [cx, cz] = section.center
  const [w, d] = section.size
  const y0 = section.y0 || 0
  const active = phase === 'explore' && mode === 'orbit'
  return (
    <mesh
      position={[cx, y0 + section.height / 2, cz]}
      material={M.hit}
      userData={{ noExport: true }}
      raycast={active ? THREE.Mesh.prototype.raycast : noRaycast}
      onClick={(e) => {
        if (!active || e.delta > 8) return
        e.stopPropagation()
        select(section.id)
      }}
      onPointerOver={(e) => {
        if (!active) return
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <boxGeometry args={[w, section.height, d]} />
    </mesh>
  )
}

/** Point light helper: night only, or always on (`always`, scaled by `day` in daylight) for interior event lighting. */
export function WarmLight({ position, intensity = 30, distance = 40, color = '#ffb866', flicker = 0, always = false, day = 0.75 }) {
  const ref = useRef()
  const night = useStore((s) => s.night)
  // always mounted (avoids shader recompiles when toggling day/night); dark in daylight
  useFrame((s) => {
    if (!ref.current) return
    const t = s.clock.elapsedTime
    const f = flicker ? 1 + flicker * (Math.sin(t * 9.1) * 0.5 + Math.sin(t * 13.7) * 0.5) * 0.12 : 1
    ref.current.intensity = night ? intensity * f : always ? intensity * day * f : 0
  })
  return <pointLight ref={ref} position={position} intensity={0} distance={distance} decay={1.4} color={color} />
}
