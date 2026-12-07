import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { lowChairGeo } from './three/assets'

/* ------------------------------------------------------------------
   Bake the live venue into a plain, viewer-friendly scene:
   • instanced meshes → merged static meshes (no extensions needed)
   • per-instance colours → one material per colour (works in AR Quick Look)
   • glow (unlit) materials → emissive standard materials
   • helpers, labels, beams, light washes & sky are skipped
   • meshes are grouped by venue part (structure, roof, stage, truss,
     seating …) and named "<part>-<material>", so the file opens as an
     organised, editable model in Blender / SketchUp / 3ds Max
------------------------------------------------------------------- */
const FT = 0.3048

let lowFlower
function lowPolyFlower() {
  if (!lowFlower) {
    const g = new THREE.IcosahedronGeometry(0.42, 0)
    g.deleteAttribute('uv')
    g.deleteAttribute('normal')
    lowFlower = mergeVertices(g)
    lowFlower.computeVertexNormals()
    lowFlower.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(lowFlower.attributes.position.count * 2), 2))
    lowFlower.scale(1, 0.7, 1)
    lowFlower.translate(0, 0.22, 0)
  }
  return lowFlower
}

/* AR (1:100) only: bead installations are baked lighter. Seed pearls and the hair-thin strings are
   invisible at that scale and are left out; the remaining beads become octahedra. */
const isBeads = (name) => /(^|-)beads-/.test(name)
const isSeedBeads = (name) => isBeads(name) && /(seed|fine)$/.test(name)
let lowBead
function lowPolyBead(r) {
  if (!lowBead) {
    lowBead = mergeVertices(new THREE.OctahedronGeometry(r, 0).deleteAttribute('normal').deleteAttribute('uv'))
    lowBead.computeVertexNormals()
  }
  return lowBead
}

function toExportMaterial(mat, tint) {
  let m
  if (mat.isMeshStandardMaterial) {
    m = mat.clone()
    m.vertexColors = false
  } else if (mat.isMeshBasicMaterial) {
    const c = mat.color.clone()
    const mx = Math.max(c.r, c.g, c.b, 1)
    c.multiplyScalar(1 / mx)
    m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1, roughness: 0.5, map: mat.map || null, emissiveMap: mat.map || null })
  } else return null
  if (tint) m.color = m.color.clone().multiply(tint)
  m.side = THREE.FrontSide === mat.side ? THREE.FrontSide : THREE.DoubleSide
  m.name = (mat.name || mat.type) + (tint ? '_' + tint.getHexString() : '')
  return m
}

function cleanGeo(g) {
  const out = g.clone()
  for (const k of Object.keys(out.attributes)) if (!['position', 'normal', 'uv'].includes(k)) out.deleteAttribute(k)
  if (!out.attributes.normal) out.computeVertexNormals()
  if (!out.attributes.uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(out.attributes.position.count * 2), 2))
  if (!out.index) return mergeVertices(out)
  if (!out.index) {
    const n = out.attributes.position.count
    const idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n)
    for (let i = 0; i < n; i++) idx[i] = i
    out.setIndex(new THREE.BufferAttribute(idx, 1))
  }
  out.morphAttributes = {}
  return out
}

/** split a multi-material geometry by group */
function splitGroups(geo, materials) {
  const g = geo.index ? geo : cleanGeo(geo)
  return g.groups.map((gr) => {
    const sub = g.clone()
    const idx = g.index.array.slice(gr.start, gr.start + gr.count)
    sub.setIndex(new THREE.BufferAttribute(idx, 1))
    sub.clearGroups()
    return [sub, materials[gr.materialIndex]]
  })
}

export function bakeVenue(root, { scale = FT, flowerStride = 1, lite = false } = {}) {
  root.updateMatrixWorld(true)
  const buckets = new Map() // key -> { material, geos }
  const cleaned = new Map()
  const matCache = new Map() // one exported material per source material (+ tint), shared by all parts
  const add = (geo, mat, matrix, tint, part) => {
    const mk = mat.uuid + (tint ? tint.getHexString() : '')
    const key = part + '|' + mk
    if (!buckets.has(key)) {
      if (!matCache.has(mk)) matCache.set(mk, toExportMaterial(mat, tint))
      const em = matCache.get(mk)
      if (!em) return
      buckets.set(key, { material: em, geos: [], verts: 0, part })
    }
    const b = buckets.get(key)
    const textured = !!(b.material.map || b.material.emissiveMap)
    const ck = geo.uuid + (textured ? 't' : 'n')
    if (!cleaned.has(ck)) {
      const cg = cleanGeo(geo)
      if (!textured) cg.deleteAttribute('uv') // untextured parts don't need UVs (≈25% smaller files)
      cleaned.set(ck, cg)
    }
    const g = cleaned.get(ck).clone()
    g.applyMatrix4(matrix)
    b.geos.push(g)
  }
  const m = new THREE.Matrix4()
  const c = new THREE.Color()
  const walk = (o, part = 'venue') => {
    if (!o.visible || o.userData.noExport) return
    if (o.isGroup && o.name && o !== root) part = o.name
    if (o.isPoints || o.isLine || o.isLineSegments || o.isSprite) return
    if (lite && (isSeedBeads(o.name) || o.name === 'bead-strings')) return
    if (o.isInstancedMesh) {
      const isFlower = o.name === 'flowers'
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
      const liteChair = lite && part === 'event-seating' ? lowChairGeo()[o.material.name] : null
      const geo = isFlower ? lowPolyFlower() : liteChair || (lite && isBeads(o.name) ? lowPolyBead(o.geometry.boundingSphere.radius * 1.15) : o.geometry)
      const cache = new Map()
      const stride = isFlower || o.name === 'leaves' ? flowerStride : 1
      for (let i = 0; i < o.count; i += stride) {
        o.getMatrixAt(i, m)
        if (stride > 1) m.scale(new THREE.Vector3(1.3, 1.3, 1.3))
        m.premultiply(o.matrixWorld)
        let tint = null
        if (o.instanceColor) {
          o.getColorAt(i, c)
          const hex = c.getHexString()
          if (!cache.has(hex)) cache.set(hex, c.clone())
          tint = cache.get(hex)
        }
        if (Array.isArray(o.material)) splitGroups(geo, o.material).forEach(([sg, sm]) => add(sg, sm, m, tint, part))
        else add(geo, o.material, m, tint, part)
      }
    } else if (o.isMesh) {
      if (o.material?.colorWrite === false) return
      if (Array.isArray(o.material)) splitGroups(o.geometry, o.material).forEach(([sg, sm]) => add(sg, sm, o.matrixWorld, null, part))
      else add(o.geometry, o.material, o.matrixWorld, null, part)
    }
    o.children.forEach((c) => walk(c, part))
  }
  walk(root)

  const out = new THREE.Group()
  out.name = 'PVCEventShed'
  const parts = new Map()
  for (const { material, geos, part } of buckets.values()) {
    const merged = mergeGeometries(geos, false)
    if (!merged) continue
    const mesh = new THREE.Mesh(merged, material)
    mesh.name = `${part}-${material.name || 'material'}`
    if (!parts.has(part)) {
      const g = new THREE.Group()
      g.name = part
      parts.set(part, g)
      out.add(g)
    }
    parts.get(part).add(mesh)
  }
  out.scale.setScalar(scale)
  out.updateMatrixWorld(true)
  return out
}

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export async function exportGLB(scene, { save = true } = {}) {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
  const root = scene.getObjectByName('venue')
  const baked = bakeVenue(root, { scale: FT })
  const s = new THREE.Scene()
  s.add(baked)
  const result = await new GLTFExporter().parseAsync(s, { binary: true, maxTextureSize: 1024 })
  const blob = new Blob([result], { type: 'model/gltf-binary' })
  if (save) download(blob, 'pvc-event-shed.glb')
  return blob
}

/** USDZ for iPhone/iPad AR Quick Look — 1:100 scale, so the 160-ft shed is ≈ 0.49 m long on a table or floor. */
export async function exportUSDZ(scene, { save = true, scale = FT / 100 } = {}) {
  const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js')
  const root = scene.getObjectByName('venue')
  const baked = bakeVenue(root, { scale, flowerStride: 3, lite: true })
  const s = new THREE.Scene()
  s.add(baked)
  const ex = new USDZExporter()
  const arr = ex.parseAsync ? await ex.parseAsync(s, { maxTextureSize: 1024 }) : await ex.parse(s, { maxTextureSize: 1024 })
  const blob = new Blob([arr], { type: 'model/vnd.usdz+zip' })
  if (save) download(blob, 'pvc-event-shed.usdz')
  return blob
}

/** Open AR Quick Look on iOS with a blob or URL. */
export function openQuickLook(href) {
  const a = document.createElement('a')
  a.setAttribute('rel', 'ar')
  a.href = href
  const img = document.createElement('img')
  a.appendChild(img)
  document.body.appendChild(a)
  a.click()
  a.remove()
}
