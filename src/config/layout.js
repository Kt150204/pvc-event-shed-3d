/* ==================================================================
   VENUE LAYOUT: single source of truth (units: FEET)

   PVC event shed with a full event set-up. Visual reference:
   reference/reference-sheet.jpg (client sheet "Red carpet / PVC shed /
   audio speaker and two LED wall").

   CONFIRMED by the client brief (ok: true):
     · PVC shed 80 ft wide × 160 ft long, height ≈ 20 ft
     · main stage 60 ft wide (revision 2; was 40 ft)
     · 2 side LED walls, 8 × 6 ft each
     · a 10 ft central walkway, entrance → stage, kept completely clear
     · seating target: Layout A ≈ 1,500 chairs, Layout B ≈ 2,000 "if feasible"
       (it is not: see seatingLayout() and verification/CAPACITY.md)
     · 6 professional speakers
     · gable (pitched) roof in white PVC fabric
   NOTE: the reference sheet itself is labelled 160 × 160 ft and
   160 × 200 ft. The brief's confirmed 80 × 160 ft is used here.

   ESTIMATED (ok: false), editable below, nothing else depends on a
   hard-coded number: roof pitch / ridge height, bay spacing, frame
   profiles, carpet size, stage depth & height, centre LED size, truss,
   LED/speaker positions, delay screens, chair footprint, row pitch,
   aisle widths, lighting.

   "Height ≈ 20 ft": the reference sheet draws this dimension beside
   the side columns, so it is modelled as the EAVE (side) height; the
   ridge rises above it at the roof pitch. If 20 ft is meant as the
   ridge height, set SHED.eaveHeight so that ridgeHeight() ≈ 20.

   Coordinate system:  X = shed width (-40 … +40)
                       Z = shed length (-80 = stage end, +80 = entrance)
                       Y = up, floor = 0
================================================================== */

/** PVC shed (aluminium clear-span portal frames + PVC fabric roof). */
export const SHED = {
  width: 80, // ✔ confirmed
  length: 160, // ✔ confirmed
  eaveHeight: 20, // ✔ confirmed (≈ 20 ft, read as eave height, see note above)
  pitchDeg: 18, // estimated, typical clear-span marquee roof pitch
  bay: 16, // estimated, frame spacing (≈ 5 m standard bay)
  colW: 0.82, // estimated, main profile depth in the frame plane (≈ 250 mm)
  colT: 0.4, // estimated, main profile width (≈ 120 mm)
  purlinsPerSlope: 3, // estimated, plus eave beam & ridge purlin
  gablePosts: 5, // estimated, intermediate posts on each gable end
  sideWalls: 'open', // 'open' (reference look: open sides, tied-back drapes) | 'closed' (PVC side walls)
  frontGable: 'open', // entrance end: 'open' below the eave | 'closed'
  liningDrop: 1.4, // estimated, interior pleated ceiling lining below the roof fabric
}
export const SHED_HALF_W = SHED.width / 2
export const SHED_HALF_L = SHED.length / 2
export const PITCH = (SHED.pitchDeg * Math.PI) / 180
/** Ridge height follows from the eave height and the pitch. */
export const ridgeHeight = () => SHED.eaveHeight + SHED_HALF_W * Math.tan(PITCH)
/** Height of the underside of the roof at a given x. */
export const roofY = (x) => SHED.eaveHeight + (SHED_HALF_W - Math.min(Math.abs(x), SHED_HALF_W)) * Math.tan(PITCH)
export const BAYS = Math.max(1, Math.round(SHED.length / SHED.bay))
/** Frame spacing (centre to centre). The end frames sit inside the footprint, so their outer faces are exactly on the 160-ft line. */
export const BAY = (SHED.length - SHED.colT) / BAYS
/** Z of every portal frame (BAYS + 1 frames). */
export const FRAME_Z = Array.from({ length: BAYS + 1 }, (_, i) => -SHED_HALF_L + SHED.colT / 2 + i * BAY)

/** Red carpet: must fit inside the 80 × 160 footprint. Size NOT yet confirmed, adjustable. */
export const CARPET = { width: 80, length: 160, x: 0, z: 0, ok: false }
// guard: the carpet can never leave the footprint
CARPET.width = Math.min(CARPET.width, SHED.width)
CARPET.length = Math.min(CARPET.length, SHED.length)

/** Main stage: 60 ft wide (confirmed, revision 2); depth / height estimated. Back edge `back` ft in from the stage-end wall. */
export const STAGE = { width: 60, depth: 24, height: 4, back: 4, stepsWidth: 12, risers: 5 }
STAGE.zBack = -SHED_HALF_L + STAGE.back
STAGE.zFront = STAGE.zBack + STAGE.depth
STAGE.tread = 1.1
STAGE.zSteps = STAGE.zFront + (STAGE.risers - 1) * STAGE.tread // foot of the steps (4 treads below the deck)

/** Central LED screen on the stage (size not given in the brief, estimated: ≈ 2/3 of the 60 ft stage). */
export const LED_MAIN = { width: 40, height: 10, lift: 3, setback: 3 } // lift = bottom edge above the stage deck

/* LED screens stand on GROUND-SUPPORT goal-post stands (nothing hangs from the PVC shed: its aluminium
   frame is not rated for rigging point loads without an engineer's sign-off). Each stand = two 12" box-truss
   towers on ballasted steel base plates, a lower truss beam the LED cabinet sits on, a top tie beam and rear
   stabiliser legs. Local frame: screen faces +Z; footprint below is measured from the stand centre. */
export const STAND = { tower: 1.0, plate: 2.6, gap: 0.15, brace: 2.4, pad: 0.3, setback: 0.3 }
/** Plan footprint of a stand in its own frame (x across the screen, z toward the audience). */
export const standFootprint = (width) => {
  const tx = width / 2 + STAND.gap + STAND.tower / 2 // tower centre
  return { tx, x0: -(tx + STAND.plate / 2), x1: tx + STAND.plate / 2, z0: -STAND.setback - STAND.brace - STAND.pad, z1: -STAND.setback + STAND.plate / 2 }
}

/* Side LED walls: 2 × (8 × 6 ft) confirmed. On ground-support stands on the front wings of the 60 ft stage deck,
   either side of the central LED, turned inward toward the audience. Bottom edge 9.5 ft above the floor (5.5 ft
   above the deck) so the stage-front flowers and urns never cover it. */
export const LED_SIDE = { width: 8, height: 6, bottom: 9.5, x: 23.3, z: STAGE.zFront - 6.5, rotY: 0.35, base: STAGE.height }
export const LED_SIDES = [
  { id: 'ledLeft', x: -LED_SIDE.x, z: LED_SIDE.z, rotY: LED_SIDE.rotY },
  { id: 'ledRight', x: LED_SIDE.x, z: LED_SIDE.z, rotY: -LED_SIDE.rotY },
]
/* Delay (repeater) screens: NOT in the brief, added at the client's request so the rear half of the audience can
   watch the stage. Same 8 × 6 ft LED module on the same ground-support stand, standing on the floor in a cut-out at
   the outer edge of each seating block, between the two cross aisles, facing the rear of the hall and turned inward.
   The stand keeps the full side aisle clear; the engine removes only the chairs it occupies.
   Size, position and angle estimated, editable here. */
export const LED_DELAY = { width: 8, height: 6, bottom: 7.5, x: 27.7, z: 13, rotY: 0.3, base: 0 }
export const LED_DELAYS = [
  { id: 'delayLeft', x: -LED_DELAY.x, z: LED_DELAY.z, rotY: LED_DELAY.rotY },
  { id: 'delayRight', x: LED_DELAY.x, z: LED_DELAY.z, rotY: -LED_DELAY.rotY },
]
/** Every LED screen on a stand (side + delay), with its own size and base level (floor or deck). */
export const SCREENS = [
  ...LED_SIDES.map((s) => ({ ...s, kind: 'side', width: LED_SIDE.width, height: LED_SIDE.height, bottom: LED_SIDE.bottom, base: LED_SIDE.base })),
  ...LED_DELAYS.map((s) => ({ ...s, kind: 'delay', width: LED_DELAY.width, height: LED_DELAY.height, bottom: LED_DELAY.bottom, base: LED_DELAY.base })),
]

/** Stage lighting truss: 4-tower ground support with the towers on the floor beside the 60 ft stage (estimated).
 *  Height kept below the pleated ceiling lining (≈ 20.9 ft at x = 32, mid-bay). */
export const TRUSS = { height: 19, x: 32, zBack: STAGE.zBack + 1, zFront: STAGE.zFront - 1, size: 1.4 }

/** Six professional speakers (confirmed count) on tripod stands; positions estimated. rotY 0 = facing +Z (audience).
 *  Mains flank the stage front; the side-fill and delay pairs stand in cut-outs at the outer edge of each seating
 *  block, just behind a cross aisle, so they are reachable from the side aisle and the cross aisle. */
export const SPEAKERS = [
  { id: 'mainL', role: 'Main left', x: -32.5, z: STAGE.zFront + 2.8, rotY: 0.25 },
  { id: 'mainR', role: 'Main right', x: 32.5, z: STAGE.zFront + 2.8, rotY: -0.25 },
  { id: 'fillL', role: 'Side fill left', x: -32.6, z: -2.6, rotY: 0.12 },
  { id: 'fillR', role: 'Side fill right', x: 32.6, z: -2.6, rotY: -0.12 },
  { id: 'delayL', role: 'Delay left', x: -32.6, z: 37, rotY: 0.08 },
  { id: 'delayR', role: 'Delay right', x: 32.6, z: 37, rotY: -0.08 },
]
export const SPEAKER = { w: 1.6, h: 2.6, d: 1.5, top: 9.2, legR: 1.75 } // ≈ 15" two-way cabinet; `top` = cabinet top above floor; tripod leg radius

/** Front-of-house mixing position in the entrance foyer, clear of the walkway and the seating (estimated). */
export const FOH = { x: -16, z: 74.5, width: 8, depth: 5 }

/** Entrance (open gable end, +Z). */
export const ENTRANCE = { z: SHED_HALF_L, opening: 26 }

/* ==================================================================
   SEATING ENGINE (revision 2)
   Chairs are not duplicated to a target: each layout is computed from
   the floor that is actually usable after the stage, the walkway, the
   column zone, the side aisles, the cross aisles, the entrance foyer
   and the clear zones round the equipment. See verification/CAPACITY.md.
================================================================== */
/** Event chair footprint: compact banquet chair with a fitted cover (estimated 17.5" wide × 18" deep). */
export const CHAIR = { w: 1.46, d: 1.5, h: 3.1 }
/** Central walkway: continuous and centred, from the entrance to the foot of the stage steps. */
export const WALKWAY = { width: 10, z0: STAGE.zSteps, z1: SHED_HALF_L }
/** Inner face of the column zone (column wraps, uplighters, tied-back drapes); the side aisle starts here. */
export const COLUMN_ZONE = SHED_HALF_W - SHED.colW / 2 - 1.5
/** Circulation rules shared by every layout. */
export const SEATING = {
  frontClear: 8, // stage front → front edge of the first row (front cross aisle, the steps land in it)
  foyer: 10, // entrance foyer behind the last row (FOH desk, entry and exit)
  sideAisle: 3.5, // minimum clear between the outer chair and the column zone
  crossAisles: 2, // cross aisles splitting each block into three
  crossAisle: 4, // clear width of each cross aisle (back of one chair to the front of the next)
  equipClear: 0.4, // service clearance round tripods, truss bases and the FOH desk
}
/** Two configurable layouts. Seat pitch = lateral centre-to-centre (target 1.5–2 ft); row pitch = back-to-back. */
export const LAYOUTS = {
  A: { id: 'A', name: 'Layout A', label: 'A · ≈ 1,500', target: 1500, seatPitch: 1.55, rowPitch: 2.6, note: 'Standard: 1.55 ft seat pitch, 2.6 ft rows (≈ 13" clear between rows).' },
  B: { id: 'B', name: 'Layout B', label: 'B · maximum', target: 2000, seatPitch: 1.5, rowPitch: 2.5, note: 'Maximum: 1.5 ft seat pitch, 2.5 ft rows (12" clear between rows). 2,000 does not fit, see the capacity report.' },
}
export const DEFAULT_LAYOUT = 'A'

/** Plan footprints of everything on the floor that chairs must keep clear of (inflated by `equipClear`). */
export function floorObstacles() {
  const c = SEATING.equipClear
  const T = TRUSS.size / 2 + 1.6 // truss base plates are 3.2 ft square
  return [
    { id: 'stage', kind: 'rect', x0: -STAGE.width / 2 - c, x1: STAGE.width / 2 + c, z0: STAGE.zBack, z1: STAGE.zFront + c },
    { id: 'steps', kind: 'rect', x0: -STAGE.stepsWidth / 2 - c, x1: STAGE.stepsWidth / 2 + c, z0: STAGE.zFront, z1: STAGE.zSteps + c },
    ...[-1, 1].flatMap((sx) => [TRUSS.zBack, TRUSS.zFront].map((z) => ({ id: `truss${sx < 0 ? 'L' : 'R'}${z === TRUSS.zBack ? 'back' : 'front'}`, kind: 'rect', x0: sx * TRUSS.x - T - c, x1: sx * TRUSS.x + T + c, z0: z - T - c, z1: z + T + c }))),
    ...SPEAKERS.map((s) => ({ id: s.id, kind: 'circle', x: s.x, z: s.z, r: SPEAKER.legR + c })),
    { id: 'foh', kind: 'rect', x0: FOH.x - FOH.width / 2 - c, x1: FOH.x + FOH.width / 2 + c, z0: FOH.z - FOH.depth / 2 - c, z1: FOH.z + FOH.depth / 2 + c },
    ...SCREENS.filter((s) => s.base === 0).map((s) => {
      const f = standFootprint(s.width)
      return { id: `${s.id} stand`, kind: 'obb', x: s.x, z: s.z, rotY: s.rotY, x0: f.x0 - c, x1: f.x1 + c, z0: f.z0 - c, z1: f.z1 + c }
    }),
  ]
}
/** World corners of an oriented footprint (same rotation convention as three.js rotation.y). */
export function obbCorners(o) {
  const c = Math.cos(o.rotY), s = Math.sin(o.rotY)
  return [[o.x0, o.z0], [o.x1, o.z0], [o.x1, o.z1], [o.x0, o.z1]].map(([lx, lz]) => [o.x + lx * c + lz * s, o.z - lx * s + lz * c])
}
/* separating-axis test: axis-aligned rectangle vs convex quad */
function rectHitsQuad(x0, x1, z0, z1, q) {
  const rect = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
  const axes = [[1, 0], [0, 1]]
  for (let i = 0; i < 2; i++) { const [a, b] = q[i], [c2, d] = q[i + 1]; axes.push([-(d - b), c2 - a]) }
  for (const [ax, az] of axes) {
    const pr = rect.map(([x, z]) => x * ax + z * az), pq = q.map(([x, z]) => x * ax + z * az)
    if (Math.max(...pr) <= Math.min(...pq) || Math.max(...pq) <= Math.min(...pr)) return false
  }
  return true
}
/** Does a chair footprint (axis-aligned, centre x/z) overlap an obstacle? */
export function chairHits(x, z, o) {
  const hw = CHAIR.w / 2, hd = CHAIR.d / 2
  if (o.kind === 'rect') return x + hw > o.x0 && x - hw < o.x1 && z + hd > o.z0 && z - hd < o.z1
  if (o.kind === 'obb') return rectHitsQuad(x - hw, x + hw, z - hd, z + hd, obbCorners(o))
  const dx = Math.max(Math.abs(x - o.x) - hw, 0), dz = Math.max(Math.abs(z - o.z) - hd, 0)
  return Math.hypot(dx, dz) < o.r
}

const layoutCache = new Map()
/**
 * Computes a seating layout from the usable floor.
 * Returns { items (chairs, facing the stage), count, left, right, perSide, xs, rows, crossAisles, removed, stats }.
 */
export function seatingLayout(id = DEFAULT_LAYOUT) {
  if (!layoutCache.has(id)) layoutCache.set(id, computeSeating(LAYOUTS[id]))
  return layoutCache.get(id)
}
/** The seating engine itself; `S` and `walkway` can be overridden for what-if studies (scripts/capacity.mjs). */
export function computeSeating(P, S = SEATING, { walkway = WALKWAY.width, obstacles = floorObstacles() } = {}) {
  const id = P.id
  // lateral: inner chair edge on the walkway line, outer chair edge no closer than the side aisle
  const xIn = walkway / 2 + CHAIR.w / 2
  const xOutMax = COLUMN_ZONE - S.sideAisle - CHAIR.w / 2
  const perSide = Math.floor((xOutMax - xIn) / P.seatPitch + 1e-9) + 1
  const xs = Array.from({ length: perSide }, (_, i) => +(xIn + i * P.seatPitch).toFixed(4))
  // depth: first row after the front cross aisle, last row before the entrance foyer
  const zStart = STAGE.zFront + S.frontClear // front edge of the first row
  const zEnd = SHED_HALF_L - S.foyer // back edge of the last row
  const gap = P.rowPitch - CHAIR.d // clear between consecutive rows
  const extra = S.crossAisle - gap // added depth where a cross aisle replaces a normal row gap
  const nRows = Math.floor((zEnd - zStart - CHAIR.d - S.crossAisles * extra) / P.rowPitch + 1e-9) + 1
  const breaks = Array.from({ length: S.crossAisles }, (_, j) => Math.round((nRows * (j + 1)) / (S.crossAisles + 1)))
  const rows = []
  for (let i = 0; i < nRows; i++) rows.push(+(zStart + CHAIR.d / 2 + i * P.rowPitch + extra * breaks.filter((b) => i >= b).length).toFixed(4))
  const crossAisles = breaks.map((b) => ({ z0: rows[b - 1] + CHAIR.d / 2, z1: rows[b] - CHAIR.d / 2 }))
  // place, then remove every chair that would touch equipment
  const items = [], removed = []
  let left = 0, right = 0
  const perRow = rows.map(() => 0)
  rows.forEach((z, r) => {
    for (const side of [-1, 1])
      for (let k = 0; k < xs.length; k++) {
        const x = side * xs[k]
        const hit = obstacles.find((o) => chairHits(x, z, o))
        if (hit) { removed.push({ x, z, by: hit.id }); continue }
        items.push({ p: [x, 0, z], ry: Math.PI, row: r, side, col: k })
        perRow[r]++
        side < 0 ? left++ : right++
      }
  })
  const full = rows.length * perSide * 2
  return {
    id, ...P, items, count: items.length, left, right, perSide, xs, rows, perRow, crossAisles, removed,
    stats: {
      seatPitch: P.seatPitch, rowPitch: P.rowPitch, rowClear: gap, rows: rows.length, perRowFull: perSide * 2, grid: full,
      walkway: 2 * (xs[0] - CHAIR.w / 2), sideAisle: COLUMN_ZONE - (xs.at(-1) + CHAIR.w / 2),
      firstRowFront: rows[0] - CHAIR.d / 2, lastRowBack: rows.at(-1) + CHAIR.d / 2, zStart, zEnd,
      blockWidth: xs.at(-1) - xs[0] + CHAIR.w, blockDepth: rows.at(-1) - rows[0] + CHAIR.d,
    },
  }
}

/* ---------------- Sections (tap targets, info panel, camera) ----------------
   view: target [x,y,z], az (0 = camera on +Z looking toward -Z), polar (from vertical),
   radius (region to frame, ft), or pos [x,y,z] for a fixed camera position.
   y0 / height: vertical extent of the tap box.                                  */
const ft = (v) => `${Math.round(v * 10) / 10} ft`
export const SECTIONS = [
  {
    id: 'shed',
    name: 'PVC Shed & Structure',
    short: 'PVC Shed',
    center: [0, 0], size: [SHED.width, SHED.length], y0: SHED.eaveHeight - 1, height: ridgeHeight() - SHED.eaveHeight + 2,
    desc: `An ${SHED.width} × ${SHED.length} ft clear-span event shed: ${BAYS + 1} aluminium portal frames at ${ft(BAY)} centres carry a pitched (gable) roof of white PVC fabric with no internal columns. Eave beams, a ridge purlin and ${SHED.purlinsPerSlope} purlins per slope tie the frames together, with steel cable cross-bracing in the end bays. Gable posts close the stage end with a PVC wall; the entrance end is open below the eave. Each column stands on a steel base plate and is wrapped in white fabric with a warm uplighter.`,
    dims: [
      { k: 'Footprint', v: `${SHED.width} × ${SHED.length} ft`, ok: true },
      { k: 'Height', v: `≈ ${SHED.eaveHeight} ft (eave)`, ok: true },
      { k: 'Ridge height', v: `≈ ${ft(ridgeHeight())} (${SHED.pitchDeg}° pitch)`, ok: false },
      { k: 'Frames', v: `${BAYS + 1} at ${ft(BAY)} bays`, ok: false },
      { k: 'Main profile', v: '≈ 250 × 120 mm aluminium', ok: false },
    ],
    view: { target: [0, 12, 0], az: 0.72, polar: 1.12, radius: 104, azPortrait: 0.4, radiusPortrait: 92 },
  },
  {
    id: 'stage',
    name: 'Main Stage',
    short: 'Stage',
    center: [0, (STAGE.zBack + STAGE.zSteps) / 2], size: [STAGE.width + 4, STAGE.zSteps - STAGE.zBack + 2], height: TRUSS.height + 1,
    desc: `A ${STAGE.width} ft raised stage across the far end of the shed, centred on the walkway, decked in red carpet with a black velvet skirt and a gold edge trim. Central steps lead up from the walkway. The stage carries the central LED screen, with black masking behind it and pleated white drapes on either side. Banks of fresh flowers in red, yellow and white line the stage front, with flower urns on the front corners of the deck.`,
    dims: [
      { k: 'Stage width', v: `${STAGE.width} ft`, ok: true },
      { k: 'Stage depth', v: `≈ ${STAGE.depth} ft`, ok: false },
      { k: 'Stage height', v: `≈ ${STAGE.height} ft (${STAGE.risers} steps)`, ok: false },
      { k: 'Central steps', v: `≈ ${STAGE.stepsWidth} ft wide`, ok: false },
    ],
    view: { pos: [0, 13, 2], target: [0, 9, STAGE.zBack + 6], posPortrait: [0, 13, 30] },
  },
  {
    id: 'led',
    name: 'Central LED Screen & Light Truss',
    short: 'LED & Truss',
    center: [0, STAGE.zBack + LED_MAIN.setback], size: [TRUSS.x * 2 + 2, 6], height: TRUSS.height + 1,
    desc: `The central LED screen spans two-thirds of the ${STAGE.width} ft stage, framed by a four-tower aluminium box truss whose towers stand on the floor beside the stage. The top grid carries moving-head lights and LED wash fixtures facing the stage and the audience, as in the reference.`,
    dims: [
      { k: 'Central LED', v: `≈ ${LED_MAIN.width} × ${LED_MAIN.height} ft`, ok: false },
      { k: 'LED bottom', v: `≈ ${LED_MAIN.lift} ft above the deck`, ok: false },
      { k: 'Truss', v: `≈ ${Math.round(TRUSS.x * 2 + TRUSS.size)} × ${Math.round(TRUSS.zFront - TRUSS.zBack + TRUSS.size)} ft, ${TRUSS.height} ft high`, ok: false },
      { k: 'Fixtures', v: '12 moving heads · 10 LED wash', ok: false },
    ],
    view: { pos: [0, 9, -18], target: [0, 12, STAGE.zBack], posPortrait: [0, 9, 8] },
  },
  ...LED_SIDES.map((w, i) => ({
    id: w.id,
    name: `Side LED Wall (${i ? 'Right' : 'Left'})`,
    short: i ? 'LED Right' : 'LED Left',
    center: [w.x, w.z], size: [11, 6], y0: LED_SIDE.base, height: LED_SIDE.bottom + LED_SIDE.height + 1 - LED_SIDE.base,
    desc: `One of the two ${LED_SIDE.width} × ${LED_SIDE.height} ft side LED walls ("for public vision" in the reference), on the ${i ? 'right' : 'left'} front wing of the stage and turned inward toward the audience. It carries the live camera feed of the stage. It stands on a ground-support truss stand (two box-truss towers on ballasted base plates, rear stabilisers) on the stage deck, with its bottom edge ${LED_SIDE.bottom} ft above the floor so the flowers at the stage front never hide it.`,
    dims: [
      { k: 'LED wall', v: `${LED_SIDE.width} × ${LED_SIDE.height} ft`, ok: true },
      { k: 'Bottom edge', v: `≈ ${LED_SIDE.bottom} ft above floor`, ok: false },
      { k: 'Support', v: 'ground-support truss stand on the stage wing', ok: false },
      { k: 'Angle', v: `${Math.round((LED_SIDE.rotY * 180) / Math.PI)}° inward`, ok: false },
    ],
    view: { pos: [w.x * 0.3, 8, w.z + 30], target: [w.x, LED_SIDE.bottom + 2, w.z] },
  })),
  ...LED_DELAYS.map((w, i) => ({
    id: w.id,
    name: `Delay Screen (${i ? 'Right' : 'Left'})`,
    short: i ? 'Delay R' : 'Delay L',
    center: [w.x, w.z], size: [13, 6], height: LED_DELAY.bottom + LED_DELAY.height + 1,
    desc: `A delay (repeater) screen halfway down the hall, so guests in the rear rows can follow the stage up close. It shows the same live camera feed as the side walls, faces the rear of the hall and is turned ${Math.round((LED_DELAY.rotY * 180) / Math.PI)}° inward toward the centre. It stands on the floor on a ground-support truss stand (two towers on ballasted steel base plates, rear stabiliser legs) in a cut-out at the outer edge of the seating block, so the side aisle stays fully clear. The screen's bottom edge is ${LED_DELAY.bottom} ft up, above the heads of the guests seated behind.`,
    dims: [
      { k: 'Delay screen', v: `≈ ${LED_DELAY.width} × ${LED_DELAY.height} ft`, ok: false },
      { k: 'Bottom edge', v: `≈ ${LED_DELAY.bottom} ft above floor`, ok: false },
      { k: 'Support', v: 'ground-support truss stand on the floor', ok: false },
      { k: 'Position', v: `${Math.round(w.z - STAGE.zFront)} ft from the stage, ${Math.round((LED_DELAY.rotY * 180) / Math.PI)}° inward`, ok: false },
    ],
    view: { pos: [w.x * 0.3, 7, w.z + 30], target: [w.x, LED_DELAY.bottom + 2, w.z] },
  })),
  {
    id: 'audio',
    name: 'Audio System: 6 Speakers',
    short: 'Audio',
    center: [0, 0], size: [SHED.width - 2, 108], height: 11,
    desc: 'Six professional two-way speakers on tripod stands: a main left/right pair flanking the stage front, a side-fill pair and a delay pair at the outer edge of the seating blocks, each in a small cut-out just behind a cross aisle so the crew can reach it from the side aisle. The mixing desk (front of house) sits in the entrance foyer, clear of the walkway.',
    dims: [
      { k: 'Speakers', v: '6', ok: true },
      { k: 'Layout', v: '2 main · 2 side fill · 2 delay', ok: false },
      { k: 'Cabinet', v: `≈ ${SPEAKER.w} × ${SPEAKER.h} ft, top at ${SPEAKER.top} ft`, ok: false },
      { k: 'Mixing desk', v: `≈ ${FOH.width} × ${FOH.depth} ft, in the foyer`, ok: false },
    ],
    view: { pos: [-30, 15, 58], target: [0, 5, -30] },
  },
  {
    id: 'seating',
    name: 'Event Seating',
    short: 'Seating',
    center: [0, (STAGE.zFront + SEATING.frontClear + SHED_HALF_L - SEATING.foyer) / 2], size: [COLUMN_ZONE * 2, SHED_HALF_L - SEATING.foyer - STAGE.zFront - SEATING.frontClear], height: 4,
    desc: 'White-covered banquet chairs facing the stage in two symmetrical blocks, left and right of the 10 ft central walkway. Each block runs from the walkway to a side aisle along the columns and is split by two cross aisles. Chairs are left out round the speakers and the delay-screen stands so they can be serviced. Switch between Layout A and Layout B with the seating toggle.',
    dims: [{ k: 'Chairs', v: '', ok: false }],
    dimsFor: (id) => {
      const s = seatingLayout(id)
      return [
        { k: 'Chairs', v: `${s.count.toLocaleString('en')} (${s.name})`, ok: false },
        { k: 'Left / right block', v: `${s.left} / ${s.right}`, ok: false },
        { k: 'Rows', v: `${s.rows.length} × up to ${s.perSide} per side`, ok: false },
        { k: 'Seat pitch (lateral)', v: `${s.seatPitch} ft centre to centre`, ok: false },
        { k: 'Row pitch', v: `${s.rowPitch} ft (${Math.round(s.stats.rowClear * 12)}" clear)`, ok: false },
        { k: 'Walkway / side aisles', v: `${ft(s.stats.walkway)} / ${ft(s.stats.sideAisle)}`, ok: false },
        { k: 'Cross aisles', v: `${SEATING.crossAisles} × ${SEATING.crossAisle} ft`, ok: false },
      ]
    },
    view: { pos: [34, 16, 66], target: [0, 1, 4] },
  },
  {
    id: 'walkway',
    name: 'Central Walkway',
    short: 'Walkway',
    center: [0, (WALKWAY.z0 + WALKWAY.z1) / 2], size: [WALKWAY.width, WALKWAY.z1 - WALKWAY.z0], height: 0.4,
    desc: `A continuous ${WALKWAY.width} ft walkway down the centre of the hall, from the entrance straight to the stage steps. Nothing stands in it: no chairs, speakers, screens, décor or desks.`,
    dims: [
      { k: 'Clear width', v: `${WALKWAY.width} ft`, ok: true },
      { k: 'Length', v: `≈ ${ft(WALKWAY.z1 - WALKWAY.z0)} (entrance → stage steps)`, ok: false },
    ],
    view: { pos: [0, 7, 79], target: [0, 4, -30] },
  },
  {
    id: 'carpet',
    name: 'Red Carpet Flooring',
    short: 'Carpet',
    center: [CARPET.x, CARPET.z], size: [CARPET.width, CARPET.length], height: 0.6,
    desc: `Wall-to-wall red carpet across the shed floor, laid in 12 ft rolls with taped seams. Its size can still change: it is kept within the ${SHED.width} × ${SHED.length} ft footprint.`,
    dims: [
      { k: 'Carpet', v: `${CARPET.width} × ${CARPET.length} ft (adjustable)`, ok: false },
      { k: 'Fits within footprint', v: `${SHED.width} × ${SHED.length} ft`, ok: true },
    ],
    view: { target: [0, 0, 0], az: Math.PI / 2, polar: 0.0001, radius: 88, roofOff: true },
  },
  {
    id: 'lighting',
    name: 'Ceiling Lining & Lighting',
    short: 'Lighting',
    center: [0, 20], size: [SHED.width - 6, 60], y0: 14, height: 8,
    desc: 'Inside, the roof is lined with pleated white fabric. Warm bell pendants hang along the ridge and globe pendants along each slope. Every column carries a fabric wrap and an uplighter, and white drapes are tied back between the columns.',
    dims: [
      { k: 'Ridge pendants', v: `${BAYS}`, ok: false },
      { k: 'Slope pendants', v: `${BAYS * 2}`, ok: false },
      { k: 'Column uplighters', v: `${(BAYS + 1) * 2}`, ok: false },
    ],
    view: { pos: [0, 5.5, 74], target: [0, 16, -20] },
  },
  {
    id: 'entrance',
    name: 'Entrance',
    short: 'Entrance',
    center: [0, SHED_HALF_L], size: [ENTRANCE.opening, 6], height: SHED.eaveHeight,
    desc: 'The open gable end of the shed is the guest entrance, with tall flower urns on either side and white drapes tied back to the gable posts. The red carpet runs straight up the centre aisle to the stage.',
    dims: [
      { k: 'Gable opening', v: `${SHED.width} ft (open below the eave)`, ok: false },
      { k: 'Eave height', v: `≈ ${SHED.eaveHeight} ft`, ok: true },
    ],
    view: { pos: [14, 8, 128], target: [0, 9, SHED_HALF_L] },
  },
]
export const SECTION_BY_ID = Object.fromEntries(SECTIONS.map((s) => [s.id, s]))

/* ---------------- Preset camera views ---------------- */
export const VIEWS = {
  aerial: { target: [0, 8, 0], az: 0.62, polar: 1.08, radius: 112, azPortrait: 0.42, radiusPortrait: 100 },
  top: { target: [0, 0, 0], az: Math.PI / 2, polar: 0.0001, radius: 92, azPortrait: 0, radiusPortrait: 88 },
  front: { target: [0, 13, 0], az: 0, polar: 1.42, radius: 96, radiusPortrait: 110 },
  side: { target: [0, 12, 0], az: Math.PI / 2, polar: 1.4, radius: 96, radiusPortrait: 110 },
  inside: { pos: [0, 10.5, 79], target: [0, 7, -40] },
  intro: { target: [0, 6, 0], az: 0.9, polar: 1.05, radius: 120, azPortrait: 0.5, radiusPortrait: 100 },
}
/** Ground-level walkthrough start: at the entrance, looking up the centre aisle to the stage. */
export const WALK_START = { pos: [0, 5.5, 76], look: [0, 7, -40] }
export const EYE = 5.5
/** Walkthrough limits (inside the shed, plus the lawn in front of the entrance). */
export const WALK_BOUNDS = { x0: -SHED_HALF_W + 1.5, x1: SHED_HALF_W - 1.5, z0: STAGE.zSteps + 1, z1: SHED_HALF_L + 40 }
