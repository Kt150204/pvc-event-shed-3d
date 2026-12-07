import * as THREE from 'three'

/** Re-exported for the verification script (same module instance as the app). */
export { THREE }
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/** Deterministic RNG (mulberry32) so the venue looks identical on every device. */
export function rng(seed = 1) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** Apply a transform to a geometry (in place) and return it. */
export function xf(geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  )
  geo.applyMatrix4(m)
  return geo
}

export const rbox = (w, h, d, r = 0.1, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999)
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
export const cyl = (rt, rb, h, seg = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)

/** Recompute normals, replacing zero/NaN normals (degenerate triangles) — these cause NaN pixels that bloom smears across the screen. */
export function safeNormals(geo, fallback = [0, 1, 0]) {
  geo.computeVertexNormals()
  const n = geo.attributes.normal
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i), y = n.getY(i), z = n.getZ(i)
    const l = Math.hypot(x, y, z)
    if (!(l > 1e-6) || !Number.isFinite(l)) n.setXYZ(i, ...fallback)
  }
  n.needsUpdate = true
  return geo
}

/** Bend a geometry around Y: z += k * x^2 (curved sofa backs, swags…) */
export function bendZ(geo, k) {
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + k * p.getX(i) * p.getX(i))
  safeNormals(geo)
  return geo
}

/** Merge geometries robustly (normalises attributes + indexing). */
export function merge(list) {
  const geos = list.filter(Boolean)
  const anyNonIndexed = geos.some((g) => !g.index)
  const prepared = geos.map((g0) => {
    let g = anyNonIndexed && g0.index ? g0.toNonIndexed() : g0
    if (!anyNonIndexed && !g.index) g = g0
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    if (!g.attributes.normal) safeNormals(g)
    g.clearGroups()
    return g
  })
  const out = mergeGeometries(prepared, false)
  out.computeBoundingSphere()
  return out
}

/** Points along a catenary-like swag between a and b, sagging by `sag`. */
export function swagPoints(a, b, sag, n = 16) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const p = new THREE.Vector3().lerpVectors(a, b, t)
    p.y -= sag * 4 * t * (1 - t)
    pts.push(p)
  }
  return pts
}

/** Tube along a list of points. */
export function tubeAlong(points, radius, tubular = 64, radial = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal')
  return new THREE.TubeGeometry(curve, tubular, radius, radial, closed)
}

/** Arc points in XZ plane (angles measured from +X toward +Z). */
export function arcXZ(cx, cz, r, a0, a1, n = 32, y = 0) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r))
  }
  return pts
}

/** Arch points in the XY plane: semicircle-ish from (-w/2, y0) to (w/2, y0) rising `rise`. */
export function archXY(w, y0, rise, n = 32, z = 0) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = -w / 2 + w * t
    const y = y0 + rise * Math.sin(Math.PI * t)
    pts.push(new THREE.Vector3(x, y, z))
  }
  return pts
}

/** Build a list of instance transforms (helper used by <Inst/>). */
export const T = (p, ry = 0, s = 1, extra = {}) => ({ p, ry, s, ...extra })

export const isTouch = typeof window !== 'undefined' && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window)
export const isIOS =
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
export const isSmallScreen = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 700
