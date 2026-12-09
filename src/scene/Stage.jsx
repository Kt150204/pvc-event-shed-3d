import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { G, M, glow, registerGlow } from '../three/materials'
import { drapeGeo, trussGeo, urnGeo, washGeo } from '../three/assets'
import { box, merge, rbox, xf } from '../three/util'
import { LED_MAIN, LINE_ARRAY, STAGE, TRUSS } from '../config/layout'
import { Asset, Inst, WarmLight } from './common'

/* ==================================================================
   Main stage (40 ft wide, centred on the walkway), central LED screen,
   masking, side drapes, 4-tower ground-support truss (towers on the floor
   beside the stage) with moving heads and LED washes. The flown line arrays
   hang from the front truss beam (see AV.jsx).
   World frame (stage sits at the -Z end of the shed).
================================================================== */
const W = STAGE.width
const H = STAGE.height
const ZB = STAGE.zBack
const ZF = STAGE.zFront
const D = STAGE.depth
const RISE = H / STAGE.risers
const SW = STAGE.stepsWidth
/** Corner urns stand on the deck, 1.6 ft in from the front corners. */
const URN_X = W / 2 - 1.6
const URN_Z = ZF - 1.6

/** Box with UVs in feet on every face (carpet / velvet tile correctly). */
export function boxFt(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k
    uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1])
  }
  return g
}

function buildStage() {
  // deck: carpet on top, velvet skirt on the sides (BoxGeometry groups: +x −x +y −y +z −z)
  const deck = xf(boxFt(W, H, D), { p: [0, H / 2, (ZB + ZF) / 2] })
  const steps = []
  const nosing = []
  for (let k = 1; k < STAGE.risers; k++) {
    const h = H - k * RISE
    const z0 = ZF + (k - 1) * STAGE.tread
    steps.push(xf(boxFt(SW, h, STAGE.tread + 0.02), { p: [0, h / 2, z0 + STAGE.tread / 2] }))
    nosing.push(xf(box(SW, 0.05, 0.08), { p: [0, h - 0.02, z0 + STAGE.tread] }))
  }
  // gold edge trim along the deck front + LED strip under it
  const trim = [xf(box(W + 0.1, 0.12, 0.12), { p: [0, H - 0.06, ZF + 0.06] }), ...nosing]
  for (const sx of [-1, 1]) trim.push(xf(box(0.12, 0.12, D), { p: [sx * (W / 2 + 0.06), H - 0.06, (ZB + ZF) / 2] }))
  const led = [xf(box(W, 0.05, 0.05), { p: [0, H - 0.2, ZF + 0.1] })]
  return { deck, steps: merge(steps), trim: merge(trim), led: merge(led) }
}

/* LED screen: frame + rear structure (the lit face is a separate plane). */
const LZ = ZB + LED_MAIN.setback
const LY0 = H + LED_MAIN.lift
const LY = LY0 + LED_MAIN.height / 2
function buildLed() {
  const frame = merge([
    xf(rbox(LED_MAIN.width + 0.7, LED_MAIN.height + 0.7, 0.55, 0.08), { p: [0, LY, LZ - 0.3] }),
    // ground-stack legs from the deck
    ...[-1, 1].flatMap((sx) => [xf(box(0.5, LED_MAIN.lift, 0.5), { p: [sx * LED_MAIN.width * 0.36, H + LED_MAIN.lift / 2, LZ - 0.4] }), xf(box(0.6, 0.1, 2.5), { p: [sx * LED_MAIN.width * 0.36, H + 0.05, LZ - 0.4] })]),
  ])
  return { frame }
}

/* ---------------- Truss rig ---------------- */
const TS = TRUSS.size
const TH = TRUSS.height
function buildTruss() {
  const parts = []
  const towers = [[-TRUSS.x, TRUSS.zBack], [TRUSS.x, TRUSS.zBack], [-TRUSS.x, TRUSS.zFront], [TRUSS.x, TRUSS.zFront]]
  const tower = trussGeo(TH - TS, TS, 0.07)
  for (const [x, z] of towers) {
    parts.push(xf(tower.clone(), { p: [x, 0, z] }))
  }
  const spanX = TRUSS.x * 2 + TS
  const spanZ = TRUSS.zFront - TRUSS.zBack + TS
  const zMid = (TRUSS.zBack + TRUSS.zFront) / 2
  // spans along X: back, middle, front
  for (const z of [TRUSS.zBack, zMid, TRUSS.zFront]) {
    const g = trussGeo(spanX, TS, 0.07)
    g.rotateZ(Math.PI / 2)
    parts.push(xf(g, { p: [spanX / 2, TH - TS / 2, z] }))
  }
  // side spans along Z
  for (const x of [-TRUSS.x, TRUSS.x]) {
    const g = trussGeo(spanZ, TS, 0.07)
    g.rotateX(Math.PI / 2)
    parts.push(xf(g, { p: [x, TH - TS / 2, TRUSS.zBack - TS / 2] }))
  }
  const steel = []
  for (const [x, z] of towers) {
    steel.push(xf(box(3.2, 0.12, 3.2), { p: [x, 0.06, z] })) // base plate
    steel.push(xf(box(TS + 0.4, 0.6, TS + 0.4), { p: [x, TH - TS / 2, z] })) // corner block
  }
  return { truss: merge(parts), steel: merge(steel), zMid }
}

/* ---------------- Moving heads (animated, beams not exported) ---------------- */
const BEAM_COLORS = ['#ffd27a', '#7a8cff', '#ff6ad5', '#ffffff', '#b46cff', '#6fe0ff']
function MovingHeads({ spots }) {
  const heads = useRef([])
  const beamMats = useMemo(
    () =>
      BEAM_COLORS.map((c) =>
        registerGlow(
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            uniforms: { uColor: { value: new THREE.Color(c) }, uGlow: { value: 1 } },
            vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'uniform vec3 uColor; uniform float uGlow; varying vec2 vUv; void main(){ float a = pow(vUv.y, 1.8) * 0.26 * uGlow; gl_FragColor = vec4(uColor * a, a); }',
          }),
          [1, 1, 1],
          0.12,
        ),
      ),
    [],
  )
  const lensMats = useMemo(() => BEAM_COLORS.map((c) => { const k = new THREE.Color(c); return glow(k.r * 4, k.g * 4, k.b * 4, { day: 0.7 }) }), [])
  const beamGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.2, 3.2, 22, 20, 1, true)
    g.translate(0, -11, 0)
    return g
  }, [])
  const yoke = useMemo(() => merge([xf(box(1.3, 0.35, 0.9), { p: [0, -0.2, 0] }), xf(box(0.12, 0.9, 0.5), { p: [0.6, -0.75, 0] }), xf(box(0.12, 0.9, 0.5), { p: [-0.6, -0.75, 0] })]), [])
  const head = useMemo(() => merge([xf(rbox(0.95, 1.2, 0.95, 0.25), { p: [0, -0.45, 0] })]), [])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    heads.current.forEach((h, i) => {
      if (!h) return
      h.rotation.z = Math.sin(t * 0.55 + i * 1.1) * 0.38
      h.rotation.x = 0.55 + Math.sin(t * 0.42 + i * 0.7) * 0.3 // tilted toward the audience
    })
  })
  return spots.map((p, i) => (
    <group key={i} position={p}>
      <mesh geometry={yoke} material={M.black} />
      <group position={[0, -0.85, 0]} ref={(el) => (heads.current[i] = el)}>
        <mesh geometry={head} material={M.blackGloss} />
        <mesh position={[0, -1.06, 0]} rotation-x={Math.PI / 2} material={lensMats[i % lensMats.length]}>
          <circleGeometry args={[0.34, 16]} />
        </mesh>
        <mesh geometry={beamGeo} material={beamMats[i % beamMats.length]} position={[0, -1.1, 0]} userData={{ noExport: true }} name="beam" />
      </group>
    </group>
  ))
}

/** Stage flowers (reference: banks of red, yellow and white blooms along the stage front). */
export function stageFlora(F) {
  const zf = ZF + 1.1
  for (const sx of [-1, 1]) {
    const x0 = sx * (SW / 2 + 1.2), x1 = sx * (W / 2 - 0.6)
    const n = Math.round(Math.abs(x1 - x0) / 2.3)
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n
      F.dome([x, 0, zf], [1.4, H * 0.8 + (i % 2) * 0.45, 1.1], 150, { pal: 'stage', size: [0.42, 0.62], leaves: 0.35 })
    }
    F.band([x0, H * 0.62, zf - 0.35], [x1, H * 0.62, zf - 0.35], 12, 1.0, { pal: 'stage', size: [0.4, 0.56], leaves: 0.25, height: 0.7 })
    // urns on the front corners of the deck (clear of the main speakers and the side aisles)
    F.dome([sx * URN_X, H + 3.55, URN_Z], [1.6, 1.4, 1.6], 140, { pal: 'stage', size: [0.36, 0.52], leaves: 0.5 })
    // flower stands either side of the LED on the deck
    F.dome([sx * (LED_MAIN.width / 2 + 1.4), H + 3.55 * 0.8, ZB + 5.2], [1.3, 1.2, 1.3], 100, { pal: 'whiteRed', size: [0.34, 0.48], leaves: 0.5 })
  }
}

export function Stage() {
  const s = useMemo(buildStage, [])
  const l = useMemo(buildLed, [])
  const t = useMemo(buildTruss, [])
  const drape = useMemo(() => drapeGeo((W - LED_MAIN.width) / 2 - 0.3, TH - H - 1.2, { folds: 5, depth: 0.22 }), [])
  const masking = useMemo(() => new THREE.PlaneGeometry(W + 4, TH - 0.6), [])
  const urns = useMemo(() => [-1, 1].map((sx) => ({ p: [sx * URN_X, H, URN_Z] })), [])
  const stands = useMemo(() => [-1, 1].map((sx) => ({ p: [sx * (LED_MAIN.width / 2 + 1.4), H, ZB + 5.2], s: 0.8 })), [])
  // fixtures on the truss: 6 moving heads + 5 washes on each of the front and middle spans
  const FX = LINE_ARRAY.x - LINE_ARRAY.w / 2 - 1.6 // fixtures stay clear of the line-array hang points
  const { heads, washes } = useMemo(() => {
    const heads = [], washes = []
    const y = TH - TS
    for (const z of [TRUSS.zFront, t.zMid]) {
      for (let i = 0; i < 11; i++) {
        const x = -FX + (i * FX * 2) / 10 // inboard of the flown line arrays
        if (i % 2 === 0) heads.push([x, y, z])
        else washes.push({ p: [x, y, z + (z === TRUSS.zFront ? 0 : 0)], ry: z === TRUSS.zFront ? 0 : Math.PI })
      }
    }
    return { heads, washes }
  }, [t.zMid])

  return (
    <group name="main-stage">
      <mesh name="stage-deck" geometry={s.deck} material={[M.velvet, M.velvet, M.stageCarpet, M.velvet, M.velvet, M.velvet]} castShadow receiveShadow />
      <mesh name="stage-steps" geometry={s.steps} material={M.stageCarpet} castShadow receiveShadow />
      <mesh name="stage-trim" geometry={s.trim} material={M.gold} castShadow />
      <mesh name="stage-led-strip" geometry={s.led} material={G.warm} />
      <Asset geo={urnGeo(3.6)} items={urns} />
      <Asset geo={urnGeo(3.6)} items={stands} />

      {/* black masking behind the screen, pleated white drapes either side */}
      <mesh name="stage-masking" geometry={masking} material={M.masking} position={[0, (TH - 0.6) / 2, ZB - 1.6]} receiveShadow />
      {[-1, 1].map((sx) => (
        <mesh key={sx} name="stage-drape" geometry={drape} material={M.drape} position={[sx * (LED_MAIN.width / 2 + (W - LED_MAIN.width) / 4 + 0.15), H, ZB + 0.8]} receiveShadow castShadow />
      ))}

      {/* central LED screen */}
      <group name="led-main">
        <mesh geometry={l.frame} material={M.ledFrame} castShadow receiveShadow />
        <mesh name="led-main-screen" position={[0, LY, LZ + 0.005]} material={G.ledMain}>
          <planeGeometry args={[LED_MAIN.width, LED_MAIN.height]} />
        </mesh>
      </group>

      {/* ground-support truss with moving heads and LED washes */}
      <group name="stage-truss">
        <mesh geometry={t.truss} material={M.truss} castShadow />
        <mesh geometry={t.steel} material={M.steel} castShadow receiveShadow />
        <MovingHeads spots={heads} />
        <Asset geo={washGeo()} items={washes} castShadow={false} />
      </group>

      <WarmLight position={[0, TH - 2, ZF + 10]} intensity={420} distance={70} color="#ffe2c0" always />
      <WarmLight position={[-20, TH - 2, ZF - 4]} intensity={180} distance={44} color="#b28cff" always />
      <WarmLight position={[20, TH - 2, ZF - 4]} intensity={180} distance={44} color="#ff9ad0" always />
    </group>
  )
}
