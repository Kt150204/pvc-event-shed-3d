import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import { useStore } from '../store'
import { CARPET, COLUMN_ZONE, TRUSS, LED_DELAY, LED_DELAYS, LED_MAIN, LED_SIDE, LED_SIDES, SECTIONS, SECTION_BY_ID, SHED, SHED_HALF_L, SHED_HALF_W, STAGE, WALKWAY, ridgeHeight, seatingLayout } from '../config/layout'

/* ---------------- Dimension line with label ---------------- */
function Dim({ a, b, label, ok, tick = [0, 0, 1] }) {
  const color = ok ? '#f3d27a' : '#ffffff'
  const t = tick.map((v) => v * 0.8)
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.4, (a[2] + b[2]) / 2]
  return (
    <group userData={{ noExport: true }}>
      <Line points={[a, b]} color={color} lineWidth={2.2} dashed={!ok} dashSize={1} gapSize={0.6} depthTest={false} renderOrder={10} />
      <Line points={[[a[0] - t[0], a[1] - t[1], a[2] - t[2]], [a[0] + t[0], a[1] + t[1], a[2] + t[2]]]} color={color} lineWidth={2.2} depthTest={false} />
      <Line points={[[b[0] - t[0], b[1] - t[1], b[2] - t[2]], [b[0] + t[0], b[1] + t[1], b[2] + t[2]]]} color={color} lineWidth={2.2} depthTest={false} />
      <Html position={mid} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className={'dim-tag' + (ok ? ' ok' : '')}>{label}</div>
      </Html>
    </group>
  )
}

const LABEL_Y = { shed: 36, stage: 23, led: 19, ledLeft: 18.5, ledRight: 18.5, delayLeft: 18.5, delayRight: 18.5, audio: 11, seating: 7, walkway: 1.2, carpet: 1.5, lighting: 18, entrance: 22 }

export function Labels() {
  const labels = useStore((s) => s.labels)
  const select = useStore((s) => s.select)
  const seatLayout = useStore((s) => s.seatLayout)
  if (!labels) return null
  const lay = seatingLayout(seatLayout)
  const blockX = (lay.xs[0] + lay.xs.at(-1)) / 2
  const W = SHED_HALF_W, L = SHED_HALF_L
  const zf = STAGE.zFront
  return (
    <group name="labels" userData={{ noExport: true }}>
      {/* confirmed */}
      <Dim a={[-W, 0.6, L + 6]} b={[W, 0.6, L + 6]} label={`${SHED.width} ft · shed width`} ok />
      <Dim a={[W + 6, 0.6, -L]} b={[W + 6, 0.6, L]} label={`${SHED.length} ft · shed length`} ok tick={[1, 0, 0]} />
      <Dim a={[W + 3, 0, L + 3]} b={[W + 3, SHED.eaveHeight, L + 3]} label={`${SHED.eaveHeight} ft · eave height`} ok tick={[1, 0, 0]} />
      <Dim a={[STAGE.width / 2 + 0.8, 0, zf + 0.5]} b={[STAGE.width / 2 + 0.8, STAGE.height, zf + 0.5]} label={`${STAGE.height} ft · stage height`} ok tick={[1, 0, 0]} />
      <Dim a={[-TRUSS.x - 2, 0, TRUSS.zFront + 2.5]} b={[-TRUSS.x - 2, TRUSS.height, TRUSS.zFront + 2.5]} label={`${TRUSS.height} ft · truss`} ok tick={[1, 0, 0]} />
      <Dim a={[-STAGE.width / 2, STAGE.height + 0.4, zf + 6]} b={[STAGE.width / 2, STAGE.height + 0.4, zf + 6]} label={`${STAGE.width} ft · stage`} ok />
      {LED_SIDES.map((w) => (
        <Dim key={w.id} a={[w.x, LED_SIDE.bottom, w.z + 2]} b={[w.x, LED_SIDE.bottom + LED_SIDE.height, w.z + 2]} label={`${LED_SIDE.width} × ${LED_SIDE.height} ft LED`} ok tick={[1, 0, 0]} />
      ))}
      <Dim a={[-WALKWAY.width / 2, 0.5, 56]} b={[WALKWAY.width / 2, 0.5, 56]} label={`${WALKWAY.width} ft walkway · clear`} ok />
      {/* seating blocks (computed layout) */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Dim a={[sx * (lay.xs[0] - 0.73), 0.5, lay.stats.firstRowFront - 1.5]} b={[sx * (lay.xs.at(-1) + 0.73), 0.5, lay.stats.firstRowFront - 1.5]} label={`${lay.perSide} seats × ${lay.seatPitch} ft`} />
          <Dim a={[sx * (lay.xs.at(-1) + 0.73), 0.5, 66]} b={[sx * COLUMN_ZONE, 0.5, 66]} label={`side aisle ${lay.stats.sideAisle.toFixed(1)} ft`} />
          <Html position={[sx * blockX, 6, 20]} center zIndexRange={[25, 0]} style={{ pointerEvents: 'none' }}>
            <div className="block-tag">
              <b>{sx < 0 ? 'Left' : 'Right'} block</b>
              <span>{(sx < 0 ? lay.left : lay.right).toLocaleString('en')} chairs</span>
            </div>
          </Html>
        </group>
      ))}
      {lay.crossAisles.map((c, i) => (
        <Dim key={i} a={[-COLUMN_ZONE + 1, 0.5, c.z0]} b={[-COLUMN_ZONE + 1, 0.5, c.z1]} label={`cross aisle ${(c.z1 - c.z0).toFixed(1)} ft`} tick={[1, 0, 0]} />
      ))}
      <Html position={[0, 9, 40]} center zIndexRange={[25, 0]} style={{ pointerEvents: 'none' }}>
        <div className="block-tag total">
          <b>{lay.name}</b>
          <span>{lay.count.toLocaleString('en')} chairs · {lay.rows.length} rows</span>
        </div>
      </Html>
      {LED_DELAYS.map((w) => (
        <Dim key={w.id} a={[w.x, LED_DELAY.bottom, w.z + 2]} b={[w.x, LED_DELAY.bottom + LED_DELAY.height, w.z + 2]} label={`≈ ${LED_DELAY.width} × ${LED_DELAY.height} ft delay`} tick={[1, 0, 0]} />
      ))}
      {/* estimated */}
      <Dim a={[0, 0, L + 3]} b={[0, ridgeHeight(), L + 3]} label={`≈ ${ridgeHeight().toFixed(1)} ft · ridge`} tick={[1, 0, 0]} />
      <Dim a={[-STAGE.width / 2 - 3, 0, STAGE.zBack]} b={[-STAGE.width / 2 - 3, 0, zf]} label={`≈ ${STAGE.depth} ft deep`} tick={[1, 0, 0]} />
      <Dim a={[-LED_MAIN.width / 2, STAGE.height + LED_MAIN.lift + LED_MAIN.height + 1, STAGE.zBack + 4]} b={[LED_MAIN.width / 2, STAGE.height + LED_MAIN.lift + LED_MAIN.height + 1, STAGE.zBack + 4]} label={`≈ ${LED_MAIN.width} × ${LED_MAIN.height} ft LED`} />
      <Dim a={[-CARPET.width / 2 + 1, 0.3, -CARPET.length / 2 + 1]} b={[-CARPET.width / 2 + 1, 0.3, CARPET.length / 2 - 1]} label={`Carpet ${CARPET.width} × ${CARPET.length} ft (adjustable)`} tick={[1, 0, 0]} />
      {SECTIONS.map((s) => {
        const d = s.dimsFor ? s.dimsFor(seatLayout) : s.dims
        return (
          <Html key={s.id} position={[s.center[0], LABEL_Y[s.id] ?? 8, s.center[1]]} center zIndexRange={[30, 0]}>
            <button className="sec-tag" onClick={() => select(s.id)}>
              <b>{s.short}</b>
              <span>{d[0].v}{d[1] && !s.dimsFor ? ` · ${d[1].v}` : ''}</span>
            </button>
          </Html>
        )
      })}
    </group>
  )
}

/* ---------------- Pulsing footprint around the selected section ---------------- */
export function SelectionRing() {
  const selected = useStore((s) => s.selected)
  const ref = useRef()
  const s = selected ? SECTION_BY_ID[selected] : null
  const pts = useMemo(() => {
    if (!s) return null
    const [cx, cz] = s.center
    const [w, d] = s.size
    const x0 = cx - w / 2 - 1, x1 = cx + w / 2 + 1, z0 = cz - d / 2 - 1, z1 = cz + d / 2 + 1
    return [[x0, 0.15, z0], [x1, 0.15, z0], [x1, 0.15, z1], [x0, 0.15, z1], [x0, 0.15, z0]]
  }, [s])
  useFrame((st) => {
    if (ref.current) ref.current.material.opacity = 0.55 + 0.4 * Math.sin(st.clock.elapsedTime * 3)
  })
  if (!pts) return null
  return <Line ref={ref} points={pts} color="#ffd36e" lineWidth={4} transparent userData={{ noExport: true }} />
}
