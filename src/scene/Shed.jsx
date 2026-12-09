import * as THREE from 'three'
import { useMemo } from 'react'
import { useStore } from '../store'
import { G, M } from '../three/materials'
import { drapeGeo } from '../three/assets'
import { box, cyl, merge, safeNormals, xf } from '../three/util'
import { BAY, BAYS, ENTRANCE, FRAME_Z, PITCH, SHED, SHED_HALF_L, SHED_HALF_W, ridgeHeight } from '../config/layout'
import { Inst } from './common'

/* ==================================================================
   PVC shed: aluminium clear-span portal frames, purlins, bracing,
   white PVC roof fabric, gables, valances, pleated interior lining,
   tied-back drapes and fabric-wrapped columns.
================================================================== */
const HW = SHED_HALF_W
const HL = SHED_HALF_L
const E = SHED.eaveHeight
const T = Math.tan(PITCH)
const CW = SHED.colW
const CT = SHED.colT
const XC = HW - CW / 2 // column centre line
const R = ridgeHeight()
/** Rafter centre-line height (unclamped, so it also runs past the eave for the overhang). */
export const yLine = (x) => E + (HW - Math.abs(x)) * T
const TOP = CW / 2 / Math.cos(PITCH) // rafter half-depth measured vertically
const OVH = 0.45 // roof fabric overhang past the eave
const L = SHED.length
const frac = (z) => {
  const f = (z - FRAME_Z[0]) / BAY
  return f - Math.floor(f)
}
/** Fabric sag between frames (0 at a frame, 1 mid-bay). */
const bayWave = (z) => Math.sin(Math.PI * frac(z))
const LINING_X0 = XC - CW / 2 - 0.15
/** Underside height of the pleated lining at (x, z), ignoring the small pleat ripple (pendants hang from here). */
export function liningY(x, z) {
  const u = 1 - Math.min(Math.abs(x), LINING_X0) / LINING_X0
  const sw = SHED.liningDrop * (0.3 + 0.7 * bayWave(z))
  return yLine(x) - TOP - 0.12 - sw * (0.55 + 0.45 * Math.sin(Math.PI * u))
}

/* ---------------- One portal frame (instanced at every frame line) ---------------- */
function frameGeo() {
  const parts = []
  for (const s of [-1, 1]) {
    // column (deep side in the frame plane)
    parts.push(xf(box(CW, E, CT), { p: [s * XC, E / 2, 0] }))
    // rafter: column head → ridge
    const ax = s * XC, ay = E, bx = 0, by = R
    const len = Math.hypot(bx - ax, by - ay)
    const ang = Math.atan2(by - ay, bx - ax)
    parts.push(xf(box(len + CW * 0.5, CW, CT), { p: [(ax + bx) / 2, (ay + by) / 2, 0], r: [0, 0, ang] }))
    // knee brace (haunch strut) and gusset plates
    const k0 = [s * XC, E - 2.6], k1 = [s * (XC - 2.8), yLine(XC - 2.8)]
    const kl = Math.hypot(k1[0] - k0[0], k1[1] - k0[1])
    parts.push(xf(box(kl, 0.32, CT * 0.8), { p: [(k0[0] + k1[0]) / 2, (k0[1] + k1[1]) / 2, 0], r: [0, 0, Math.atan2(k1[1] - k0[1], k1[0] - k0[0])] }))
    parts.push(xf(box(1.5, 1.5, CT), { p: [s * (XC - 0.75), E - 0.25, 0], r: [0, 0, s * 0.3] }))
    // foot (kept inside the column line, so the frame's outer face is the footprint line)
    parts.push(xf(box(CW, 0.6, CT), { p: [s * XC, 0.35, 0] }))
  }
  // ridge connector
  parts.push(xf(box(1.8, 1.3, CT), { p: [0, R - 0.1, 0] }))
  return merge(parts)
}

/* ---------------- Longitudinal members: eave beams, purlins, ridge, bracing ---------------- */
function longitudinalGeo() {
  const parts = []
  const len = L
  for (const s of [-1, 1]) {
    parts.push(xf(box(CT, 0.62, len), { p: [s * XC, E - 0.31, 0] })) // eave beam
    for (let k = 1; k <= SHED.purlinsPerSlope; k++) {
      const x = s * XC * (1 - k / (SHED.purlinsPerSlope + 1))
      parts.push(xf(box(0.34, 0.34, len), { p: [x, yLine(x), 0] }))
    }
  }
  parts.push(xf(box(0.45, 0.45, len), { p: [0, R - 0.1, 0] })) // ridge purlin
  return merge(parts)
}
function bracingGeo() {
  const parts = []
  const rod = (a, b) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
    const g = cyl(0.045, 0.045, A.distanceTo(B), 5)
    g.translate(0, A.distanceTo(B) / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()))
    g.translate(A.x, A.y, A.z)
    parts.push(g)
  }
  const ends = [[FRAME_Z[0], FRAME_Z[1]], [FRAME_Z[BAYS - 1], FRAME_Z[BAYS]]]
  for (const [z0, z1] of ends)
    for (const s of [-1, 1]) {
      // roof plane X
      rod([s * XC, E, z0], [0, R - 0.2, z1])
      rod([s * XC, E, z1], [0, R - 0.2, z0])
      // side wall X
      rod([s * XC, 0.7, z0], [s * XC, E - 0.7, z1])
      rod([s * XC, 0.7, z1], [s * XC, E - 0.7, z0])
    }
  return merge(parts)
}
function gablePostsGeo() {
  const parts = []
  const n = SHED.gablePosts
  const ends = [FRAME_Z[0]]
  if (SHED.frontGable === 'closed') ends.push(FRAME_Z[BAYS])
  for (const z of ends)
    for (let k = 1; k <= n; k++) {
      const x = -HW + (k * SHED.width) / (n + 1)
      const h = yLine(x) - TOP
      parts.push(xf(box(0.55, h, 0.34), { p: [x, h / 2, z] }))
      parts.push(xf(box(1.2, 0.1, 0.9), { p: [x, 0.05, z + Math.sign(-z) * 0.25] }))
    }
  // eave-level tie beam across the open entrance gable (carries the gable triangle)
  if (SHED.frontGable !== 'closed') parts.push(xf(box(SHED.width - CW, 0.62, CT), { p: [0, E - 0.31, FRAME_Z[BAYS]] }))
  // 'door': the entrance wall is closed either side of a doorway as wide as the pathway; posts frame the doorway
  if (SHED.frontGable === 'door') {
    const zf = FRAME_Z[BAYS]
    const xs = [ENTRANCE.opening / 2 + 0.28]
    for (let k = 1; k <= n; k++) { const x = -HW + (k * SHED.width) / (n + 1); if (x > ENTRANCE.opening / 2 + 2) xs.push(x) }
    for (const sx of [-1, 1]) for (const x0 of xs) {
      const x = sx * x0
      const h = E - 0.62
      parts.push(xf(box(0.55, h, 0.34), { p: [x, h / 2, zf] }))
      parts.push(xf(box(1.2, 0.1, 0.9), { p: [x, 0.05, zf - 0.25] }))
    }
  }
  return merge(parts)
}

/* ---------------- Roof fabric: two slopes, sagging slightly between frames ---------------- */
function roofSlopeGeo(s) {
  const nu = 8, nz = BAYS * 10
  const pos = [], uv = [], idx = []
  const slopeLen = (HW + OVH) / Math.cos(PITCH)
  for (let j = 0; j <= nz; j++) {
    const z = -HL - 0.35 + ((L + 0.7) * j) / nz
    const inBay = Math.abs(z) < HL
    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      const x = s * (HW + OVH) * (1 - u)
      // sag fades out at the eave edge and the ridge (fabric is clamped there)
      const sag = inBay ? 0.24 * bayWave(z) * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.5 : 0
      pos.push(x, yLine(x) + TOP + 0.05 - sag, z)
      uv.push(u * slopeLen, z)
    }
  }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1
      if (s > 0) idx.push(a, c, b, b, c, d)
      else idx.push(a, b, c, b, d, c)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return safeNormals(g)
}
/** Closed entrance wall either side of the doorway (from the floor up to the gable panel). */
function frontWallGeo() {
  const parts = []
  const h = E - 1.3 + 0.05
  const w = HW - ENTRANCE.opening / 2
  for (const sx of [-1, 1]) {
    const g = new THREE.PlaneGeometry(w, h)
    g.translate(sx * (ENTRANCE.opening / 2 + w / 2), h / 2, HL + 0.04)
    parts.push(g)
  }
  return merge(parts)
}
/** Gable panel (XY polygon, feet UVs) at z. */
function gableGeo(closed, z) {
  const s = new THREE.Shape()
  const yb = closed ? 0 : E - 1.3
  s.moveTo(-HW, yb)
  s.lineTo(HW, yb)
  s.lineTo(HW, E + TOP)
  s.lineTo(0, R + TOP)
  s.lineTo(-HW, E + TOP)
  s.lineTo(-HW, yb)
  const g = new THREE.ShapeGeometry(s)
  g.translate(0, 0, z)
  return g
}
/** PVC valance along each side at the eave (tension band with a gently scalloped hem). */
function valanceGeo() {
  const parts = []
  const depth = 1.5
  for (const s of [-1, 1]) {
    const nz = BAYS * 12
    const g = new THREE.PlaneGeometry(L + 0.7, depth, nz, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const z = p.getX(i), y = p.getY(i)
      const hem = y < 0 ? -0.18 * Math.abs(Math.sin((Math.PI * (z + HL)) / (BAY / 2))) : 0
      p.setXYZ(i, s * (HW + OVH + 0.02), yLine(HW + OVH) + TOP - depth / 2 + y + hem, z)
    }
    parts.push(safeNormals(g))
  }
  return merge(parts)
}
function sideWallsGeo() {
  const parts = []
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(L, E)
    g.rotateY(s * Math.PI / 2)
    g.translate(s * (HW + 0.06), E / 2, 0)
    parts.push(g)
  }
  return merge(parts)
}

/** Aluminium keder caps along every rafter on top of the fabric (the frame lines seen from outside). */
function kederGeo() {
  const parts = []
  for (const z of FRAME_Z)
    for (const s of [-1, 1]) {
      const ax = s * (HW + OVH), ay = yLine(HW + OVH) + TOP + 0.09
      const bx = 0, by = R + TOP + 0.09
      const len = Math.hypot(bx - ax, by - ay)
      parts.push(xf(box(len, 0.16, 0.3), { p: [(ax + bx) / 2, (ay + by) / 2, z], r: [0, 0, Math.atan2(by - ay, bx - ax)] }))
    }
  parts.push(xf(box(0.5, 0.18, L + 0.7), { p: [0, R + TOP + 0.1, 0] })) // ridge cap
  return merge(parts)
}

/* ---------------- Interior: pleated ceiling lining ----------------
   Radial pleats (ridge → eave), swagged between the frames.        */
function liningGeo() {
  const parts = []
  const nu = 10
  const pleat = 0.9 // ft
  const nz = Math.round((L / pleat) * 6)
  const x0 = LINING_X0
  for (const s of [-1, 1]) {
    const pos = [], idx = []
    for (let j = 0; j <= nz; j++) {
      const z = -HL + CT + ((L - 2 * CT) * j) / nz
      const sw = SHED.liningDrop * (0.3 + 0.7 * bayWave(z))
      const ripple = Math.sin((2 * Math.PI * z) / pleat)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu
        const x = s * x0 * (1 - u)
        const fade = Math.sin(Math.PI * Math.min(u, 1 - u) + 0.35) // pleats soften at both edges
        const y = yLine(x) - TOP - 0.12 - sw * (0.55 + 0.45 * Math.sin(Math.PI * u)) - 0.07 * ripple * fade
        pos.push(x, y, z)
      }
    }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1
        if (s > 0) idx.push(a, b, c, b, d, c)
        else idx.push(a, c, b, b, c, d)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    parts.push(safeNormals(g))
  }
  return merge(parts)
}
/** Interior scalloped pelmet along each side at the eave (one swag per bay). */
function pelmetGeo() {
  const parts = []
  const depth = 2.2
  for (const s of [-1, 1]) {
    const nz = BAYS * 24
    const g = new THREE.PlaneGeometry(L - 2 * CT, depth, nz, 4)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const z = p.getX(i), y = p.getY(i)
      const v = (y + depth / 2) / depth // 0 hem .. 1 top
      const sw = (1 - v) * 0.9 * bayWave(z)
      const pleats = 0.06 * Math.sin((2 * Math.PI * z) / 0.7) * (1 - v * 0.6)
      p.setXYZ(i, s * (XC - CW / 2 - 0.25 - pleats), E - 0.35 - depth + y + depth / 2 - sw, z)
    }
    parts.push(safeNormals(g))
  }
  return merge(parts)
}

/* ---------------- Fabric column wrap (pleated sleeve) ---------------- */
function wrapGeo() {
  const h = E - 2.3
  const g = new THREE.CylinderGeometry(0.78, 0.84, h, 28, 6, true)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const a = Math.atan2(z, x)
    const k = 1 + 0.06 * Math.sin(a * 7)
    p.setXYZ(i, x * k, y + h / 2, z * k)
  }
  const top = xf(cyl(0.95, 0.85, 0.35, 28), { p: [0, h, 0] })
  return merge([safeNormals(g), top])
}

export function Shed() {
  const roof = useStore((s) => s.roof)
  const g = useMemo(
    () => ({
      frame: frameGeo(),
      long: longitudinalGeo(),
      brace: bracingGeo(),
      posts: gablePostsGeo(),
      roofL: roofSlopeGeo(-1),
      roofR: roofSlopeGeo(1),
      gableBack: gableGeo(true, -HL - 0.04),
      gableFront: gableGeo(SHED.frontGable === 'closed', HL + 0.04),
      frontWall: SHED.frontGable === 'door' ? frontWallGeo() : null,
      valance: valanceGeo(),
      keder: kederGeo(),
      walls: SHED.sideWalls === 'closed' ? sideWallsGeo() : null,
      lining: liningGeo(),
      pelmet: pelmetGeo(),
      wrap: wrapGeo(),
    }),
    [],
  )
  const frames = useMemo(() => FRAME_Z.map((z) => ({ p: [0, 0, z] })), [])
  // steel base plates, inboard of the column line (end-frame plates also inboard of the gable line)
  const plates = useMemo(() => FRAME_Z.flatMap((z, i) => [-1, 1].map((s) => ({ p: [s * (HW - 0.85), 0.05, z + (i === 0 ? 0.25 : i === BAYS ? -0.25 : 0)] }))), [])
  const plateGeo = useMemo(() => box(1.7, 0.1, 0.9), [])
  const columns = useMemo(() => FRAME_Z.flatMap((z) => [-1, 1].map((s) => ({ p: [s * XC, 0, z] }))), [])
  // tied-back sheer drapes either side of every column (open sides, reference look)
  const drapes = useMemo(() => {
    const w = BAY / 2 - 0.4, h = E - 1.4
    // tied back high (≈ 55 % of the height) and gathered tight to the column, so the opening between columns is tall and wide
    const opt = { folds: 7, depth: 0.2, tieY: 0.55, pinch: 0.95, low: 1.1, reach: 0.3 }
    const geo = { a: drapeGeo(w, h, { ...opt, tie: 1 }), b: drapeGeo(w, h, { ...opt, tie: -1 }) }
    const a = [], b = []
    for (const s of [-1, 1]) {
      const x = s * (XC - CW / 2 - 0.45)
      const ry = s < 0 ? Math.PI / 2 : -Math.PI / 2
      for (let i = 0; i < BAYS; i++) {
        const z0 = FRAME_Z[i], z1 = FRAME_Z[i + 1]
        // local +X → world -Z on the left wall, +Z on the right wall
        const near = { p: [x, 0, z0 + w / 2 + 0.5], ry }
        const far = { p: [x, 0, z1 - w / 2 - 0.5], ry }
        if (s < 0) a.push(near), b.push(far)
        else b.push(near), a.push(far)
      }
    }
    return { geo, a, b }
  }, [])
  const backDrape = useMemo(() => drapeGeo(SHED.width - 2 * CW - 0.6, E - 0.4, { folds: 46, depth: 0.28, segX: 460, segY: 6 }), [])
  // pleated drapes inside the closed entrance wall, either side of the doorway
  const frontDrape = useMemo(() => drapeGeo(HW - CW - ENTRANCE.opening / 2 - 0.6, E - 0.4, { folds: 14, depth: 0.28, segX: 140, segY: 6 }), [])
  const wash = useMemo(() => {
    const geo = new THREE.PlaneGeometry(2.6, 11)
    return { geo, items: FRAME_Z.flatMap((z) => [-1, 1].map((s) => ({ p: [s * (XC - 0.95), 5.7, z], ry: s < 0 ? Math.PI / 2 : -Math.PI / 2 }))) }
  }, [])

  return (
    <group name="pvc-shed">
      <group name="structure">
        <Inst geometry={g.frame} material={M.alu} items={frames} name="portal-frames" />
        <Inst geometry={plateGeo} material={M.steel} items={plates} name="base-plates" />
        <mesh name="purlins" geometry={g.long} material={M.alu} castShadow receiveShadow />
        <mesh name="bracing" geometry={g.brace} material={M.cable} castShadow />
        <mesh name="gable-posts" geometry={g.posts} material={M.alu} castShadow receiveShadow />
      </group>
      <group name="roof" visible={roof}>
        <mesh name="roof-fabric-left" geometry={g.roofL} material={M.pvc} castShadow receiveShadow />
        <mesh name="roof-fabric-right" geometry={g.roofR} material={M.pvc} castShadow receiveShadow />
        <mesh name="gable-front" geometry={g.gableFront} material={M.pvc} castShadow receiveShadow />
        <mesh name="valance" geometry={g.valance} material={M.pvc} castShadow receiveShadow />
        <mesh name="keder-caps" geometry={g.keder} material={M.aluPainted} castShadow />
        <mesh name="ceiling-lining" geometry={g.lining} material={M.lining} receiveShadow />
        <mesh name="pelmet" geometry={g.pelmet} material={M.lining} />
      </group>
      <mesh name="gable-back" geometry={g.gableBack} material={M.pvc} castShadow receiveShadow />
      {g.frontWall && (
        <group name="entrance-wall">
          <mesh name="front-wall" geometry={g.frontWall} material={M.pvc} castShadow receiveShadow />
          {[-1, 1].map((sx) => (
            <mesh key={sx} name="front-wall-drape" geometry={frontDrape} material={M.drape} position={[sx * (HW - CW + ENTRANCE.opening / 2 + 0.6) / 2, 0, FRAME_Z[BAYS] - CT / 2 - 0.5]} rotation-y={Math.PI} receiveShadow />
          ))}
        </group>
      )}
      {g.walls && <mesh name="side-walls" geometry={g.walls} material={M.pvc} castShadow receiveShadow />}
      <mesh name="back-wall-drape" geometry={backDrape} material={M.drape} position={[0, 0, FRAME_Z[0] + CT / 2 + 0.5]} receiveShadow />
      <group name="drapes">
        <Inst geometry={drapes.geo.a} material={M.drape} items={drapes.a} castShadow={false} name="drapes-a" />
        <Inst geometry={drapes.geo.b} material={M.drape} items={drapes.b} castShadow={false} name="drapes-b" />
      </group>
      <Inst geometry={g.wrap} material={M.columnWrap} items={columns} name="column-wraps" />
      <Inst geometry={wash.geo} material={G.wash} items={wash.items} castShadow={false} receiveShadow={false} noExport name="column-wash" />
    </group>
  )
}
