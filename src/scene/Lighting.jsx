import { useMemo } from 'react'
import { useStore } from '../store'
import { bellPendantGeo, globePendantGeo, uplighterGeo, urnGeo } from '../three/assets'
import { BAY, ENTRANCE, FRAME_Z, SHED, SHED_HALF_L, SHED_HALF_W, STAGE } from '../config/layout'
import { Asset, WarmLight } from './common'
import { liningY } from './Shed'

/* ==================================================================
   Interior lighting & decor: bell pendants along the ridge, globe
   pendants along each slope, column uplighters, interior fill lights,
   and the entrance flower urns.
================================================================== */
const XC = SHED_HALF_W - SHED.colW / 2
const SLOPE_X = SHED_HALF_W * 0.5
const BAY_MID = FRAME_Z.slice(0, -1).map((z) => z + BAY / 2)

export function Lighting() {
  const roof = useStore((s) => s.roof)
  const { ridge, slope, ups } = useMemo(() => {
    const ridge = BAY_MID.map((z) => ({ p: [0, liningY(0, z) + 0.1, z] }))
    const slope = []
    for (const z of BAY_MID) {
      if (z < STAGE.zFront + 3) continue // keep the air over the stage truss clear
      for (const s of [-1, 1]) slope.push({ p: [s * SLOPE_X, liningY(s * SLOPE_X, z) + 0.1, z] })
    }
    const ups = FRAME_Z.flatMap((z) => [-1, 1].map((s) => ({ p: [s * (XC - 1.15), 0, z], ry: (s * Math.PI) / 2 })))
    return { ridge, slope, ups }
  }, [])
  // interior fill: event lighting is on in daylight too (the PVC roof shades the floor)
  const fills = useMemo(() => {
    const out = []
    for (const z of [-30, 2, 34, 64]) for (const x of [-17, 17]) out.push([x, 16.5, z])
    return out
  }, [])
  return (
    <group name="lighting">
      <group name="pendants" visible={roof}>
        <Asset geo={bellPendantGeo(3.2)} items={ridge} castShadow={false} />
        <Asset geo={globePendantGeo(2.6)} items={slope} castShadow={false} />
      </group>
      <Asset geo={uplighterGeo()} items={ups} castShadow={false} />
      {fills.map((p, i) => (
        <WarmLight key={i} position={p} intensity={120} distance={52} color="#ffe0b8" always day={0.85} />
      ))}
    </group>
  )
}

/* Entrance: tall flower urns either side of the opening. */
const ENTRANCE_URNS = [-1, 1].map((s) => ({ p: [s * (ENTRANCE.opening / 2 + 1.9), 0, SHED_HALF_L + 2.2], s: 1.25 })) // flank the doorway
export function decorFlora(F) {
  for (const u of ENTRANCE_URNS) F.dome([u.p[0], 3.48 * 1.25, u.p[2]], [2.0, 1.9, 2.0], 220, { pal: 'stage', size: [0.38, 0.56], leaves: 0.5 })
}
export function Decor() {
  return (
    <group name="entrance-decor">
      <Asset geo={urnGeo(3.6)} items={ENTRANCE_URNS} />
    </group>
  )
}
