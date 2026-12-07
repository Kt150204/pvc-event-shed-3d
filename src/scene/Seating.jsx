import * as THREE from 'three'
import { useMemo } from 'react'
import { useStore } from '../store'
import { M } from '../three/materials'
import { coveredChairGeo } from '../three/assets'
import { CARPET, SHED, seatingLayout } from '../config/layout'
import { Asset } from './common'

/** Every event chair of a layout (A or B), facing the stage (-Z). Chairs are built facing +Z, so ry = π. */
export function chairItems(id = useStore.getState().seatLayout) {
  return seatingLayout(id).items
}

export function Seating() {
  const id = useStore((s) => s.seatLayout)
  const chairs = useMemo(() => seatingLayout(id).items, [id])
  return (
    <group name="event-seating" userData={{ layout: id, count: chairs.length }}>
      <Asset key={id} geo={coveredChairGeo()} items={chairs} />
    </group>
  )
}

/** Wall-to-wall red carpet (12-ft rolls along the length), within the shed footprint. */
export function Carpet() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(CARPET.width, CARPET.length)
    g.rotateX(-Math.PI / 2)
    // UVs in feet so the roll seams land every 12 ft
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * CARPET.width, uv.getY(i) * CARPET.length)
    return g
  }, [])
  return (
    <mesh
      name="red-carpet"
      geometry={geo}
      material={M.carpet}
      position={[CARPET.x, 0.04, CARPET.z]}
      receiveShadow
      onClick={(e) => {
        // walkthrough: tap the carpet to walk there
        if (useStore.getState().mode !== 'walk' || e.delta > 8) return
        useStore.setState({ cmd: { type: 'walkTo', p: e.point.toArray(), t: Date.now() } })
      }}
    />
  )
}
export const CARPET_FITS = CARPET.width <= SHED.width && CARPET.length <= SHED.length
