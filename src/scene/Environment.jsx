import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Environment, Lightformer, Stars } from '@react-three/drei'
import { useStore } from '../store'
import { M, setEmissiveLevel, setGlowLevel } from '../three/materials'
import { grassTexture } from '../three/textures'
import { treeGeo } from '../three/assets'
import { rng } from '../three/util'
import { ENTRANCE, SHED, SHED_HALF_L, SHED_HALF_W } from '../config/layout'
import { Asset } from './common'

/* ================= Sky, sun, fog, reflections ================= */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    uTop: { value: new THREE.Color('#5d93cf') },
    uHorizon: { value: new THREE.Color('#dfe9ee') },
    uGlow: { value: new THREE.Color('#ffe2b0') },
    uSun: { value: new THREE.Vector3(0.6, 0.42, 0.62).normalize() },
    uSunAmt: { value: 1 },
  },
  vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uSun; uniform float uSunAmt; varying vec3 vP;
    void main(){
      vec3 d = normalize(vP + vec3(0.0, 1e-3, 0.0));
      float h = clamp(d.y, 0.0, 1.0);
      vec3 c = mix(uHorizon, uTop, pow(h + 1e-4, 0.55));
      float s = clamp(dot(d, uSun), 0.0, 1.0);
      c += uGlow * (pow(s, 8.0) * 0.35 + pow(s, 200.0) * 1.2) * uSunAmt;
      c = mix(c, uHorizon * 0.92, clamp(-d.y * 4.0, 0.0, 1.0));
      gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
    }`,
})

/* Reflection environment dome: bright sky above, warm horizon, lawn-green below. */
const envDomeMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP); float y = d.y;
    vec3 top = vec3(0.92,0.95,1.0); vec3 hor = vec3(0.95,0.86,0.70); vec3 gnd = vec3(0.22,0.30,0.14);
    vec3 c = y > 0.0 ? mix(hor, top, pow(clamp(y,0.0,1.0),0.6)) : mix(hor*0.8, gnd, clamp(-y*3.0,0.0,1.0));
    gl_FragColor = vec4(c, 1.0); }`,
})

/* late-afternoon sun from the entrance side, raking across the open sides */
const SUN_TARGET = new THREE.Object3D()
SUN_TARGET.position.set(0, 0, 0)
SUN_TARGET.updateMatrixWorld()
const SUN_DAY = new THREE.Vector3(0.62, 0.6, 0.5).normalize()
const SUN_NIGHT = new THREE.Vector3(0.3, 0.85, -0.42).normalize()
const SHADOW_HALF = 125 // covers the 80 × 160 shed and its surroundings

export function Atmosphere({ shadowSize = 2048 }) {
  const night = useStore((s) => s.night)
  const { scene, gl } = useThree()
  useEffect(() => {
    setGlowLevel(night)
    setEmissiveLevel(night)
    scene.fog = new THREE.Fog(night ? '#0b111b' : '#c6d4de', night ? 520 : 700, night ? 1300 : 2100)
    scene.background = new THREE.Color(night ? '#05080f' : '#a9c3d8')
    const u = skyMat.uniforms
    u.uTop.value.set(night ? '#03060d' : '#4f86c4')
    u.uHorizon.value.set(night ? '#1a2130' : '#cddbe5')
    u.uGlow.value.set(night ? '#5a3a20' : '#ffe2b0')
    u.uSunAmt.value = night ? 0.25 : 1
    // daylight is graded down so the white PVC and chair covers don't glare on phone screens
    gl.toneMappingExposure = night ? 1 : 0.82
    gl.shadowMap.needsUpdate = true
  }, [night, scene, gl])

  const sun = SUN_TARGET.position.clone().addScaledVector(night ? SUN_NIGHT : SUN_DAY, 300).toArray()
  return (
    <>
      <mesh material={skyMat} userData={{ noExport: true }} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1700, 32, 16]} />
      </mesh>
      {night && <Stars radius={1000} depth={200} count={2500} factor={18} saturation={0} fade speed={0.4} />}
      <hemisphereLight args={[night ? '#40507e' : '#dce8f7', night ? '#0e2214' : '#4d5a3a', night ? 0.45 : 0.7]} />
      <directionalLight
        position={sun}
        target={SUN_TARGET}
        intensity={night ? 0.35 : 2.4}
        color={night ? '#a9bcff' : '#fff0d6'}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-SHADOW_HALF}
        shadow-camera-right={SHADOW_HALF}
        shadow-camera-top={SHADOW_HALF}
        shadow-camera-bottom={-SHADOW_HALF}
        shadow-camera-near={60}
        shadow-camera-far={600}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
      />
      <Environment resolution={128} frames={1} environmentIntensity={night ? 0.3 : 0.7}>
        <mesh material={envDomeMat} scale={50}>
          <sphereGeometry args={[1, 32, 16]} />
        </mesh>
        <Lightformer form="rect" intensity={2.2} color="#fff4e0" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffd9a0" position={[-6, 1, -3]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={1.0} color="#ffe6c0" position={[6, 1, 3]} rotation-y={-Math.PI / 2} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={0.6} color="#a8c8ff" position={[0, 1, 7]} rotation-y={Math.PI} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#3d6b2a" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
      </Environment>
    </>
  )
}

/* ================= Ground, approach, trees, compound wall ================= */
/** Event ground (compound) around the shed: plain context, not part of the confirmed design. */
export const SITE = { x0: -130, x1: 130, z0: -150, z1: 190, wallH: 6 }

export function Ground() {
  const labels = useStore((s) => s.labels)
  const lawn = useMemo(() => {
    const t = grassTexture(true).clone()
    t.repeat.set(1 / 16, 1 / 16)
    t.needsUpdate = true
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, color: '#aebc9c', envMapIntensity: 0.4 })
  }, [])
  const lawnGeo = useMemo(() => {
    const w = SITE.x1 - SITE.x0, d = SITE.z1 - SITE.z0
    const g = new THREE.PlaneGeometry(w, d)
    g.rotateX(-Math.PI / 2)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d)
    return g
  }, [])
  const outer = useMemo(() => {
    const t = grassTexture(false).clone()
    t.repeat.set(160, 160)
    t.needsUpdate = true
    return new THREE.MeshStandardMaterial({ map: t, roughness: 1, color: '#97a589', envMapIntensity: 0.3, depthWrite: false })
  }, [])
  const trees = useMemo(() => {
    const r = rng(23)
    const items = []
    // tree line just outside the compound wall
    for (let z = SITE.z0 + 10; z < SITE.z1; z += 24) for (const x of [SITE.x0 - 16, SITE.x1 + 16]) items.push({ p: [x + (r() - 0.5) * 6, 0, z + r() * 8], ry: r() * 6.28, s: 0.85 + r() * 0.35 })
    for (let x = SITE.x0; x < SITE.x1; x += 26) items.push({ p: [x + r() * 8, 0, SITE.z0 - 16 + r() * 5], ry: r() * 6.28, s: 0.85 + r() * 0.35 })
    // loose woodland beyond
    let tries = 0
    while (items.length < 110 && tries++ < 4000) {
      const x = -520 + r() * 1040, z = -520 + r() * 1100
      if (x > SITE.x0 - 40 && x < SITE.x1 + 40 && z > SITE.z0 - 40 && z < SITE.z1 + 80) continue
      if (items.some((t) => Math.hypot(t.p[0] - x, t.p[2] - z) < 26)) continue
      items.push({ p: [x, 0, z], ry: r() * 6.28, s: 0.8 + r() * 0.6 })
    }
    return items
  }, [])
  const wall = useMemo(() => {
    const { x0, x1, z0, z1, wallH } = SITE
    const gate = 30 // gate in the wall in front of the entrance
    const segs = [
      [x0, z0, x1, z0], [x1, z0, x1, z1], [x0, z1, x0, z0],
      [x0, z1, -gate / 2, z1], [gate / 2, z1, x1, z1],
    ]
    return segs.map(([ax, az, bx, bz]) => {
      const len = Math.hypot(bx - ax, bz - az)
      return { p: [(ax + bx) / 2, wallH / 2, (az + bz) / 2], ry: Math.atan2(-(bz - az), bx - ax), len }
    })
  }, [])
  const grid = useMemo(() => {
    // 10-ft grid over the shed footprint (labels mode)
    const pts = []
    for (let x = -SHED_HALF_W; x <= SHED_HALF_W; x += 10) pts.push(x, 0, -SHED_HALF_L, x, 0, SHED_HALF_L)
    for (let z = -SHED_HALF_L; z <= SHED_HALF_L; z += 10) pts.push(-SHED_HALF_W, 0, z, SHED_HALF_W, 0, z)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [])
  return (
    <group name="ground">
      <mesh name="outer-ground" material={outer} rotation-x={-Math.PI / 2} position={[0, -0.06, 0]} renderOrder={-5} receiveShadow userData={{ noExport: true }}>
        <planeGeometry args={[3200, 3200]} />
      </mesh>
      <mesh
        name="lawn"
        geometry={lawnGeo}
        material={lawn}
        position={[(SITE.x0 + SITE.x1) / 2, 0, (SITE.z0 + SITE.z1) / 2]}
        receiveShadow
        onClick={(e) => {
          if (useStore.getState().mode !== 'walk' || e.delta > 8) return
          useStore.setState({ cmd: { type: 'walkTo', p: e.point.toArray(), t: Date.now() } })
        }}
      />
      {/* paved approach from the gate to the entrance */}
      <mesh name="approach" material={M.paving} rotation-x={-Math.PI / 2} position={[0, 0.02, (SHED_HALF_L + SITE.z1) / 2 + 1]} receiveShadow>
        <planeGeometry args={[ENTRANCE.opening, SITE.z1 - SHED_HALF_L - 2]} />
      </mesh>
      <group name="compound-wall" userData={{ noExport: true }}>
        {wall.map((w, i) => (
          <group key={i} position={w.p} rotation-y={w.ry}>
            <mesh material={M.wall} castShadow receiveShadow>
              <boxGeometry args={[w.len, SITE.wallH, 0.75]} />
            </mesh>
            <mesh material={M.wallCap} position={[0, SITE.wallH / 2 + 0.1, 0]}>
              <boxGeometry args={[w.len + 0.4, 0.2, 1.1]} />
            </mesh>
          </group>
        ))}
      </group>
      <Asset geo={treeGeo()} items={trees} receiveShadow={false} castShadow={false} noExport />
      {labels && (
        <lineSegments geometry={grid} position={[0, 0.1, 0]} userData={{ noExport: true }}>
          <lineBasicMaterial color="#fff6d8" transparent opacity={0.35} depthWrite={false} />
        </lineSegments>
      )}
    </group>
  )
}
export const SHED_HEIGHT = SHED.eaveHeight
