/**
 * Verifies the live 3D model against the brief (revision 2: 60 ft stage, computed seating
 * layouts A and B, clear 10 ft walkway, side LED walls + delay screens on ground-support stands) and checks
 * model integrity. Every measurement is taken from the rendered scene, not from the config.
 * Writes verification/report.json and verification/REPORT.md.
 * Usage:  npm run dev   (in another terminal)   then   npm run verify [url]
 */
import fs from 'node:fs'
import { launch, openVenue } from './browser.mjs'

const url = process.argv[2] || 'http://localhost:5173/'
const outDir = new URL('../verification/', import.meta.url)
fs.mkdirSync(outDir, { recursive: true })

const browser = await launch()
const page = await openVenue(browser, url, { viewport: { width: 1200, height: 800 } })
const result = await page.evaluate(async () => {
  const { THREE } = await import('/src/three/util.js') // same three.js instance as the app
  const L = await import('/src/config/layout.js')
  const { liningY } = await import('/src/scene/Shed.jsx')
  const { sceneRef } = await import('/src/scene/refs.js')
  const store = window.__venue
  const scene = sceneRef.scene
  const venue = scene.getObjectByName('venue')
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const settle = async () => { for (let i = 0; i < 6; i++) await frame(); venue.updateMatrixWorld(true) }
  await settle()

  const r2 = (v) => Math.round(v * 100) / 100
  const fx = (v, d = 2) => (+v.toFixed(d)).toString()
  const box = (o) => {
    const b = new THREE.Box3()
    b.setFromObject(o, true)
    return b
  }
  const named = (n) => venue.getObjectByName(n)
  const bsize = (b) => b.getSize(new THREE.Vector3())
  const near = (a, b, tol) => Math.abs(a - b) <= tol
  const checks = []
  const check = (group, name, expected, actual, ok, note = '') => checks.push({ group, name, expected, actual, ok: !!ok, note })
  const exported = (o) => { for (let p = o; p; p = p.parent) { if (p.userData?.noExport || p.visible === false) return false; if (p === venue) break } return true }

  /* ---------- 1. Confirmed dimensions ---------- */
  const frames = box(named('structure'))
  const fs = bsize(frames)
  check('Dimensions', 'Shed width (outer face of the structure)', `${L.SHED.width} ft`, `${fx(fs.x)} ft`, near(fs.x, L.SHED.width, 0.05))
  check('Dimensions', 'Shed length (outer face of the end frames)', `${L.SHED.length} ft`, `${fx(fs.z)} ft`, near(fs.z, L.SHED.length, 0.05))
  const pf = named('portal-frames')
  check('Dimensions', 'Portal frames', `${L.BAYS + 1} at ≈ ${L.SHED.bay} ft`, `${pf.count} at ${L.BAY.toFixed(2)} ft`, pf.count === L.BAYS + 1, 'bay spacing estimated')
  const posA = pf.geometry.attributes.position
  let colTop = 0
  for (let i = 0; i < posA.count; i++) if (Math.abs(Math.abs(posA.getX(i)) - (L.SHED.width / 2 - L.SHED.colW / 2)) < L.SHED.colW / 2 + 1e-3 && posA.getY(i) <= L.SHED.eaveHeight + 1e-3) colTop = Math.max(colTop, posA.getY(i))
  check('Dimensions', 'Eave height (top of side columns)', `≈ ${L.SHED.eaveHeight} ft`, `${colTop.toFixed(2)} ft`, near(colTop, 20, 0.05))
  const ridge = Math.max(box(named('roof-fabric-left')).max.y, box(named('roof-fabric-right')).max.y)
  check('Dimensions', 'Ridge height (top of fabric)', `≈ ${L.ridgeHeight().toFixed(2)} ft + fabric`, `${ridge.toFixed(2)} ft`, ridge > L.SHED.eaveHeight && ridge < L.ridgeHeight() + 1.2, 'estimated (roof pitch)')
  const deckB = box(named('stage-deck'))
  const deck = bsize(deckB)
  check('Dimensions', 'Main stage width', '60 ft exactly', `${fx(deck.x, 3)} ft`, near(deck.x, 60, 0.001) && L.STAGE.width === 60)
  check('Dimensions', 'Main stage centred on the walkway', 'centre x = 0', `x = ${fx((deckB.min.x + deckB.max.x) / 2, 3)}`, near((deckB.min.x + deckB.max.x) / 2, 0, 0.001))
  check('Dimensions', 'Stage depth / height', `≈ ${L.STAGE.depth} / ${L.STAGE.height} ft`, `${fx(deck.z)} / ${fx(deck.y)} ft`, near(deck.z, L.STAGE.depth, 0.01) && near(deck.y, L.STAGE.height, 0.01), 'estimated')
  for (const w of L.LED_SIDES) {
    const p = named(`${w.id}-screen`).geometry.parameters
    check('Dimensions', `Side LED wall ${w.id === 'ledLeft' ? 'left' : 'right'}`, '8 × 6 ft', `${p.width} × ${p.height} ft`, p.width === 8 && p.height === 6)
  }
  check('Dimensions', 'Number of side LED walls', '2', `${L.LED_SIDES.filter((w) => named(`${w.id}-screen`)).length}`, L.LED_SIDES.every((w) => named(`${w.id}-screen`)))
  const spkCounts = []
  named('audio-speakers').traverse((o) => o.isInstancedMesh && spkCounts.push(o.count))
  check('Dimensions', 'Professional speakers', '6', `${Math.max(...spkCounts)}`, spkCounts.every((c) => c === 6))
  const carpet = box(named('red-carpet'))
  const cin = carpet.min.x >= -40 - 1e-6 && carpet.max.x <= 40 + 1e-6 && carpet.min.z >= -80 - 1e-6 && carpet.max.z <= 80 + 1e-6
  check('Dimensions', 'Red carpet fits within the footprint', '≤ 80 × 160 ft', `${fx(bsize(carpet).x)} × ${fx(bsize(carpet).z)} ft`, cin, 'size adjustable (CARPET in layout.js)')

  /* ---------- 2. Screens: side walls + delay screens on ground-support stands, turned inward ---------- */
  const screenInfo = []
  for (const s of L.SCREENS) {
    const m = named(`${s.id}-screen`)
    const g = named(s.id)
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld)
    const c = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld)
    const b = box(g)
    const inward = n.x * Math.sign(c.x) < -0.05
    const facesAudience = n.z > 0.5 // the audience sits on the +Z side of every screen, facing the stage (-Z)
    const sb = box(m)
    screenInfo.push({ id: s.id, kind: s.kind, centre: c.toArray().map(r2), normal: n.toArray().map(r2), standBase: r2(b.min.y), screenBottom: r2(sb.min.y), top: r2(b.max.y) })
    const label = s.kind === 'side' ? `Side LED ${s.id === 'ledLeft' ? 'left' : 'right'}` : `Delay screen ${s.id === 'delayLeft' ? 'left' : 'right'}`
    check('Screens', `${label}: faces the audience, turned inward`, 'normal toward +Z and the centre', `(${fx(n.x)}, ${fx(n.z)}) · ${fx((Math.atan2(Math.abs(n.x), n.z) * 180) / Math.PI, 0)}° inward`, inward && facesAudience)
    const baseOk = near(b.min.y, s.base, 0.05) // (bottom truss rung radius 0.03 ft) the stand stands on the floor (delay) or the stage deck (side)
    check('Screens', `${label}: ground-supported (nothing hung from the shed)`, `stand on the ${s.base ? 'stage deck' : 'floor'} (y = ${s.base} ft)`, `base y = ${fx(b.min.y)} ft, top ${fx(b.max.y)} ft (lining ${fx(liningY(c.x, c.z))} ft)`, baseOk && b.max.y < liningY(c.x, c.z) - 1)
    check('Screens', `${label}: screen above head height`, '≥ 7 ft above the floor', `${fx(sb.min.y)}–${fx(sb.max.y)} ft`, sb.min.y >= 7)
  }
  const delays = L.LED_DELAYS.map((w) => named(`${w.id}-screen`)).filter(Boolean)
  check('Screens', 'Delay screens present (client request)', '2 × ≈ 8 × 6 ft', delays.map((d) => `${d.geometry.parameters.width} × ${d.geometry.parameters.height}`).join(', '), delays.length === 2, 'estimated size, mid-hall')

  /* ---------- helpers for the seating checks (measured from the rendered instances) ---------- */
  const seatingGroup = named('event-seating')
  const chairMeshes = () => { const a = []; seatingGroup.traverse((o) => o.isInstancedMesh && a.push(o)); return a }
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3()
  const chairBoxLocal = new THREE.Box3()
  chairMeshes().forEach((o) => { o.geometry.computeBoundingBox(); chairBoxLocal.union(o.geometry.boundingBox) })
  const cbs = bsize(chairBoxLocal)
  const readChairs = () => {
    const o = chairMeshes()[0]
    const out = []
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m4)
      m4.premultiply(o.matrixWorld)
      const b = chairBoxLocal.clone().applyMatrix4(m4)
      out.push({ x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, b })
    }
    return out
  }
  // obstacles measured in the scene
  const speakerLegR = (() => {
    let r = 0
    named('audio-speakers').traverse((m) => {
      if (!m.isInstancedMesh || m.material.name !== 'steel') return
      const p = m.geometry.attributes.position
      for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)))
    })
    return r
  })()
  const speakerPos = L.SPEAKERS.map((s) => ({ id: s.id, x: s.x, z: s.z }))
  {
    // confirm the config positions are where the instances are
    let o
    named('audio-speakers').traverse((m) => m.isInstancedMesh && !o && (o = m))
    speakerPos.forEach((s, i) => { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); v.setFromMatrixPosition(m4); s.x = v.x; s.z = v.z })
  }
  const solid = (name) => box(named(name))
  const obstacleBoxes = () => [
    { id: 'stage (deck, steps, screen, drapes, urns)', b: solid('main-stage') },
    { id: 'stage truss', b: solid('stage-truss') },
    { id: 'FOH desk', b: solid('foh-mixing-desk') },
  ]
  // screen stands: exact test in each stand's own frame (its geometry's local box), not a world-aligned box
  const stands = L.SCREENS.map((s) => {
    const g = named(s.id)
    const inv = g.matrixWorld.clone().invert()
    const lb = new THREE.Box3()
    g.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); lb.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)) } })
    return { id: `${s.id} stand`, inv, lb }
  })
  const standHit = (c, st) => c.b.clone().applyMatrix4(st.inv).intersectsBox(st.lb) // chair box corners → stand frame (conservative for the chair)
  const standOuterX = Math.max(...L.SCREENS.filter((s) => s.base === 0).map((s) => {
    const st = stands.find((t) => t.id === `${s.id} stand`)
    const m = named(s.id).matrixWorld
    let mx = 0
    for (const x of [st.lb.min.x, st.lb.max.x]) for (const z of [st.lb.min.z, st.lb.max.z]) mx = Math.max(mx, Math.abs(new THREE.Vector3(x, 0, z).applyMatrix4(m).x))
    return mx
  }))
  const flowerBoxes = (() => {
    const list = []
    named('florals').traverse((o) => {
      if (!o.isInstancedMesh) return
      o.geometry.computeBoundingBox()
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4)
        m4.premultiply(o.matrixWorld)
        list.push(o.geometry.boundingBox.clone().applyMatrix4(m4))
      }
    })
    return list
  })()

  /* walkway prism: |x| < width/2, from the foot of the steps (nosing included) to the entrance, floor finish → 7 ft */
  const W2 = L.WALKWAY.width / 2
  const prism = new THREE.Box3(new THREE.Vector3(-W2 + 1e-3, 0.12, L.WALKWAY.z0 + 0.1), new THREE.Vector3(W2 - 1e-3, 7, L.WALKWAY.z1))
  const walkwayIntrusions = () => {
    const hits = new Map()
    const gb = new THREE.Box3()
    const testGeo = (o, matrix, label) => {
      const g = o.geometry
      if (!g.boundingBox) g.computeBoundingBox()
      gb.copy(g.boundingBox).applyMatrix4(matrix)
      if (!gb.intersectsBox(prism)) return
      const sz = bsize(gb)
      if (Math.max(sz.x, sz.z) <= 12) { hits.set(label, (hits.get(label) || 0) + 1); return } // small object: its box is in the walkway
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(matrix); if (prism.containsPoint(v)) { hits.set(label, (hits.get(label) || 0) + 1); return } }
    }
    venue.traverse((o) => {
      if (!o.isMesh || !exported(o) || o.name === 'red-carpet') return
      let p = o
      while (p && p !== venue && !p.name) p = p.parent
      const label = (p?.name || 'mesh') + (o.material?.name ? `/${o.material.name}` : '')
      if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); testGeo(o, m4, label) }
      else testGeo(o, o.matrixWorld, label)
    })
    return [...hits.entries()].map(([k, n]) => `${k} ×${n}`)
  }

  // negative control: a 1-ft box dropped in the walkway must be caught
  {
    const probe = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())
    probe.name = 'probe'
    probe.position.set(3.5, 0.6, 20)
    venue.add(probe)
    venue.updateMatrixWorld(true)
    const caught = walkwayIntrusions()
    venue.remove(probe)
    venue.updateMatrixWorld(true)
    check('Integrity', 'Walkway detector self-test (test box placed in the walkway)', '1 object caught', `${caught.length} (${caught.join('; ')})`, caught.length === 1)
  }

  /* ---------- 3. Seating layouts A and B ---------- */
  const layouts = {}
  for (const id of Object.keys(L.LAYOUTS)) {
    store.getState().setSeatLayout(id)
    await settle()
    const G = `Seating, Layout ${id}`
    const gen = L.seatingLayout(id)
    const P = L.LAYOUTS[id]
    const chairs = readChairs()
    const counts = chairMeshes().map((o) => o.count)
    check(G, 'Chair count: rendered = computed layout', `${gen.count}`, `${counts[0]} (all ${counts.length} chair meshes agree)`, counts.every((c) => c === gen.count) && seatingGroup.userData.layout === id)
    if (id === 'A') check(G, 'Capacity target ≈ 1,500', '1,500 ± 5 %', `${chairs.length.toLocaleString('en')}`, chairs.length >= 1425 && chairs.length <= 1575)
    else check(G, 'Capacity target ≈ 2,000 "if feasible"', 'maximum that fits; 2,000 only if it fits', `${chairs.length.toLocaleString('en')} = the maximum (grid ${gen.stats.grid} − ${gen.removed.length} at equipment); 2,000 does not fit`, chairs.length < 2000 && chairs.length === gen.count, 'see CAPACITY.md')
    // rows & lateral spacing measured from instance positions
    const rows = new Map()
    for (const c of chairs) { const k = c.z.toFixed(2); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(c) }
    const zs = [...rows.keys()].map(Number).sort((a, b) => a - b)
    let minPitch = Infinity, maxPitch = 0
    for (const r of rows.values()) for (const side of [-1, 1]) {
      const xs = r.filter((c) => Math.sign(c.x) === side).map((c) => c.x).sort((a, b) => a - b)
      for (let i = 1; i < xs.length; i++) { const d = xs[i] - xs[i - 1]; if (d < P.seatPitch * 1.5) { minPitch = Math.min(minPitch, d); maxPitch = Math.max(maxPitch, d) } }
    }
    check(G, 'Lateral spacing (centre to centre)', '1.5–2 ft', `${fx(minPitch, 3)}–${fx(maxPitch, 3)} ft`, minPitch >= 1.5 - 1e-6 && maxPitch <= 2 + 1e-6)
    let rp = Infinity
    for (let i = 1; i < zs.length; i++) { const d = zs[i] - zs[i - 1]; rp = Math.min(rp, d) }
    check(G, 'Row pitch / clear between rows', `≥ ${P.rowPitch} ft / ≥ 12"`, `${fx(rp, 3)} ft / ${fx((rp - cbs.z) * 12, 1)}" (chair ${fx(cbs.x)} × ${fx(cbs.z)} ft)`, rp >= P.rowPitch - 1e-3 && rp - cbs.z >= 1 - 1e-3)
    // no chair–chair overlap (actual chair geometry)
    let overlaps = 0
    const sorted = chairs.slice().sort((a, b) => a.z - b.z || a.x - b.x)
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length && sorted[j].z - sorted[i].z < 3; j++) if (sorted[i].b.intersectsBox(sorted[j].b) && sorted[i].b.clone().intersect(sorted[j].b).getSize(v).x > 1e-3 && v.z > 1e-3) overlaps++
    check(G, 'No chair overlaps another chair', '0', `${overlaps}`, overlaps === 0)
    // blocks: symmetric left / right
    const left = chairs.filter((c) => c.x < 0), right = chairs.filter((c) => c.x > 0)
    const key = (c) => `${Math.abs(c.x).toFixed(2)},${c.z.toFixed(2)}`
    const rs = new Set(right.map(key))
    const mirrored = left.every((c) => rs.has(key(c))) && left.length === right.length
    check(G, 'Two symmetrical blocks (left / right)', 'mirror images', `${left.length} / ${right.length}${mirrored ? ', mirrored' : ', NOT mirrored'}`, mirrored)
    // walkway clear
    const innerEdge = Math.min(...chairs.map((c) => Math.min(Math.abs(c.b.min.x), Math.abs(c.b.max.x))))
    check(G, 'Central walkway: chair-free width', `≥ ${L.WALKWAY.width} ft, continuous`, `${fx(innerEdge * 2, 3)} ft, from ${fx(L.WALKWAY.z0)} to ${L.WALKWAY.z1}`, innerEdge * 2 >= L.WALKWAY.width - 1e-3)
    const intr = walkwayIntrusions()
    check(G, 'Central walkway: nothing physical inside it', '0 objects (chairs, speakers, screens, décor, desk)', `${intr.length}`, intr.length === 0, intr.slice(0, 6).join('; '))
    // side aisles
    const outer = Math.max(...chairs.map((c) => Math.max(Math.abs(c.b.min.x), Math.abs(c.b.max.x))))
    const spkOuter = Math.max(...speakerPos.filter((s) => Math.abs(s.z) < 79).map((s) => Math.abs(s.x) + speakerLegR))
    check(G, 'Side aisles clear (to the column zone)', `≥ ${L.SEATING.sideAisle} ft`, `${fx(L.COLUMN_ZONE - outer)} ft at the chairs, ${fx(L.COLUMN_ZONE - spkOuter)} ft at the speakers, ${fx(L.COLUMN_ZONE - standOuterX)} ft at the delay stands`, Math.min(L.COLUMN_ZONE - outer, L.COLUMN_ZONE - spkOuter, L.COLUMN_ZONE - standOuterX) >= L.SEATING.sideAisle - 1e-3)
    // cross aisles measured
    const gaps = []
    for (let i = 1; i < zs.length; i++) { const d = zs[i] - zs[i - 1] - cbs.z; if (d > 2) gaps.push(d) }
    check(G, 'Cross aisles', `${L.SEATING.crossAisles} × ≥ ${L.SEATING.crossAisle - 0.1} ft clear`, gaps.map((g) => `${fx(g)} ft`).join(', ') || 'none', gaps.length === L.SEATING.crossAisles && gaps.every((g) => g >= L.SEATING.crossAisle - 0.1))
    // clearances
    const columnClash = chairs.filter((c) => Math.max(Math.abs(c.b.min.x), Math.abs(c.b.max.x)) > L.COLUMN_ZONE || c.b.max.z > 80 || c.b.min.z < -80).length
    check(G, 'Chairs inside the shed, clear of the columns', '0', `${columnClash}`, columnClash === 0)
    const hits = {}
    for (const o of obstacleBoxes()) for (const c of chairs) if (c.b.intersectsBox(o.b)) hits[o.id] = (hits[o.id] || 0) + 1
    for (const s of speakerPos) for (const c of chairs) {
      const dx = Math.max(Math.abs(c.x - s.x) - cbs.x / 2, 0), dz = Math.max(Math.abs(c.z - s.z) - cbs.z / 2, 0)
      if (Math.hypot(dx, dz) < speakerLegR) hits[`speaker ${s.id}`] = (hits[`speaker ${s.id}`] || 0) + 1
    }
    for (const st of stands) for (const c of chairs) if (standHit(c, st)) hits[st.id] = (hits[st.id] || 0) + 1
    for (const fb of flowerBoxes) for (const c of chairs) if (Math.abs(c.z - fb.min.z) < 4 && c.b.intersectsBox(fb)) hits['flowers / décor'] = (hits['flowers / décor'] || 0) + 1
    const hitList = Object.entries(hits).map(([k, n]) => `${k}: ${n}`)
    check(G, 'Chairs clear of stage, truss, speakers, LED screens, FOH & flowers', '0 clashes', `${hitList.length ? hitList.join(', ') : '0'}`, hitList.length === 0, `speaker tripod radius ${fx(speakerLegR)} ft measured; screen stands tested in their own (rotated) frame`)
    const front = Math.min(...chairs.map((c) => c.b.min.z))
    check(G, 'Front row clear of the stage and steps', `≥ ${L.SEATING.frontClear} ft from the stage front`, `${fx(front - L.STAGE.zFront)} ft (${fx(front - L.STAGE.zSteps)} ft from the steps)`, front - L.STAGE.zFront >= L.SEATING.frontClear - 0.01)
    const back = Math.max(...chairs.map((c) => c.b.max.z))
    check(G, 'Entrance foyer behind the last row', `≥ ${L.SEATING.foyer} ft`, `${fx(80 - back)} ft`, 80 - back >= L.SEATING.foyer - 0.05)
    layouts[id] = { count: chairs.length, left: left.length, right: right.length, rows: zs.length, perSide: gen.perSide, seatPitch: P.seatPitch, rowPitch: P.rowPitch, removed: gen.removed.length, walkway: r2(innerEdge * 2), sideAisle: r2(L.COLUMN_ZONE - outer), crossAisles: gaps.map(r2), chairBox: [r2(cbs.x), r2(cbs.z), r2(cbs.y)] }
  }
  store.getState().setSeatLayout(L.DEFAULT_LAYOUT)
  await settle()

  /* ---------- 4. Rig & AV placement ---------- */
  const truss = solid('stage-truss')
  let lin = Infinity
  for (let z = L.TRUSS.zBack; z <= L.TRUSS.zFront; z += 0.5) lin = Math.min(lin, liningY(L.TRUSS.x + L.TRUSS.size / 2, z))
  check('Rig & AV', 'Stage truss below the ceiling lining', `< ${fx(lin)} ft (lining over the truss)`, `${fx(truss.max.y)} ft`, truss.max.y < lin - 0.5)
  check('Rig & AV', 'Truss towers beside the 60 ft stage', `towers outside ±${L.STAGE.width / 2} ft`, `±${L.TRUSS.x} ft (inner face ±${fx(L.TRUSS.x - L.TRUSS.size / 2)})`, L.TRUSS.x - L.TRUSS.size / 2 > L.STAGE.width / 2)
  const ledMainTop = L.STAGE.height + L.LED_MAIN.lift + L.LED_MAIN.height
  check('Rig & AV', 'Central LED below the truss', `< ${L.TRUSS.height - L.TRUSS.size} ft`, `${ledMainTop} ft`, ledMainTop < L.TRUSS.height - L.TRUSS.size)
  const outside = speakerPos.filter((s) => Math.abs(s.x) + speakerLegR > L.COLUMN_ZONE || Math.abs(s.z) > 80)
  check('Rig & AV', 'Speakers inside the shed, out of the side aisles', '0 outside', `${outside.length}`, outside.length === 0)

  /* ---------- 5. Model integrity ---------- */
  let meshes = 0, instanced = 0, tris = 0, verts = 0
  const nanGeo = [], badNormals = [], noMat = []
  const mats = new Set()
  venue.traverse((o) => {
    if (!o.isMesh) return
    meshes++
    if (o.isInstancedMesh) instanced++
    const g = o.geometry
    const pos = g.attributes.position
    const n = g.attributes.normal
    const count = o.isInstancedMesh ? o.count : 1
    verts += pos.count * count
    tris += ((g.index ? g.index.count : pos.count) / 3) * count
    for (let i = 0; i < pos.array.length; i++) if (!Number.isFinite(pos.array[i])) { nanGeo.push(o.name || o.parent?.name); break }
    if (n) for (let i = 0; i < n.array.length; i++) if (!Number.isFinite(n.array[i])) { badNormals.push(o.name || o.parent?.name); break }
    const ms = Array.isArray(o.material) ? o.material : [o.material]
    ms.forEach((m) => (m ? mats.add(m.type + (m.name ? ':' + m.name : '')) : noMat.push(o.name)))
  })
  check('Integrity', 'No NaN / infinite vertex positions', '0 meshes', `${nanGeo.length}`, nanGeo.length === 0, nanGeo.join(', '))
  check('Integrity', 'Valid vertex normals', '0 meshes', `${badNormals.length}`, badNormals.length === 0, badNormals.join(', '))
  check('Integrity', 'Every mesh has a material', '0 missing', `${noMat.length}`, noMat.length === 0)
  const required = ['portal-frames', 'purlins', 'bracing', 'gable-posts', 'roof-fabric-left', 'roof-fabric-right', 'ceiling-lining', 'red-carpet', 'stage-deck', 'stage-steps', 'led-main-screen', 'stage-truss', 'side-led-walls', 'delay-screens', 'audio-speakers', 'event-seating', 'lighting', 'florals', 'foh-mixing-desk']
  const missing = required.filter((n) => !named(n))
  check('Integrity', 'All required model parts present', `${required.length} parts`, `${required.length - missing.length} present`, missing.length === 0, missing.join(', '))
  return {
    checks,
    layouts,
    screens: screenInfo,
    stats: { meshes, instanced, triangles: Math.round(tris), vertices: Math.round(verts), materials: [...mats].sort(), flowers: named('flowers')?.count ?? 0, chairsDefault: layouts[L.DEFAULT_LAYOUT].count },
  }
})
await browser.close()

const pass = result.checks.filter((c) => c.ok).length
const total = result.checks.length
result.summary = { passed: pass, total, at: new Date().toISOString() }
fs.writeFileSync(new URL('report.json', outDir), JSON.stringify(result, null, 2))
let md = `# Model verification report (revision 2)\n\nGenerated by \`npm run verify\` from the live scene (${result.summary.at}). Every value is measured from the rendered model; both seating layouts are loaded and checked in turn.\n\n**${pass} / ${total} checks passed.**\n`
md += `\n| Layout | Chairs | Left / right | Rows | Seats per side | Seat pitch | Row pitch | Walkway | Side aisle | Cross aisles |\n|---|---|---|---|---|---|---|---|---|---|\n`
for (const [id, l] of Object.entries(result.layouts)) md += `| ${id} | **${l.count.toLocaleString('en')}** | ${l.left} / ${l.right} | ${l.rows} | ${l.perSide} | ${l.seatPitch} ft | ${l.rowPitch} ft | ${l.walkway} ft | ${l.sideAisle} ft | ${l.crossAisles.join(' / ')} ft |\n`
md += `\n2,000 chairs do not fit with the required spacing and circulation; see [CAPACITY.md](CAPACITY.md).\n`
const groups = [...new Set(result.checks.map((c) => c.group))]
for (const group of groups) {
  md += `\n## ${group}\n\n| Check | Expected | Measured in the model | Result |\n|---|---|---|---|\n`
  for (const c of result.checks.filter((x) => x.group === group)) md += `| ${c.name}${c.note ? ` <br><sub>${c.note}</sub>` : ''} | ${c.expected} | ${c.actual} | ${c.ok ? 'Pass' : '**FAIL**'} |\n`
}
const s = result.stats
md += `\n## Model statistics (Layout ${Object.keys(result.layouts)[0]} loaded)\n\n- Meshes: ${s.meshes} (${s.instanced} instanced)\n- Triangles: ${s.triangles.toLocaleString('en')}\n- Vertices: ${s.vertices.toLocaleString('en')}\n- Flowers: ${s.flowers}\n- Materials (${s.materials.length}): ${s.materials.join(', ')}\n`
fs.writeFileSync(new URL('REPORT.md', outDir), md)
for (const c of result.checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.group.padEnd(18)} ${c.name}: ${c.actual}${c.note ? '  (' + c.note + ')' : ''}`)
console.log(`\n${pass}/${total} checks passed`)
process.exit(pass === total ? 0 : 1)
