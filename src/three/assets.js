import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { box, cyl, merge, rbox, rng, safeNormals, xf } from './util'

/* ------------------------------------------------------------------
   Procedural asset library. Each asset returns { materialKey: geometry }
   so <Asset/> can draw every part with one InstancedMesh per material.
   Keys resolve through common.jsx → matFor(): M[key], G[key] or aliases.
   Units: feet. Assets face +Z.
------------------------------------------------------------------- */
const memo = new Map()
const once = (k, fn) => {
  if (!memo.has(k)) memo.set(k, fn())
  return memo.get(k)
}
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)
const rod = (a, b, r, seg = 6) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
  const len = A.distanceTo(B)
  const g = cyl(r, r, len, seg)
  g.translate(0, len / 2, 0)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
  g.applyQuaternion(q)
  g.translate(A.x, A.y, A.z)
  return g
}

/* ---------------- Banquet chair with a fitted white cover ----------------
   Compact banquet chair: footprint CHAIR.w × CHAIR.d (≈ 1.46 × 1.5 ft), 3.1 ft high;
   the cover is a pleated skirt to the floor. The seat is a single closed (welded)
   piece, so exported models can be checked by counting seats.                  */
function coverSkirt(wTop, wBot, h, { folds = 9, amp = 0.015, seg = 40 } = {}) {
  // rounded-square loop, flared at the floor, gentle folds growing toward the hem
  const g = new THREE.CylinderGeometry(1, 1, h, seg, 3, true)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const v = (y + h / 2) / h // 0 hem .. 1 top
    const a = Math.atan2(z, x)
    // superellipse → rounded square
    const n = 6
    const c = Math.cos(a), s = Math.sin(a)
    const rr = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n)
    const half = THREE.MathUtils.lerp(wBot, wTop, v) / 2
    const fold = 1 + Math.sin(a * folds * 4) * amp * (1 - v)
    p.setXYZ(i, c * rr * half * fold, y + h / 2, s * rr * half * fold)
  }
  safeNormals(g)
  return g
}
const weld = (g) => {
  const w = g.clone()
  w.deleteAttribute('normal')
  w.deleteAttribute('uv')
  const m = mergeVertices(w, 1e-4)
  m.computeVertexNormals()
  return m
}
export const coveredChairGeo = () =>
  once('chair', () => {
    const SEAT = 1.55
    const skirt = coverSkirt(1.38, 1.43, SEAT - 0.02)
    const seat = weld(xf(rbox(1.42, 0.24, 1.36, 0.1, 1), { p: [0, SEAT + 0.06, 0.04] }))
    const back = xf(rbox(1.4, 1.6, 0.22, 0.1, 1), { p: [0, SEAT + 0.86, -0.6], r: [-0.04, 0, 0] })
    const backTop = xf(cyl(0.12, 0.12, 1.38, 10), { p: [0, SEAT + 1.62, -0.62], r: [0, 0, Math.PI / 2] })
    return { chairCover: merge([skirt, back, backTop]), chairSeat: seat }
  })

/** Low-poly chair for the 1:100 AR model (USDZ): same footprint, a few boxes. */
export const lowChairGeo = () =>
  once('chairLow', () => ({
    chairCover: merge([xf(box(1.42, 1.53, 1.42), { p: [0, 0.765, 0] }), xf(box(1.4, 1.62, 0.22), { p: [0, 2.41, -0.6] })]),
    chairSeat: weld(xf(box(1.42, 0.24, 1.36), { p: [0, 1.61, 0.04] })),
  }))

/* ---------------- Professional 2-way speaker on a tripod stand ----------------
   origin = floor under the stand; cabinet top at `top` ft.                         */
export const speakerOnStandGeo = (w, h, d, top) =>
  once(`spk${w}${h}${d}${top}`, () => {
    const cy = top - h / 2
    const body = merge([
      xf(rbox(w, h, d, 0.08), { p: [0, cy, 0] }),
      xf(rbox(w * 0.5, 0.08, 0.2, 0.03), { p: [0, top + 0.06, -0.1] }), // handle
      xf(cyl(0.11, 0.11, 0.5, 12), { p: [0, top - h - 0.15, 0] }), // pole socket
    ])
    // grille front, two drivers behind it (15" woofer + horn)
    const grille = xf(new THREE.PlaneGeometry(w - 0.16, h - 0.16), { p: [0, cy, d / 2 + 0.005] })
    const cone = merge([
      xf(new THREE.TorusGeometry(w * 0.33, 0.035, 6, 28), { p: [0, cy - h * 0.15, d / 2 + 0.02] }),
      xf(rbox(w * 0.55, 0.35, 0.05, 0.03), { p: [0, cy + h * 0.32, d / 2 + 0.02] }),
    ])
    // tripod
    const hub = top - h - 0.4
    const legs = []
    legs.push(xf(cyl(0.085, 0.085, hub - 1.2, 10), { p: [0, 1.2 + (hub - 1.2) / 2, 0] }))
    legs.push(xf(cyl(0.12, 0.12, 0.35, 10), { p: [0, 2.3, 0] }))
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6
      const fx = Math.cos(a) * 1.75, fz = Math.sin(a) * 1.75
      legs.push(rod([0, 2.3, 0], [fx, 0.05, fz], 0.06))
      legs.push(rod([0, 1.2, 0], [fx * 0.55, 0.88, fz * 0.55], 0.035))
      legs.push(xf(cyl(0.1, 0.12, 0.06, 10), { p: [fx, 0.03, fz] }))
    }
    return { black: body, grille, speakerCone: cone, steel: merge(legs) }
  })

/* ---------------- Ridge bell pendant (hangs from y = 0 down) ---------------- */
export const bellPendantGeo = (drop = 3) =>
  once('bell' + drop, () => {
    const shade = lathe([[0.02, 0], [0.18, 0.02], [0.24, -0.2], [0.42, -0.55], [0.85, -1.05], [0.9, -1.12], [0.02, -1.12]].map(([x, y]) => [x, y - drop + 1.1]), 28)
    const cable = xf(cyl(0.025, 0.025, drop - 1.1, 6), { p: [0, -(drop - 1.1) / 2, 0] })
    const canopy = xf(cyl(0.22, 0.28, 0.12, 14), { p: [0, -0.06, 0] })
    const bulb = xf(new THREE.SphereGeometry(0.34, 14, 10), { p: [0, -drop - 0.12, 0] })
    return { blackGloss: merge([shade, canopy]), cable, bulb }
  })

/* ---------------- Globe pendant ---------------- */
export const globePendantGeo = (drop = 2.5) =>
  once('globe' + drop, () => {
    const cable = xf(cyl(0.02, 0.02, drop, 5), { p: [0, -drop / 2, 0] })
    const cap = xf(cyl(0.12, 0.16, 0.18, 12), { p: [0, -drop - 0.05, 0] })
    const bulb = xf(new THREE.SphereGeometry(0.5, 16, 12), { p: [0, -drop - 0.6, 0] })
    return { cable, gold: cap, bulb }
  })

/* ---------------- LED wash fixture (par), hangs from a truss chord: origin = clamp ---------------- */
export const washGeo = () =>
  once('wash', () => {
    const body = merge([
      xf(cyl(0.38, 0.32, 0.75, 16), { p: [0, -0.75, 0.12], r: [-1.0, 0, 0] }),
      xf(box(0.08, 0.7, 0.9), { p: [0.42, -0.5, 0] }),
      xf(box(0.08, 0.7, 0.9), { p: [-0.42, -0.5, 0] }),
      xf(box(0.9, 0.08, 0.2), { p: [0, -0.12, 0] }),
      xf(box(0.2, 0.2, 0.2), { p: [0, -0.05, 0] }),
    ])
    // lens on the lower end of the tilted can, facing forward-down (axis (0, -0.54, 0.84))
    const lens = xf(new THREE.CircleGeometry(0.31, 16), { p: [0, -0.955, 0.445], r: [Math.PI / 2 - 1.0, 0, 0] })
    return { black: body, white: lens }
  })

/* ---------------- Column uplighter (floor can) ---------------- */
export const uplighterGeo = () =>
  once('uplight', () => {
    const body = merge([xf(rbox(0.7, 0.45, 0.55, 0.06), { p: [0, 0.32, 0] }), xf(box(0.8, 0.06, 0.6), { p: [0, 0.03, 0] })])
    const lens = xf(new THREE.CircleGeometry(0.2, 16), { p: [0, 0.56, 0.02], r: [-Math.PI / 2 + 0.35, 0, 0] })
    return { black: body, amber: lens }
  })

/* ---------------- White pedestal urn (flowers added by the flora system) ---------------- */
export const urnGeo = (h = 3.6) =>
  once('urn' + h, () => {
    const s = h / 3.6
    const urn = lathe(
      [[0, 0], [0.8, 0], [0.8, 0.15], [0.55, 0.3], [0.32, 0.4], [0.28, 1.8], [0.45, 2.0], [0.7, 2.4], [1.05, 3.0], [1.15, 3.45], [1.0, 3.6], [0, 3.55]].map(([x, y]) => [x * s, y * s]),
      32,
    )
    const gold = merge([
      xf(new THREE.TorusGeometry(0.31 * s, 0.04 * s, 6, 24), { p: [0, 1.82 * s, 0], r: [Math.PI / 2, 0, 0] }),
      xf(new THREE.TorusGeometry(1.12 * s, 0.05 * s, 6, 32), { p: [0, 3.48 * s, 0], r: [Math.PI / 2, 0, 0] }),
    ])
    return { urn, gold }
  })

/* ---------------- Front-of-house mixing desk ---------------- */
export const fohGeo = (w, d) =>
  once(`foh${w}${d}`, () => {
    const black = merge([
      xf(box(w, 0.7, d), { p: [0, 0.35, 0] }), // riser
      xf(box(w * 0.9, 0.12, d * 0.62), { p: [0, 2.95, -0.2] }), // table top
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => xf(box(0.15, 2.2, 0.15), { p: [sx * w * 0.42, 1.8, -0.2 + sz * d * 0.26] }))),
      xf(rbox(w * 0.5, 0.35, 1.7, 0.05), { p: [-w * 0.12, 3.2, -0.35], r: [-0.18, 0, 0] }), // console
      xf(rbox(1.2, 0.3, 1.2, 0.05), { p: [w * 0.3, 3.15, -0.35] }), // rack/laptop
      xf(box(1.9, 1.2, 0.12), { p: [-w * 0.12, 3.9, -1.2] }), // monitor
      xf(box(0.15, 0.6, 0.15), { p: [-w * 0.12, 3.3, -1.25] }),
      xf(cyl(0.35, 0.35, 1.6, 12), { p: [-0.6, 1.5, d * 0.32] }), // stools
      xf(cyl(0.35, 0.35, 1.6, 12), { p: [1.2, 1.5, d * 0.32] }),
    ])
    const screens = merge([xf(new THREE.PlaneGeometry(1.75, 1.05), { p: [-w * 0.12, 3.9, -1.135] })])
    const leds = merge([xf(box(w * 0.46, 0.02, 1.4), { p: [-w * 0.12, 3.39, -0.3], r: [-0.18, 0, 0] })])
    return { black, ledSide: screens, warm: leds }
  })

/* ---------------- Tree (site context) ---------------- */
export const treeGeo = () =>
  once('tree', () => {
    const r = rng(17)
    const trunk = merge([
      xf(cyl(0.6, 1.1, 14, 8), { p: [0, 7, 0] }),
      xf(cyl(0.3, 0.5, 7, 6), { p: [2.2, 14, 0.5], r: [0, 0, -0.5] }),
      xf(cyl(0.3, 0.5, 7, 6), { p: [-2, 14.5, -0.6], r: [0.2, 0, 0.55] }),
    ])
    const blobs = []
    for (let i = 0; i < 11; i++) {
      const g = new THREE.IcosahedronGeometry(1, 2)
      const p = g.attributes.position
      const nrm = g.attributes.normal
      for (let k = 0; k < p.count; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, k)
        const d = 1 + 0.12 * Math.sin(v.x * 6 + i) * Math.cos(v.y * 5 + i * 2) + 0.06 * Math.sin(v.z * 11 + i)
        nrm.setXYZ(k, v.x, v.y, v.z)
        v.multiplyScalar(d)
        p.setXYZ(k, v.x, v.y, v.z)
      }
      const a = (i / 11) * Math.PI * 2
      const rad = i === 0 ? 0 : 3.5 + r() * 2.5
      const s = 4.2 + r() * 2.6
      blobs.push(xf(g, { p: [Math.cos(a) * rad, 18.5 + r() * 6 - (i === 0 ? -3 : 0), Math.sin(a) * rad], s: [s, s * 0.82, s] }))
    }
    return { trunk, foliage: merge(blobs) }
  })

/* ---------------- Box truss (vertical, along +Y) ---------------- */
export function trussGeo(length, size = 1, rodR = 0.06) {
  const parts = []
  const h = size / 2
  for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]]) parts.push(xf(cyl(rodR, rodR, length, 6), { p: [x, length / 2, z] }))
  const n = Math.max(1, Math.round(length / size))
  const seg = length / n
  const diag = Math.hypot(size, seg)
  const ang = Math.atan2(size, seg)
  const faces = [
    { p: [0, 0, -h], r: (s) => [0, 0, s * ang] },
    { p: [0, 0, h], r: (s) => [0, 0, s * ang] },
    { p: [-h, 0, 0], r: (s) => [s * ang, 0, 0] },
    { p: [h, 0, 0], r: (s) => [s * ang, 0, 0] },
  ]
  for (let i = 0; i < n; i++) {
    for (const f of faces) parts.push(xf(cyl(rodR * 0.6, rodR * 0.6, diag, 4), { p: [f.p[0], seg * (i + 0.5), f.p[2]], r: f.r(i % 2 ? 1 : -1) }))
    // horizontal ladder rungs
    for (const f of faces) {
      const g = cyl(rodR * 0.6, rodR * 0.6, size, 4)
      g.rotateZ(Math.PI / 2)
      if (f.p[0] !== 0) g.rotateY(Math.PI / 2)
      parts.push(xf(g, { p: [f.p[0], seg * i, f.p[2]] }))
    }
  }
  return merge(parts)
}

/* ---------------- Curtain drape ----------------
   A pleated curtain hanging from y = height down to 0, spanning x ∈ [-w/2, w/2].
   tie: -1 / 1 pulls the curtain toward that side at tieY (tied-back drape), 0 = straight. */
export function drapeGeo(w, height, { folds = 7, depth = 0.22, tie = 0, tieY = 0.4, pinch = 0.8, low = 0.35, reach = 0.25, segX = 48, segY = 28 } = {}) {
  const g = new THREE.PlaneGeometry(w, height, segX, segY)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x0 = p.getX(i)
    const y0 = p.getY(i) + height / 2
    const u = (x0 + w / 2) / w
    const v = y0 / height
    let x = x0
    let z = Math.sin(u * folds * Math.PI * 2) * depth * (0.7 + 0.3 * (1 - v))
    if (tie) {
      const sideX = (tie * w) / 2
      const d = Math.abs(v - tieY)
      const f = Math.exp(-(d * d) / 0.02) * pinch + (v < tieY ? 0.55 * pinch * (1 - v / tieY) * low : 0)
      const k = Math.min(0.92, f + (v < tieY ? (tieY - v) * 0.4 : 0))
      const fall = v < tieY + reach ? 1 : Math.max(0, 1 - (v - tieY - reach) / Math.max(0.05, 1 - tieY - reach)) ** 1.5
      x = THREE.MathUtils.lerp(x, sideX - tie * 0.25, k * fall)
      z *= 1 - 0.5 * k
    }
    p.setXYZ(i, x, y0, z)
  }
  safeNormals(g)
  return g
}
