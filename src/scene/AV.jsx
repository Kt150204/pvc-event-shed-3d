import * as THREE from 'three'
import { useMemo } from 'react'
import { G, M } from '../three/materials'
import { fohGeo, speakerOnStandGeo } from '../three/assets'
import { box, cyl, merge, rbox, xf } from '../three/util'
import { DELAY_STAGE, FOH, LINE_ARRAY, LINE_ARRAYS, SCREENS, SPEAKER, SPEAKERS, STACK, STACKS, TRUSS, delayStageFootprint } from '../config/layout'
import { boxFt } from './Stage'
import { Asset } from './common'

/* ==================================================================
   Audio-visual: two side LED walls beside the stage and two delay screens
   mid-hall, each 8 × 6 ft on its own small 4 ft stage (no truss) and turned
   inward; the PA: flown line arrays on the stage truss, ground stacks at the
   stage front, side-fill and delay speakers on tripods; the front-of-house
   mixing console behind the left delay screen.
================================================================== */

/* Small 4 ft stage for an LED screen (no truss). Local frame: screen faces +Z, origin on the floor.
   Carpeted deck with a velvet skirt and gold trim; the LED cabinet is ground-stacked on a base sill
   and held by a steel rear support frame (two raking braces, a tie bar, deck plates).               */
function delayStageGeo(W, H, B) {
  const f = delayStageFootprint()
  const SH = DELAY_STAGE.height
  const D = f.z1 - f.z0, zc = (f.z0 + f.z1) / 2, PW = f.x1 - f.x0
  const deck = xf(boxFt(PW, SH, D), { p: [0, SH / 2, zc] })
  const trim = merge([
    xf(box(PW + 0.1, 0.12, 0.12), { p: [0, SH - 0.06, f.z1 + 0.06] }),
    ...[-1, 1].map((sx) => xf(box(0.12, 0.12, D), { p: [sx * (PW / 2 + 0.06), SH - 0.06, zc] })),
  ])
  const sz = 0.3 // screen face
  const frame = merge([
    xf(rbox(W + 0.4, H + 0.4, 0.45, 0.06), { p: [0, B + H / 2, sz - 0.25] }),
    xf(box(W + 0.4, B - SH, 1.3), { p: [0, SH + (B - SH) / 2, sz - 0.45] }), // ground-stack base sill
  ])
  const steel = []
  const yTop = B + H * 0.78, zBack = sz - 0.5, zFoot = f.z0 + 0.35
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.6)
    const a = new THREE.Vector3(x, yTop, zBack), b2 = new THREE.Vector3(x, SH + 0.05, zFoot)
    const len = a.distanceTo(b2)
    const g = cyl(0.08, 0.08, len, 8)
    g.translate(0, len / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b2).normalize()))
    g.translate(b2.x, b2.y, b2.z)
    steel.push(g, xf(box(0.7, 0.06, 0.7), { p: [x, SH + 0.03, zFoot] }))
    steel.push(xf(box(0.16, H * 0.8, 0.16), { p: [x, B + H * 0.42, zBack + 0.05] })) // back upright on the cabinet
  }
  const tie = cyl(0.06, 0.06, W - 1.2, 8)
  tie.rotateZ(Math.PI / 2)
  steel.push(xf(tie, { p: [0, SH + 1.2, (zBack + zFoot) / 2 + 0.6] }))
  return { deck, trim, ledFrame: frame, steel: merge(steel), screenZ: sz }
}

function DelayStage({ s }) {
  const g = useMemo(() => delayStageGeo(s.width, s.height, s.bottom), [s])
  return (
    <group name={s.id} position={[s.x, 0, s.z]} rotation-y={s.rotY}>
      <mesh name={`${s.id}-stage-deck`} geometry={g.deck} material={[M.velvet, M.velvet, M.stageCarpet, M.velvet, M.velvet, M.velvet]} castShadow receiveShadow />
      <mesh geometry={g.trim} material={M.gold} castShadow />
      <mesh geometry={g.ledFrame} material={M.ledFrame} castShadow receiveShadow />
      <mesh geometry={g.steel} material={M.steel} castShadow />
      <mesh name={`${s.id}-screen`} position={[0, s.bottom + s.height / 2, g.screenZ + 0.01]} material={G.ledFeed}>
        <planeGeometry args={[s.width, s.height]} />
      </mesh>
    </group>
  )
}

const SIDE = SCREENS.filter((s) => s.kind === 'side')
const DELAY = SCREENS.filter((s) => s.kind === 'delay')
/** Side LED walls (beside the stage) and delay screens (mid-hall), each on its own 4 ft stage, turned inward. */
export function LedScreens() {
  return (
    <>
      <group name="side-led-walls">
        {SIDE.map((s) => <DelayStage key={s.id} s={s} />)}
      </group>
      <group name="delay-screens">
        {DELAY.map((s) => <DelayStage key={s.id} s={s} />)}
      </group>
    </>
  )
}

/* Flown line array. Local frame: origin at the hang point (bottom chord of the truss), cabinets below,
   facing +Z. Two chain hoists → rigging bumper → J-curved column of cabinets (each tilted down a little more). */
export function lineArrayGeo() {
  const { boxes, w, h, d, splay } = LINE_ARRAY
  const black = [], grille = [], cone = [], steel = []
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.3)
    black.push(xf(rbox(0.45, 0.7, 0.45, 0.06), { p: [x, -0.4, 0] })) // chain hoist motor
    steel.push(xf(cyl(0.04, 0.04, 0.7, 6), { p: [x, -1.1, 0] })) // chain
  }
  steel.push(xf(box(w + 0.2, 0.16, d + 0.3), { p: [0, -1.53, 0] })) // rigging bumper
  const place = (g, off, th, c) => {
    g.translate(...off)
    g.rotateX(th)
    g.translate(c.x, c.y, c.z)
    return g
  }
  let top = new THREE.Vector3(0, -1.62, d / 2) // front-top corner of the next cabinet
  let th = 0
  const deg = Math.PI / 180
  for (let i = 0; i < boxes; i++) {
    th += splay[i] * deg
    const r = (v) => v.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), th)
    const c = top.clone().sub(r(new THREE.Vector3(0, h / 2, d / 2)))
    black.push(place(rbox(w, h * 0.97, d, 0.05), [0, 0, 0], th, c))
    grille.push(place(new THREE.PlaneGeometry(w - 0.12, h * 0.97 - 0.12), [0, 0, d / 2 + 0.005], th, c))
    cone.push(place(rbox(w * 0.78, 0.1, 0.04, 0.02), [0, 0, d / 2 + 0.02], th, c)) // HF waveguide slot
    for (const sx of [-1, 1]) steel.push(place(box(0.05, h * 0.9, 0.35), [sx * (w / 2 + 0.03), 0, -d / 2 + 0.25], th, c)) // rigging links
    top = c.clone().add(r(new THREE.Vector3(0, -h / 2, d / 2)))
  }
  return { black: merge(black), grille: merge(grille), speakerCone: merge(cone), steel: merge(steel) }
}

/* Ground stack: subwoofers on the floor with a two-way top cabinet on them. Origin on the floor, facing +Z. */
export function groundStackGeo() {
  const { sub, top, subs } = STACK
  const black = [], grille = [], cone = []
  for (let k = 0; k < subs; k++) {
    const y = sub.h / 2 + k * sub.h
    black.push(xf(rbox(sub.w, sub.h - 0.02, sub.d, 0.06), { p: [0, y, 0] }))
    grille.push(xf(new THREE.PlaneGeometry(sub.w - 0.18, sub.h - 0.2), { p: [0, y, sub.d / 2 + 0.005] }))
    for (const sx of [-1, 1]) cone.push(xf(new THREE.TorusGeometry(0.42, 0.04, 6, 28), { p: [sx * sub.w * 0.24, y, sub.d / 2 + 0.02] }))
  }
  const ty = subs * sub.h + top.h / 2, tz = sub.d / 2 - top.d / 2 - 0.05
  black.push(xf(rbox(top.w, top.h, top.d, 0.08), { p: [0, ty, tz] }))
  grille.push(xf(new THREE.PlaneGeometry(top.w - 0.16, top.h - 0.16), { p: [0, ty, tz + top.d / 2 + 0.005] }))
  cone.push(xf(new THREE.TorusGeometry(top.w * 0.33, 0.035, 6, 28), { p: [0, ty - top.h * 0.15, tz + top.d / 2 + 0.02] }))
  cone.push(xf(rbox(top.w * 0.55, 0.35, 0.05, 0.03), { p: [0, ty + top.h * 0.32, tz + top.d / 2 + 0.02] }))
  return { black: merge(black), grille: merge(grille), speakerCone: merge(cone) }
}

export function Speakers() {
  const geo = useMemo(() => speakerOnStandGeo(SPEAKER.w, SPEAKER.h, SPEAKER.d, SPEAKER.top), [])
  const items = useMemo(() => SPEAKERS.map((s) => ({ p: [s.x, 0, s.z], ry: s.rotY })), [])
  const arr = useMemo(lineArrayGeo, [])
  const stack = useMemo(groundStackGeo, [])
  return (
    <group name="audio-speakers">
      <Asset geo={geo} items={items} />
      <group name="line-arrays">
        {LINE_ARRAYS.map((a) => (
          <group key={a.id} name={a.id} position={[a.x, TRUSS.height - TRUSS.size, a.z]} rotation-y={a.rotY}>
            <Asset geo={arr} items={[{ p: [0, 0, 0] }]} />
          </group>
        ))}
      </group>
      <group name="ground-stacks">
        {STACKS.map((a) => (
          <group key={a.id} name={a.id} position={[a.x, 0, a.z]} rotation-y={a.rotY}>
            <Asset geo={stack} items={[{ p: [0, 0, 0] }]} />
          </group>
        ))}
      </group>
    </group>
  )
}

export function FrontOfHouse() {
  const geo = useMemo(() => fohGeo(FOH.width, FOH.depth), [])
  // console toward the stage (-Z), engineer's stools on the +Z side (back to the left delay stage)
  return (
    <group name="foh-mixing-desk">
      <Asset geo={geo} items={[{ p: [FOH.x, 0, FOH.z], ry: FOH.rotY }]} />
    </group>
  )
}
