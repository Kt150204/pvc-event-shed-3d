import { useEffect, useRef, useState } from 'react'
import { STEPS, useStore } from '../store'
import { BAY, BAYS, CARPET, DELAY_STAGE, ENTRANCE, LAYOUTS, LED_DELAY, LINE_ARRAY, STACK, TRUSS, LED_MAIN, LED_SIDE, SEATING, SHED, STAGE, SECTION_BY_ID, WALKWAY, ridgeHeight, seatingLayout } from '../config/layout'
import { sceneRef, walkInput } from '../scene/refs'
import { isIOS } from '../three/util'
import {
  IcAR, IcArrow, IcCamera, IcClose, IcCube, IcExpand, IcFront, IcGauge, IcInfo, IcInside, IcMinus, IcMoon, IcMore, IcOrbit, IcPlus,
  IcReset, IcRoof, IcRuler, IcShrink, IcSide, IcSun, IcTop, IcTurn, IcWalk,
} from './icons'

/* ======================= Loader ======================= */
export function Loader() {
  const phase = useStore((s) => s.phase)
  const step = useStore((s) => s.step)
  const pct = Math.round((Math.min(step, STEPS.length) / STEPS.length) * 100)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    document.getElementById('boot')?.remove()
  }, [])
  useEffect(() => {
    if (phase !== 'loading') {
      const t = setTimeout(() => setGone(true), 900)
      return () => clearTimeout(t)
    }
  }, [phase])
  if (gone) return null
  return (
    <div className={'loader' + (phase !== 'loading' ? ' out' : '')}>
      <div className="loader-inner">
        <Ornament />
        <div className="loader-title">PVC Event Shed</div>
        <div className="loader-bar">
          <i style={{ transform: `scaleX(${pct / 100})` }} />
        </div>
        <div className="loader-meta">
          <span>{STEPS[Math.min(step, STEPS.length - 1)]}</span>
          <span>{pct}%</span>
        </div>
      </div>
    </div>
  )
}

const Ornament = () => (
  <svg className="ornament" width="120" height="22" viewBox="0 0 120 22" aria-hidden="true">
    <path d="M2 11h44M74 11h44" stroke="currentColor" strokeWidth="0.8" />
    <path d="M60 3c3 4 7 6 11 8-4 2-8 4-11 8-3-4-7-6-11-8 4-2 8-4 11-8Z" fill="none" stroke="currentColor" strokeWidth="0.9" />
    <circle cx="60" cy="11" r="1.6" fill="currentColor" />
  </svg>
)

/* ======================= Intro ======================= */
export function Intro() {
  const phase = useStore((s) => s.phase)
  const enter = useStore((s) => s.enter)
  if (phase === 'explore') return null
  return (
    <div className={'intro' + (phase === 'intro' ? ' in' : '')}>
      <div className="intro-scrim" />
      <div className="intro-content">
        <div className="eyebrow">Interactive 3D Experience</div>
        <h1>
          PVC Event
          <br />
          Shed
        </h1>
        <Ornament />
        <p>Circle the 80 × 160 ft shed, lift the roof and walk the red carpet to the stage: the full event set-up, built to scale in 3D.</p>
        <button className="btn-primary" onClick={enter} disabled={phase !== 'intro'}>
          <IcCube size={18} /> Enter Experience
        </button>
        <div className="intro-foot">Explore in 3D · Works on phone, tablet &amp; desktop</div>
      </div>
    </div>
  )
}

/* ======================= Explore HUD ======================= */
function useFullscreen() {
  const [fs, setFs] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const on = () => setFs(!!(document.fullscreenElement || document.webkitFullscreenElement))
    document.addEventListener('fullscreenchange', on)
    document.addEventListener('webkitfullscreenchange', on)
    return () => {
      document.removeEventListener('fullscreenchange', on)
      document.removeEventListener('webkitfullscreenchange', on)
    }
  }, [])
  const toggle = () => {
    const el = document.documentElement
    const req = el.requestFullscreen || el.webkitRequestFullscreen
    const exit = document.exitFullscreen || document.webkitExitFullscreen
    if (fs) exit?.call(document)
    else if (req) req.call(el).catch?.(() => {})
    else useStore.getState().showToast('On iPhone: tap Share → “Add to Home Screen” for full-screen')
  }
  return [fs, toggle]
}

function IconBtn({ label, active, onClick, children, className = '' }) {
  return (
    <button className={'icon-btn ' + (active ? 'active ' : '') + className} onClick={onClick} aria-label={label} title={label}>
      {children}
    </button>
  )
}

export function HUD() {
  const phase = useStore((s) => s.phase)
  const night = useStore((s) => s.night)
  const labels = useStore((s) => s.labels)
  const mode = useStore((s) => s.mode)
  const roof = useStore((s) => s.roof)
  const s = useStore.getState()
  const [fs, toggleFs] = useFullscreen()
  const [menu, setMenu] = useState(false)
  const [about, setAbout] = useState(false)
  if (phase !== 'explore') return null
  return (
    <div className="hud">
      <header className="topbar">
        <div className="brand" onClick={() => s.view('aerial')}>
          <span className="brand-mark">P</span>
          <span className="brand-text">
            <b>PVC Event Shed</b>
            <small>Interactive 3D</small>
          </span>
        </div>
        <div className="top-actions">
          <IconBtn label={night ? 'Daylight' : 'Evening lights'} onClick={s.toggleNight} active={night}>
            {night ? <IcSun /> : <IcMoon />}
          </IconBtn>
          <IconBtn label={roof ? 'Lift the roof (cut-away)' : 'Show the roof'} onClick={s.toggleRoof} active={!roof}>
            <IcRoof />
          </IconBtn>
          <IconBtn label="Labels & dimensions" onClick={s.toggleLabels} active={labels}>
            <IcRuler />
          </IconBtn>
          <IconBtn label={fs ? 'Exit full screen' : 'Full screen'} onClick={toggleFs}>
            {fs ? <IcShrink /> : <IcExpand />}
          </IconBtn>
          <IconBtn label="More" onClick={() => setMenu(!menu)} active={menu}>
            <IcMore />
          </IconBtn>
        </div>
      </header>

      <nav className="rail" aria-label="Camera">
        <IconBtn label={mode === 'walk' ? 'Orbit view' : 'Walkthrough'} onClick={() => s.setMode(mode === 'walk' ? 'orbit' : 'walk')} active={mode === 'walk'} className="rail-walk">
          {mode === 'walk' ? <IcOrbit /> : <IcWalk />}
          <em>{mode === 'walk' ? 'Orbit' : 'Walk'}</em>
        </IconBtn>
        <span className="rail-sep" />
        <IconBtn label="Inside view" onClick={() => { s.clearSelection(); s.view('inside') }}>
          <IcInside />
          <em>Inside</em>
        </IconBtn>
        <IconBtn label="Top view" onClick={() => s.view('top')}>
          <IcTop />
          <em>Top</em>
        </IconBtn>
        <IconBtn label="Front view" onClick={() => s.view('front')}>
          <IcFront />
          <em>Front</em>
        </IconBtn>
        <IconBtn label="Side view" onClick={() => s.view('side')}>
          <IcSide />
          <em>Side</em>
        </IconBtn>
        <IconBtn label="Reset camera" onClick={() => { s.clearSelection(); s.view('aerial') }}>
          <IcReset />
          <em>Reset</em>
        </IconBtn>
        <span className="rail-sep" />
        <IconBtn label="Zoom in" onClick={() => s.zoom(1)}>
          <IcPlus />
        </IconBtn>
        <IconBtn label="Zoom out" onClick={() => s.zoom(-1)}>
          <IcMinus />
        </IconBtn>
      </nav>

      <LayoutToggle />
      <SectionBar />
      <InfoPanel />
      {mode === 'walk' && <WalkPad />}
      <GestureHint />
      {menu && <Menu onClose={() => setMenu(false)} onAbout={() => { setMenu(false); setAbout(true) }} />}
      {about && <About onClose={() => setAbout(false)} />}
    </div>
  )
}

/* ---------------- Seating layout toggle (A ≈ 1,500 / B maximum) ---------------- */
function LayoutToggle() {
  const seatLayout = useStore((s) => s.seatLayout)
  const setSeatLayout = useStore((s) => s.setSeatLayout)
  return (
    <div className="layout-pill" role="radiogroup" aria-label="Seating layout">
      <span className="layout-pill-label">Seating</span>
      {Object.values(LAYOUTS).map((L) => (
        <button
          key={L.id}
          role="radio"
          aria-checked={seatLayout === L.id}
          className={seatLayout === L.id ? 'on' : ''}
          title={L.note}
          onClick={() => {
            if (seatLayout === L.id) return
            setSeatLayout(L.id)
            useStore.getState().showToast(`${L.name}: ${seatingLayout(L.id).count.toLocaleString('en')} chairs`)
          }}
        >
          <b>{L.id}</b> {seatingLayout(L.id).count.toLocaleString('en')}
        </button>
      ))}
    </div>
  )
}

/* ---------------- Section chips ---------------- */
const CHIPS = [{ id: 'aerial', short: 'Overview' }, ...['shed', 'stage', 'led', 'ledLeft', 'ledRight', 'delayLeft', 'delayRight', 'audio', 'seating', 'walkway', 'carpet', 'lighting', 'entrance'].map((id) => SECTION_BY_ID[id])]
function SectionBar() {
  const selected = useStore((s) => s.selected)
  const select = useStore((s) => s.select)
  const view = useStore((s) => s.view)
  const clear = useStore((s) => s.clearSelection)
  const mode = useStore((s) => s.mode)
  return (
    <div className="chips" role="tablist">
      {CHIPS.map((c) => (
        <button
          key={c.id}
          className={'chip' + ((selected ?? 'aerial') === c.id ? ' on' : '')}
          onClick={() => {
            if (c.id === 'aerial') {
              clear()
              if (mode === 'walk') useStore.getState().setMode('orbit')
              else view('aerial')
            } else select(c.id)
          }}
        >
          {c.short}
        </button>
      ))}
    </div>
  )
}

/* ---------------- Info panel ---------------- */
function InfoPanel() {
  const selected = useStore((s) => s.selected)
  const clear = useStore((s) => s.clearSelection)
  const seatLayout = useStore((s) => s.seatLayout)
  const [open, setOpen] = useState(true)
  useEffect(() => setOpen(true), [selected])
  const s = selected ? SECTION_BY_ID[selected] : null
  if (!s) return null
  return (
    <aside className={'info' + (open ? '' : ' collapsed')}>
      <div className="info-head" onClick={() => setOpen(!open)}>
        <div>
          <div className="eyebrow">Venue section</div>
          <h2>{s.name}</h2>
        </div>
        <button className="icon-btn ghost" aria-label="Close" onClick={(e) => { e.stopPropagation(); clear() }}>
          <IcClose />
        </button>
      </div>
      <div className="info-body">
        <p>{s.desc}</p>
        <table>
          <tbody>
            {(s.dimsFor ? s.dimsFor(seatLayout) : s.dims).map((d) => (
              <tr key={d.k}>
                <td>{d.k}</td>
                <td>
                  {d.v} <span className={'badge ' + (d.ok ? 'ok' : 'est')}>{d.ok ? 'Confirmed' : 'Estimated'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="info-actions">
          <button className="btn-ghost" onClick={() => useStore.setState({ cmd: { type: 'section', id: s.id, t: Date.now() } })}>
            <IcCamera size={16} /> Frame view
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              const st = useStore.getState()
              if (st.mode !== 'walk') useStore.setState({ mode: 'walk' })
              setTimeout(() => useStore.setState({ cmd: { type: 'section', id: s.id, t: Date.now() } }), 30)
            }}
          >
            <IcWalk size={16} /> Walk here
          </button>
        </div>
      </div>
    </aside>
  )
}

/* ---------------- Walk pad (hold to move) ---------------- */
function HoldBtn({ onDown, onUp, label, children }) {
  return (
    <button
      className="pad-btn"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        onDown()
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  )
}
function WalkPad() {
  useEffect(() => () => Object.assign(walkInput, { f: 0, s: 0, turn: 0 }), [])
  const set = (k, v) => () => (walkInput[k] = v)
  return (
    <div className="walkpad">
      <div className="pad">
        <span />
        <HoldBtn label="Walk forward" onDown={set('f', 1)} onUp={set('f', 0)}>
          <IcArrow dir="up" />
        </HoldBtn>
        <span />
        <HoldBtn label="Turn left" onDown={set('turn', 1)} onUp={set('turn', 0)}>
          <IcTurn dir="left" />
        </HoldBtn>
        <span className="pad-dot" />
        <HoldBtn label="Turn right" onDown={set('turn', -1)} onUp={set('turn', 0)}>
          <IcTurn dir="right" />
        </HoldBtn>
        <span />
        <HoldBtn label="Walk back" onDown={set('f', -1)} onUp={set('f', 0)}>
          <IcArrow dir="down" />
        </HoldBtn>
        <span />
      </div>
      <div className="walk-hint">Drag to look around · Tap the carpet to walk there</div>
    </div>
  )
}

/* ---------------- First-time gesture hint ---------------- */
function GestureHint() {
  const [show, setShow] = useState(true)
  const mode = useStore((s) => s.mode)
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 6500)
    const hide = () => setShow(false)
    window.addEventListener('pointerdown', hide, { once: true })
    return () => {
      clearTimeout(t)
      window.removeEventListener('pointerdown', hide)
    }
  }, [])
  if (!show || mode !== 'orbit') return null
  const touch = matchMedia('(pointer: coarse)').matches
  return (
    <div className="gesture-hint">
      {touch ? 'Drag to rotate · Pinch to zoom · Two fingers to pan · Tap any structure' : 'Drag to rotate · Scroll to zoom · Right-drag to pan · Click any structure'}
    </div>
  )
}

/* ---------------- Toast ---------------- */
export function Toast() {
  const toast = useStore((s) => s.toast)
  if (!toast) return null
  return (
    <div className="toast" key={toast.t}>
      {toast.text}
    </div>
  )
}

/* ---------------- More menu ---------------- */
const modelFile = (id) => (id === 'A' ? 'pvc-event-shed' : `pvc-event-shed-layout${id}`)
async function staticModel(path) {
  try {
    const r = await fetch(path, { method: 'HEAD' })
    return r.ok && Number(r.headers.get('content-length') || 1) > 0 ? path : null
  } catch {
    return null
  }
}
function Menu({ onClose, onAbout }) {
  const quality = useStore((s) => s.quality)
  const setQuality = useStore((s) => s.setQuality)
  const toast = useStore((s) => s.showToast)
  const requestCapture = useStore((s) => s.requestCapture)
  const [busy, setBusy] = useState(null)
  const ref = useRef()
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && !e.target.closest?.('.icon-btn') && onClose()
    window.addEventListener('pointerdown', h)
    return () => window.removeEventListener('pointerdown', h)
  }, [onClose])

  const file = modelFile(useStore.getState().seatLayout)
  const glb = async () => {
    setBusy('glb')
    try {
      const url = await staticModel(`./models/${file}.glb`)
      if (url) {
        const a = document.createElement('a')
        a.href = url
        a.download = `${file}.glb`
        a.click()
      } else {
        toast('Preparing 3D model…')
        const { exportGLB } = await import('../export')
        await exportGLB(sceneRef.scene)
      }
    } catch (e) {
      console.error(e)
      toast('Could not export the model on this device')
    }
    setBusy(null)
  }
  const ar = async () => {
    setBusy('ar')
    try {
      let url = await staticModel(`./models/${file}.usdz`)
      const { exportUSDZ, openQuickLook } = await import('../export')
      if (!url) {
        toast('Preparing AR model…')
        const blob = await exportUSDZ(sceneRef.scene, { save: !isIOS })
        url = URL.createObjectURL(blob)
      }
      if (isIOS) openQuickLook(url)
      else if (url.startsWith('./')) {
        const a = document.createElement('a')
        a.href = url
        a.download = `${file}.usdz`
        a.click()
      }
    } catch (e) {
      console.error(e)
      toast('AR model is not available on this device')
    }
    setBusy(null)
  }
  return (
    <div className="menu" ref={ref}>
      <button onClick={() => { requestCapture(); onClose() }}>
        <IcCamera size={18} /> Save screenshot
      </button>
      <button onClick={glb} disabled={!!busy}>
        <IcCube size={18} /> {busy === 'glb' ? 'Preparing…' : `Download 3D model (GLB, layout ${useStore.getState().seatLayout})`}
      </button>
      <button onClick={ar} disabled={!!busy}>
        <IcAR size={18} /> {busy === 'ar' ? 'Preparing…' : isIOS ? 'View in AR (Quick Look)' : 'Download AR model (USDZ)'}
      </button>
      <div className="menu-sep" />
      <div className="menu-label">
        <IcGauge size={16} /> Graphics quality
      </div>
      <div className="seg">
        {[['auto', 'Auto'], ['high', 'High'], ['low', 'Battery']].map(([k, l]) => (
          <button key={k} className={quality === k ? 'on' : ''} onClick={() => { setQuality(k); useStore.getState().setPerfLow(false) }}>
            {l}
          </button>
        ))}
      </div>
      <div className="menu-sep" />
      <button onClick={onAbout}>
        <IcInfo size={18} /> Dimensions &amp; assumptions
      </button>
    </div>
  )
}

const Badge = ({ ok }) => <span className={'badge ' + (ok ? 'ok' : 'est')}>{ok ? 'Confirmed' : 'Estimated'}</span>
function About({ onClose }) {
  const rows = [
    ['PVC shed footprint', `${SHED.width} × ${SHED.length} ft`, true],
    ['Shed height', `${SHED.eaveHeight} ft (eave)`, true],
    ['Stage height', `${STAGE.height} ft`, true],
    ['Main stage width', `${STAGE.width} ft`, true],
    ['Side LED walls', `2 × (${LED_SIDE.width} × ${LED_SIDE.height} ft), each on its own ${DELAY_STAGE.height} ft stage beside the main stage, angled inward`, true],
    ['Central walkway', `${WALKWAY.width} ft, entrance → stage, kept clear`, true],
    ['PA (DJ boxes)', `flown line arrays (2 × ${LINE_ARRAY.boxes}) on the truss, ground stacks (2 × ${STACK.subs} subs + top) at the stage front`, true],
    ['Fill & delay speakers', '2 side fill · 2 delay, on tripods', false],
    ['Roof', `Gable, white PVC; ≈ ${SHED.pitchDeg}° pitch, ridge ≈ ${ridgeHeight().toFixed(1)} ft`, false],
    ['Frames', `${BAYS + 1} portal frames at ${BAY.toFixed(1)} ft`, false],
    ['Red carpet', `${CARPET.width} × ${CARPET.length} ft (adjustable, within the footprint)`, false],
    ['Stage depth', `≈ ${STAGE.depth} ft`, false],
    ['Central LED screen', `≈ ${LED_MAIN.width} × ${LED_MAIN.height} ft`, false],
    ['Delay screens', `2 × (≈ ${LED_DELAY.width} × ${LED_DELAY.height} ft), each on its own ${DELAY_STAGE.height} ft stage mid-hall, angled inward`, false],
    ['Lighting truss', `${TRUSS.height} ft high, towers beside the stage`, true],
    ['Entrance', `closed front wall with a ${ENTRANCE.opening} ft doorway (= pathway width)`, false],
    ...Object.values(LAYOUTS).map((L) => {
      const x = seatingLayout(L.id)
      return [`Seating, ${L.name}`, `${x.count.toLocaleString('en')} chairs (${x.left} + ${x.right}), ${x.rows.length} rows, ${L.seatPitch} ft seats × ${L.rowPitch} ft rows`, false]
    }),
    ['Aisles', `side aisles ≥ ${SEATING.sideAisle} ft, ${SEATING.crossAisles} cross aisles × ${SEATING.crossAisle} ft, ${SEATING.frontClear} ft in front of the stage, ${SEATING.foyer} ft foyer`, false],
  ]
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="info-head">
          <div>
            <div className="eyebrow">Scale &amp; accuracy</div>
            <h2>Dimensions &amp; assumptions</h2>
          </div>
          <button className="icon-btn ghost" aria-label="Close" onClick={onClose}>
            <IcClose />
          </button>
        </div>
        <div className="info-body">
          <p>
            Built to scale in feet from the confirmed brief (80 × 160 ft shed, {SHED.eaveHeight} ft high, {STAGE.width} ft stage {STAGE.height} ft high, a {TRUSS.height} ft truss, two 8 × 6 ft side LED walls on 4 ft stages, flown and
            ground-stacked PA, a 10 ft central walkway) and the client reference sheet. Items marked <b>Estimated</b> are proportional estimates from the reference and standard
            event sizes; each is a single editable value. Turn on <b>Labels</b> (ruler icon) to see measurements in the scene.
          </p>
          <table>
            <tbody>
              {rows.map(([k, v, ok]) => (
                <tr key={k}><td>{k}</td><td>{v} <Badge ok={ok} /></td></tr>
              ))}
            </tbody>
          </table>
          <p className="muted">
            The reference sheet is labelled 160 × 160 ft and 160 × 200 ft; the confirmed 80 × 160 ft is used here. The {SHED.eaveHeight} ft height is
            modelled as the eave (side) height, as the sheet draws it beside the side columns, with the ridge above it at the roof pitch. The seating is
            computed from the usable floor, not copied to a target: Layout A holds ≈ 1,500 chairs; the maximum that fits with 1.5 ft seats,
            2.5 ft rows and the aisles is Layout B ({seatingLayout('B').count.toLocaleString('en')}), so 2,000 chairs cannot be accommodated. Speaker and
            screen positions and the carpet size are still to be confirmed.
          </p>
        </div>
      </div>
    </div>
  )
}
