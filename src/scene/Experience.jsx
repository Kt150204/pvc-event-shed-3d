import * as THREE from 'three'
import { useEffect, useMemo, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { STEPS, useStore } from '../store'
import { isSmallScreen, isTouch } from '../three/util'
import { SECTIONS } from '../config/layout'
import { Atmosphere, Ground } from './Environment'
import { Shed } from './Shed'
import { Carpet, Seating } from './Seating'
import { Stage } from './Stage'
import { LedScreens, FrontOfHouse, Speakers } from './AV'
import { Decor, Lighting } from './Lighting'
import { Flowers } from './Flowers'
import { CameraRig } from './CameraRig'
import { Labels, SelectionRing } from './Overlays'
import { HitBox } from './common'
import { sceneRef } from './refs'

const MOBILE = isTouch || isSmallScreen
const SHADOW = MOBILE ? 2048 : 4096

function SiteAndSky() {
  return (
    <>
      <Atmosphere shadowSize={SHADOW} />
      <Ground />
    </>
  )
}
function Audio() {
  return (
    <>
      <Speakers />
      <FrontOfHouse />
    </>
  )
}
function LightingAndDecor() {
  return (
    <>
      <Lighting />
      <Decor />
    </>
  )
}
const PARTS = [SiteAndSky, Shed, Carpet, Stage, LedScreens, Audio, Seating, LightingAndDecor, Flowers]

/** Mounts the venue one section per frame so the loader shows real progress and the UI never freezes. */
function Progressive() {
  const step = useStore((s) => s.step)
  const setStep = useStore((s) => s.setStep)
  const ready = useStore((s) => s.ready)
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let cancelled = false
    if (step < PARTS.length) {
      const id = requestAnimationFrame(() => setTimeout(() => !cancelled && setStep(step + 1), 0))
      return () => {
        cancelled = true
        cancelAnimationFrame(id)
      }
    }
    if (step === PARTS.length) {
      const finish = () => {
        if (cancelled) return
        gl.shadowMap.needsUpdate = true
        setStep(STEPS.length)
        ready()
      }
      const p = gl.compileAsync ? gl.compileAsync(scene, camera) : Promise.resolve(gl.compile(scene, camera))
      p.then(() => requestAnimationFrame(finish)).catch(finish)
    }
    return () => {
      cancelled = true
    }
  }, [step, gl, scene, camera, setStep, ready])
  return PARTS.slice(0, Math.min(step, PARTS.length)).map((P, i) => <P key={i} />)
}

/** Static shadow map: rendered once, refreshed only when lighting or the roof changes (big mobile win). */
function ShadowManager() {
  const gl = useThree((s) => s.gl)
  const night = useStore((s) => s.night)
  const phase = useStore((s) => s.phase)
  const roof = useStore((s) => s.roof)
  const seatLayout = useStore((s) => s.seatLayout)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
  }, [gl, night, phase, roof, seatLayout])
  return null
}

function Capture({ manualRender }) {
  const capture = useStore((s) => s.capture)
  const [done, setDone] = useState(0)
  useFrame(({ gl, scene, camera }) => {
    if (manualRender) gl.render(scene, camera)
    if (capture && capture !== done) {
      setDone(capture)
      const url = gl.domElement.toDataURL('image/jpeg', 0.92)
      const a = document.createElement('a')
      a.href = url
      a.download = 'pvc-event-shed-3d.jpg'
      document.body.appendChild(a)
      a.click()
      a.remove()
      useStore.getState().showToast('Screenshot saved')
    }
  }, 2)
  return null
}

function SceneRef() {
  const { scene, gl, camera } = useThree()
  useEffect(() => {
    sceneRef.scene = scene
    sceneRef.gl = gl
    sceneRef.camera = camera
  }, [scene, gl, camera])
  return null
}

export default function Experience() {
  const quality = useStore((s) => s.quality)
  const setPerfLow = useStore((s) => s.setPerfLow)
  const perfLow = useStore((s) => s.perfLow)
  const night = useStore((s) => s.night)
  const phase = useStore((s) => s.phase)
  // MSAA + bloom produced black frames on some GPUs, so desktop anti-aliasing comes from supersampling (>= 1.5x)
  const maxDpr = MOBILE ? Math.min(window.devicePixelRatio || 1, 2) : Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2)
  const [autoDpr, setAutoDpr] = useState(MOBILE ? Math.min(maxDpr, 1.5) : maxDpr)
  const low = quality === 'low' || (quality === 'auto' && perfLow)
  const dpr = quality === 'high' ? maxDpr : quality === 'low' ? 1 : autoDpr
  const effects = !low
  const loaded = phase !== 'loading'

  const glProps = useMemo(() => ({ antialias: !effects || MOBILE, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false }), [effects])

  return (
    <Canvas
      frameloop={loaded ? 'always' : 'never'}
      shadows
      dpr={dpr}
      gl={glProps}
      camera={{ fov: 45, near: 0.5, far: 4000, position: [60, 60, 120] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1
      }}
      style={{ position: 'fixed', inset: 0, touchAction: 'none' }}
    >
      <SceneRef />
      <ShadowManager />
      <CameraRig />
      <group name="venue">
        <Progressive />
      </group>
      {loaded && SECTIONS.map((s) => <HitBox key={s.id} section={s} />)}
      {loaded && <Labels />}
      {loaded && <SelectionRing />}
      {quality === 'auto' && loaded && (
        <PerformanceMonitor
          bounds={() => [38, 58]}
          flipflops={4}
          onIncline={() => setAutoDpr((d) => Math.min(maxDpr, +(d + 0.25).toFixed(2)))}
          onDecline={() => setAutoDpr((d) => Math.max(1, +(d - 0.25).toFixed(2)))}
          onFallback={() => setPerfLow(true)}
        />
      )}
      {effects ? (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom mipmapBlur intensity={night ? 1.0 : 0.35} luminanceThreshold={night ? 0.85 : 1.05} luminanceSmoothing={0.25} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      ) : null}
      <Capture manualRender={!effects} />
    </Canvas>
  )
}
