import * as THREE from 'three'
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import CameraControlsImpl from 'camera-controls'
import { useStore } from '../store'
import { EYE, SECTION_BY_ID, VIEWS, WALK_BOUNDS, WALK_START } from '../config/layout'

const { ACTION } = CameraControlsImpl

import { rig, walkInput } from './refs'

const _p = new THREE.Vector3()
const _t = new THREE.Vector3()

function distanceFor(camera, radius) {
  const fovV = THREE.MathUtils.degToRad(camera.fov)
  const fovH = 2 * Math.atan(Math.tan(fovV / 2) * camera.aspect)
  return radius / Math.tan(Math.min(fovV, fovH) / 2)
}

export function goToView(c, camera, v, smooth = true, sheet = false) {
  const portrait = camera.aspect < 0.9
  if (v.roofOff) useStore.setState({ roof: false })
  if (v.pos) {
    // fixed camera position (interior views stay under the roof)
    c.setFocalOffset(0, 0, 0, smooth)
    const [px, py, pz] = portrait && v.posPortrait ? v.posPortrait : v.pos
    return c.setLookAt(px, py, pz, ...v.target, smooth)
  }
  const d = distanceFor(camera, portrait && v.radiusPortrait ? v.radiusPortrait : v.radius)
  // phones: the info sheet covers the lower half, so lift the subject into the upper half
  c.setFocalOffset(0, sheet && portrait ? d * 0.2 : 0, 0, smooth)
  const [tx, ty, tz] = v.target
  const az = portrait && v.azPortrait !== undefined ? v.azPortrait : v.az
  const polar = portrait && v.polarPortrait !== undefined ? v.polarPortrait : v.polar
  const sp = Math.sin(polar), cp = Math.cos(polar)
  return c.setLookAt(tx + d * sp * Math.sin(az), ty + d * cp, tz + d * sp * Math.cos(az), tx, ty, tz, smooth)
}

function configureOrbit(c) {
  c.minDistance = 6
  c.maxDistance = 900
  c.minPolarAngle = 0
  c.maxPolarAngle = Math.PI * 0.485
  c.azimuthRotateSpeed = 1
  c.polarRotateSpeed = 1
  c.dollySpeed = 1
  c.truckSpeed = 2
  c.mouseButtons.left = ACTION.ROTATE
  c.mouseButtons.middle = ACTION.DOLLY
  c.mouseButtons.right = ACTION.TRUCK
  c.mouseButtons.wheel = ACTION.DOLLY
  c.touches.one = ACTION.TOUCH_ROTATE
  c.touches.two = ACTION.TOUCH_DOLLY_TRUCK
  c.touches.three = ACTION.TOUCH_TRUCK
  c.dollyToCursor = true
  c.smoothTime = 0.55
  c.draggingSmoothTime = 0.1
  c.setBoundary(new THREE.Box3(new THREE.Vector3(-400, 0, -400), new THREE.Vector3(400, 120, 450)))
  c.zoomTo(1, true)
}

function configureWalk(c) {
  c.minDistance = c.maxDistance = 1
  c.minPolarAngle = Math.PI * 0.22
  c.maxPolarAngle = Math.PI * 0.72
  c.azimuthRotateSpeed = -0.32
  c.polarRotateSpeed = -0.32
  c.mouseButtons.left = ACTION.ROTATE
  c.mouseButtons.middle = ACTION.NONE
  c.mouseButtons.right = ACTION.NONE
  c.mouseButtons.wheel = ACTION.NONE
  c.touches.one = ACTION.TOUCH_ROTATE
  c.touches.two = ACTION.TOUCH_ZOOM
  c.touches.three = ACTION.NONE
  c.dollyToCursor = false
  c.smoothTime = 0.35
  c.draggingSmoothTime = 0.08
}

// walkthrough stays inside the shed (between the side columns, in front of the stage steps) or on the approach outside the entrance
const clampX = (x) => THREE.MathUtils.clamp(x, WALK_BOUNDS.x0, WALK_BOUNDS.x1)
const clampZ = (z) => THREE.MathUtils.clamp(z, WALK_BOUNDS.z0, WALK_BOUNDS.z1)

export function CameraRig() {
  const ref = useRef()
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const cmd = useStore((s) => s.cmd)
  const mode = useStore((s) => s.mode)
  const phase = useStore((s) => s.phase)

  useEffect(() => {
    rig.controls = ref.current
    window.__rig = rig // used by the screenshot scripts
    configureOrbit(ref.current)
    goToView(ref.current, camera, VIEWS.intro, false)
  }, [camera])

  useEffect(() => {
    const c = ref.current
    if (!c) return
    if (mode === 'walk') configureWalk(c)
    else configureOrbit(c)
  }, [mode])

  useEffect(() => {
    const c = ref.current
    if (!c || !cmd) return
    if (cmd.type === 'view') {
      goToView(c, camera, VIEWS[cmd.id] || VIEWS.aerial, true)
    } else if (cmd.type === 'section') {
      const s = SECTION_BY_ID[cmd.id]
      if (!s) return
      if (useStore.getState().mode === 'walk') {
        c.setFocalOffset(0, 0, 0, true)
        // walk to a spot in front of the section, facing it
        const [x, z] = s.center
        const dir = new THREE.Vector3(x, 0, z).sub(c.getPosition(_p).setY(0)).normalize()
        const stand = new THREE.Vector3(x, EYE, z).addScaledVector(dir, -Math.max(s.size[0], s.size[1]) * 0.55 - 4)
        stand.x = clampX(stand.x)
        stand.z = clampZ(stand.z, stand.x)
        c.setLookAt(stand.x, EYE, stand.z, stand.x + dir.x, EYE + 0.15, stand.z + dir.z, true)
      } else goToView(c, camera, s.view, true, true)
    } else if (cmd.type === 'walk') {
      configureWalk(c)
      c.setFocalOffset(0, 0, 0, true)
      const [px, py, pz] = WALK_START.pos
      const d = new THREE.Vector3(...WALK_START.look).sub(new THREE.Vector3(...WALK_START.pos)).normalize()
      c.setLookAt(px, py, pz, px + d.x, py + d.y, pz + d.z, true)
    } else if (cmd.type === 'zoom') {
      if (useStore.getState().mode === 'walk') c.forward(cmd.amount * 8, true)
      else c.dolly(cmd.amount * c.distance * 0.35, true)
    } else if (cmd.type === 'walkTo') {
      const pos = c.getPosition(_p)
      const target = new THREE.Vector3(...cmd.p)
      const dir = target.clone().sub(pos).setY(0)
      const len = dir.length()
      if (len < 0.5) return
      dir.normalize()
      const stop = Math.max(0, len - 2.5)
      const nx = clampX(pos.x + dir.x * stop)
      const nz = clampZ(pos.z + dir.z * stop, nx)
      c.setLookAt(nx, EYE, nz, nx + dir.x, EYE, nz + dir.z, true)
    }
  }, [cmd, camera])

  // desktop wheel = walk forward/back in walkthrough mode
  useEffect(() => {
    const el = gl.domElement
    const onWheel = (e) => {
      if (useStore.getState().mode !== 'walk') return
      e.preventDefault()
      ref.current?.forward(-e.deltaY * 0.03, true)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [gl])

  // keyboard (desktop) for walkthrough
  useEffect(() => {
    const keys = {}
    const sync = () => {
      walkInput.f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)
      walkInput.turn = (keys.ArrowLeft || keys.KeyQ ? 1 : 0) - (keys.ArrowRight || keys.KeyE ? 1 : 0)
      walkInput.s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)
    }
    const down = (e) => {
      if (useStore.getState().mode !== 'walk') return
      keys[e.code] = true
      sync()
    }
    const up = (e) => {
      keys[e.code] = false
      sync()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  useFrame((_, dt) => {
    const c = ref.current
    if (!c) return
    if (phase !== 'explore') {
      c.rotate(dt * 0.07, 0, false)
      return
    }
    if (mode === 'walk' && (walkInput.f || walkInput.s || walkInput.turn)) {
      const step = Math.min(dt, 0.05) * 11
      if (walkInput.turn) c.rotate(walkInput.turn * Math.min(dt, 0.05) * 1.4, 0, false)
      if (walkInput.f) c.forward(walkInput.f * step, false)
      if (walkInput.s) c.truck(walkInput.s * step, 0, false)
      c.getPosition(_p)
      c.getTarget(_t)
      const nx = clampX(_p.x), nz = clampZ(_p.z, nx)
      if (nx !== _p.x || nz !== _p.z || Math.abs(_p.y - EYE) > 0.01) {
        c.setLookAt(nx, EYE, nz, nx + (_t.x - _p.x), EYE + (_t.y - _p.y), nz + (_t.z - _p.z), false)
      }
    }
  })

  return <CameraControls ref={ref} makeDefault />
}
