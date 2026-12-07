import * as THREE from 'three'
import { isSmallScreen, isTouch, rng, safeNormals } from './util'

/* ------------------------------------------------------------------
   Floral system.  Every bloom in the venue is collected into one
   "Flora" bucket and rendered with a single InstancedMesh (plus one
   for leaves) — thousands of flowers in two draw calls.
------------------------------------------------------------------- */

export const PALETTES = {
  wedding: ['#f4a7b9', '#ee8fab', '#fbf6ee', '#f8efe0', '#f6d36b', '#f7c49b', '#e7779a', '#fff9f2'],
  blush: ['#f4a7b9', '#f7c2cf', '#fbf6ee', '#e98aa5', '#fff9f2'],
  white: ['#fffaf2', '#f8f1e4', '#fff6ea', '#f4ead8'],
  marigold: ['#f6b42c', '#f39a1e', '#f8c843', '#ec8a1c'],
  jasmine: ['#fffdf6', '#fff8ea'],
  rose: ['#e2577e', '#f08aa6', '#d6406c'],
  yellow: ['#f7d65e', '#f3c443', '#fbe39a'],
  greens: ['#6f9a52', '#86ad62', '#5a8445', '#9bbd73'],
  amaranth: ['#c9587e', '#d9789a', '#b84a6e'],
  pampas: ['#e9dcc0', '#ddcba6', '#f2e8d2'],
  hydrangea: ['#9fb8e8', '#b7c9ef', '#8aa3dc', '#c9d6f2'],
  meadow: ['#f4a7b9', '#fbf6ee', '#b48ad6', '#9fb8e8', '#e7779a', '#f7c2cf', '#d9b3ec', '#fff9f2'],
  sunset: ['#f06a2a', '#f48a3a', '#e2492f', '#f6a24a', '#d63a5a', '#f2c06a', '#c2213b'],
  garden: ['#f4a7b9', '#fbf6ee', '#e7779a', '#f7c2cf', '#fff9f2', '#cf6f97'],
  // event stage (reference): red, yellow, orange and white blooms
  stage: ['#d81f2a', '#c2213b', '#f6c12c', '#f7d65e', '#fffaf2', '#f39a1e', '#e2577e', '#fff6ea', '#e0303a'],
  whiteRed: ['#fffaf2', '#f8f1e4', '#d81f2a', '#fff6ea', '#e2577e'],
}
const colorCache = new Map()
const col = (hex) => {
  if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex))
  return colorCache.get(hex)
}

const Y = new THREE.Vector3(0, 1, 0)

export class Flora {
  constructor(seed = 7) {
    this.r = rng(seed)
    this.F = [] // flowers: px py pz nx ny nz s r g b
    this.L = [] // leaves:  px py pz nx ny nz s shade
    this.m = new THREE.Matrix4()
    this._v = new THREE.Vector3()
    this._n = new THREE.Vector3()
  }
  /** run fn in a local frame (section position + Y rotation) */
  frame(pos, rotY, fn) {
    const prev = this.m.clone()
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromAxisAngle(Y, rotY),
      new THREE.Vector3(1, 1, 1),
    )
    this.m.multiply(local)
    fn()
    this.m.copy(prev)
  }
  pick(pal) {
    const p = typeof pal === 'string' ? PALETTES[pal] : pal
    return p[(this.r() * p.length) | 0]
  }
  flower(p, n, s, hex) {
    const P = this._v.copy(p).applyMatrix4(this.m)
    const N = this._n.copy(n).transformDirection(this.m)
    const c = col(hex)
    this.F.push(P.x, P.y, P.z, N.x, N.y, N.z, s, c.r, c.g, c.b)
  }
  leaf(p, n, s) {
    const P = this._v.copy(p).applyMatrix4(this.m)
    const N = this._n.copy(n).transformDirection(this.m)
    this.L.push(P.x, P.y, P.z, N.x, N.y, N.z, s, this.r())
  }

  /** Dome / ellipsoid bouquet. c=[x,y,z] centre of base, r=[rx,ry,rz] */
  dome(c, r, count, { pal = 'wedding', size = [0.32, 0.5], leaves = 0.35, half = true } = {}) {
    const R = this.r
    const [cx, cy, cz] = c
    const [rx, ry, rz] = r
    for (let i = 0; i < count; i++) {
      const th = R() * Math.PI * 2
      const ph = Math.acos(1 - R() * (half ? 1.05 : 2))
      const sx = Math.sin(ph) * Math.cos(th), sy = Math.cos(ph), sz = Math.sin(ph) * Math.sin(th)
      const p = new THREE.Vector3(cx + rx * sx, cy + ry * sy, cz + rz * sz)
      const n = new THREE.Vector3(sx / rx, sy / ry, sz / rz).normalize()
      this.flower(p, n, size[0] + R() * (size[1] - size[0]), this.pick(pal))
    }
    const nl = Math.round(count * leaves)
    for (let i = 0; i < nl; i++) {
      const th = R() * Math.PI * 2
      const ph = Math.PI / 2 - R() * 0.5
      const sx = Math.sin(ph) * Math.cos(th), sy = Math.cos(ph), sz = Math.sin(ph) * Math.sin(th)
      const p = new THREE.Vector3(cx + rx * 0.92 * sx, cy + ry * 0.9 * sy, cz + rz * 0.92 * sz)
      this.leaf(p, new THREE.Vector3(sx, sy * 0.4 - 0.15, sz).normalize(), 0.7 + R() * 0.5)
    }
  }

  /** Garland: blooms scattered around a curve (THREE.Curve or point list). */
  garland(curveOrPts, count, radius, { pal = 'wedding', size = [0.3, 0.46], leaves = 0.25, up = 0.35 } = {}) {
    const R = this.r
    const curve = Array.isArray(curveOrPts) ? new THREE.CatmullRomCurve3(curveOrPts, false, 'centripetal') : curveOrPts
    const t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3()
    for (let i = 0; i < count + Math.round(count * leaves); i++) {
      const isLeaf = i >= count
      const u = R()
      const p = curve.getPointAt(u)
      curve.getTangentAt(u, t)
      a.crossVectors(t, Y)
      if (a.lengthSq() < 1e-4) a.set(1, 0, 0)
      a.normalize()
      b.crossVectors(a, t).normalize()
      const ang = R() * Math.PI * 2
      const n = new THREE.Vector3().addScaledVector(a, Math.cos(ang)).addScaledVector(b, Math.sin(ang))
      n.y += up
      n.normalize()
      const rr = radius * (isLeaf ? 0.85 : 0.55 + 0.45 * Math.sqrt(R()))
      const pos = p.clone().addScaledVector(n, rr)
      if (isLeaf) this.leaf(pos, n, 0.55 + R() * 0.45)
      else this.flower(pos, n, size[0] + R() * (size[1] - size[0]), this.pick(pal))
    }
  }

  /** Hanging bead strand (jasmine / rose strings). */
  strand(top, length, { spacing = 0.26, pal = 'jasmine', alt = null, size = 0.2 } = {}) {
    const n = Math.max(1, Math.floor(length / spacing))
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(top[0], top[1] - i * spacing, top[2])
      const ang = this.r() * Math.PI * 2
      const hex = alt && i % 4 === 3 ? this.pick(alt) : this.pick(pal)
      this.flower(p, new THREE.Vector3(Math.cos(ang), 0.2, Math.sin(ang)).normalize(), size * (0.85 + this.r() * 0.3), hex)
    }
  }

  /** Flower band along a straight segment (hedge tops, counter fronts). */
  band(a, b, perFoot, width, { pal = 'wedding', size = [0.3, 0.45], leaves = 0.3, height = 0.25 } = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
    const len = A.distanceTo(B)
    const dir = B.clone().sub(A).normalize()
    const side = new THREE.Vector3().crossVectors(dir, Y).normalize()
    const n = Math.round(len * perFoot)
    for (let i = 0; i < n; i++) {
      const p = A.clone().lerp(B, this.r())
      const off = (this.r() - 0.5) * width
      p.addScaledVector(side, off)
      p.y += this.r() * height
      const nn = new THREE.Vector3().addScaledVector(side, off / width).add(new THREE.Vector3(0, 1, 0)).normalize()
      this.flower(p, nn, size[0] + this.r() * (size[1] - size[0]), this.pick(pal))
    }
    const nl = Math.round(n * leaves)
    for (let i = 0; i < nl; i++) {
      const p = A.clone().lerp(B, this.r())
      const s = this.r() > 0.5 ? 1 : -1
      p.addScaledVector(side, (s * width) / 2)
      this.leaf(p, side.clone().multiplyScalar(s).add(new THREE.Vector3(0, -0.2, 0)).normalize(), 0.6 + this.r() * 0.4)
    }
  }
}

/* ---------------- Geometries ---------------- */
let _flowerGeo, _leafGeo
/** A rose/carnation-like bloom: scalloped lathe cup with darker heart (vertex colours). ~1 ft wide at scale 1 */
export function flowerGeometry() {
  if (_flowerGeo) return _flowerGeo
  // phones get a lighter bloom; desktop gets a 7-petal rose/chrysanthemum head (this venue has ≈ 3k flowers, not 12k+)
  const lite = isTouch || isSmallScreen
  const prof = lite
    ? [new THREE.Vector2(0.0, -0.05), new THREE.Vector2(0.4, 0.06), new THREE.Vector2(0.5, 0.3), new THREE.Vector2(0.24, 0.45), new THREE.Vector2(0.0, 0.38)]
    : [
        new THREE.Vector2(0.0, -0.05),
        new THREE.Vector2(0.28, 0.02),
        new THREE.Vector2(0.48, 0.2),
        new THREE.Vector2(0.5, 0.34),
        new THREE.Vector2(0.34, 0.44),
        new THREE.Vector2(0.16, 0.42),
        new THREE.Vector2(0.0, 0.36),
      ]
  const g = new THREE.LatheGeometry(prof, lite ? 8 : 21)
  const p = g.attributes.position
  const colors = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const a = Math.atan2(z, x)
    const rad = Math.hypot(x, z)
    const k = 1 + (lite ? 0.16 : 0.2) * Math.cos(a * (lite ? 4 : 7)) * Math.min(1, rad * 3)
    p.setX(i, x * k)
    p.setZ(i, z * k)
    const heart = y > 0.3 && rad < 0.3 ? 0.62 + rad * 1.2 : 1
    const base = y < 0.05 ? 0.75 : 1
    const v = Math.min(heart, base)
    colors[i * 3] = v; colors[i * 3 + 1] = v * 0.97; colors[i * 3 + 2] = v * 0.97
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  safeNormals(g)
  _flowerGeo = g
  return g
}

/** Folded leaf pointing along +Y, lying in the XY plane. */
export function leafGeometry() {
  if (_leafGeo) return _leafGeo
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.quadraticCurveTo(0.22, 0.35, 0, 0.9)
  s.quadraticCurveTo(-0.22, 0.35, 0, 0)
  const g = new THREE.ShapeGeometry(s, 4)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, Math.abs(p.getX(i)) * 0.5 - p.getY(i) * p.getY(i) * 0.15)
  }
  safeNormals(g)
  _leafGeo = g
  return g
}

/** Fill instanced meshes from a Flora bucket. */
export function fillInstances(flora, flowerMesh, leafMesh) {
  const o = new THREE.Object3D()
  const q = new THREE.Quaternion()
  const tw = new THREE.Quaternion()
  const n = new THREE.Vector3()
  const c = new THREE.Color()
  const F = flora.F
  const R = rng(99)
  for (let i = 0, k = 0; i < F.length; i += 10, k++) {
    n.set(F[i + 3], F[i + 4], F[i + 5])
    q.setFromUnitVectors(Y, n)
    tw.setFromAxisAngle(Y, R() * Math.PI * 2)
    o.quaternion.copy(q).multiply(tw)
    o.position.set(F[i], F[i + 1], F[i + 2])
    o.scale.setScalar(F[i + 6])
    o.updateMatrix()
    flowerMesh.setMatrixAt(k, o.matrix)
    c.setRGB(F[i + 7], F[i + 8], F[i + 9])
    flowerMesh.setColorAt(k, c)
  }
  const L = flora.L
  const leafShades = ['#3f7a2a', '#2f6421', '#4f8a33', '#5a9238', '#2a5a1d'].map((h) => new THREE.Color(h))
  for (let i = 0, k = 0; i < L.length; i += 8, k++) {
    n.set(L[i + 3], L[i + 4], L[i + 5])
    q.setFromUnitVectors(Y, n)
    tw.setFromAxisAngle(Y, R() * Math.PI * 2)
    o.quaternion.copy(q).multiply(tw)
    o.position.set(L[i], L[i + 1], L[i + 2])
    o.scale.setScalar(L[i + 6])
    o.updateMatrix()
    leafMesh.setMatrixAt(k, o.matrix)
    leafMesh.setColorAt(k, leafShades[Math.floor(L[i + 7] * leafShades.length)])
  }
  for (const m of [flowerMesh, leafMesh]) {
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }
}
