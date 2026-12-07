import * as THREE from 'three'
import { useMemo } from 'react'
import { G, M } from '../three/materials'
import { fohGeo, speakerOnStandGeo, trussGeo } from '../three/assets'
import { box, cyl, merge, rbox, xf } from '../three/util'
import { FOH, SCREENS, SPEAKER, SPEAKERS, STAND, standFootprint } from '../config/layout'
import { Asset } from './common'

/* ==================================================================
   Audio-visual: two side LED walls (on the stage wings) and two delay
   screens (mid-hall), all 8 × 6 ft on ground-support truss stands and
   turned inward; six speakers on tripods; the front-of-house mixing
   desk in the foyer.
================================================================== */

/* Ground-support LED stand ("goal post"). Local frame: screen faces +Z, centred on x = 0,
   origin at the base level (floor or stage deck). Two 12" box-truss towers on steel base
   plates with ballast, a lower truss beam the LED cabinet sits on, a top tie beam, and two
   rear stabiliser legs per tower with floor pads.                                            */
function standGeo(W, H, B) {
  const f = standFootprint(W)
  const T = STAND.tower
  const zt = -STAND.setback
  const beamLen = 2 * f.tx + T
  const top = B + H + 0.35 + T // top of the towers / tie beam
  const truss = []
  for (const sx of [-1, 1]) truss.push(xf(trussGeo(top, T, 0.05), { p: [sx * f.tx, 0, zt] }))
  for (const y of [B - 0.25 - T / 2, top - T / 2]) {
    const g = trussGeo(beamLen, T, 0.05)
    g.rotateZ(Math.PI / 2)
    truss.push(xf(g, { p: [beamLen / 2, y, zt] }))
  }
  const frame = merge([
    xf(rbox(W + 0.4, H + 0.4, 0.45, 0.06), { p: [0, B + H / 2, -0.25] }),
    ...[-1, 1].map((sx) => xf(box(0.16, 0.5, 0.16), { p: [sx * (W / 4), B + H + 0.35, -0.3] })), // cabinet → top beam hangers
  ])
  const steel = [], ballast = []
  for (const sx of [-1, 1]) {
    const x = sx * f.tx
    steel.push(xf(box(STAND.plate, 0.12, STAND.plate), { p: [x, 0.06, zt] })) // base plate
    ballast.push(xf(box(STAND.plate * 0.62, 0.55, STAND.plate * 0.3), { p: [x, 0.4, zt + STAND.plate * 0.3] })) // ballast weights
    ballast.push(xf(box(STAND.plate * 0.62, 0.55, STAND.plate * 0.3), { p: [x, 0.4, zt - STAND.plate * 0.3] }))
    for (const dx of [-0.35, 0.35]) {
      // rear stabiliser legs: from the tower at ≈ 5 ft down to a floor pad behind the screen
      const a = new THREE.Vector3(x + dx, Math.min(5, B - 1), zt - T / 2)
      const b2 = new THREE.Vector3(x + dx * 1.6, 0.1, zt - STAND.brace)
      const len = a.distanceTo(b2)
      const g = cyl(0.07, 0.07, len, 8)
      g.translate(0, len / 2, 0)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b2).normalize()))
      g.translate(b2.x, b2.y, b2.z)
      steel.push(g)
      steel.push(xf(box(0.5, 0.08, 0.5), { p: [b2.x, 0.04, b2.z - 0.05] }))
    }
  }
  return { truss: merge(truss), ledFrame: frame, steel: merge(steel), black: merge(ballast) }
}

function ScreenGroup({ name, list }) {
  const parts = useMemo(() => list.map((s) => ({ s, g: standGeo(s.width, s.height, s.bottom - s.base) })), [list])
  return (
    <group name={name}>
      {parts.map(({ s, g }) => (
        <group key={s.id} name={s.id} position={[s.x, s.base, s.z]} rotation-y={s.rotY}>
          <mesh geometry={g.truss} material={M.truss} castShadow />
          <mesh geometry={g.ledFrame} material={M.ledFrame} castShadow receiveShadow />
          <mesh geometry={g.steel} material={M.steel} castShadow receiveShadow />
          <mesh geometry={g.black} material={M.black} castShadow receiveShadow />
          <mesh name={`${s.id}-screen`} position={[0, s.bottom - s.base + s.height / 2, 0.01]} material={G.ledFeed}>
            <planeGeometry args={[s.width, s.height]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const SIDE = SCREENS.filter((s) => s.kind === 'side')
const DELAY = SCREENS.filter((s) => s.kind === 'delay')
/** Side LED walls (stage wings) and delay screens (mid-hall), on ground-support stands, turned inward. */
export function LedScreens() {
  return (
    <>
      <ScreenGroup name="side-led-walls" list={SIDE} />
      <ScreenGroup name="delay-screens" list={DELAY} />
    </>
  )
}

export function Speakers() {
  const geo = useMemo(() => speakerOnStandGeo(SPEAKER.w, SPEAKER.h, SPEAKER.d, SPEAKER.top), [])
  const items = useMemo(() => SPEAKERS.map((s) => ({ p: [s.x, 0, s.z], ry: s.rotY })), [])
  return (
    <group name="audio-speakers">
      <Asset geo={geo} items={items} />
    </group>
  )
}

export function FrontOfHouse() {
  const geo = useMemo(() => fohGeo(FOH.width, FOH.depth), [])
  // faces the stage (-Z)
  return (
    <group name="foh-mixing-desk">
      <Asset geo={geo} items={[{ p: [FOH.x, 0, FOH.z], ry: Math.PI }]} />
    </group>
  )
}
