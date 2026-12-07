import { create } from 'zustand'
import { isSmallScreen, isTouch } from './three/util'
import { DEFAULT_LAYOUT, LAYOUTS } from './config/layout'

export const STEPS = [
  'Site & sky',
  'PVC shed structure & roof',
  'Red carpet flooring',
  'Main stage & central LED',
  'Side & delay LED screens',
  'Audio system',
  'Event seating',
  'Lighting & decor',
  'Floral arrangements',
  'Materials & lighting',
]

export const useStore = create((set, get) => ({
  phase: 'loading', // loading | intro | explore
  step: 0,
  setStep: (step) => set({ step }),
  ready: () => set({ phase: 'intro' }),
  enter: () => set({ phase: 'explore', cmd: { type: 'view', id: 'aerial', t: Date.now() } }),

  mode: 'orbit', // orbit | walk
  setMode: (mode) => set({ mode, cmd: { type: mode === 'walk' ? 'walk' : 'view', id: 'aerial', t: Date.now() } }),

  night: false,
  toggleNight: () => set({ night: !get().night }),

  labels: false,
  toggleLabels: () => set({ labels: !get().labels }),

  /** seating layout: 'A' (≈ 1,500) | 'B' (maximum); ?layout=B in the URL opens B */
  seatLayout: (() => {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('layout') : null
    return q && LAYOUTS[q.toUpperCase()] ? q.toUpperCase() : DEFAULT_LAYOUT
  })(),
  setSeatLayout: (seatLayout) => set({ seatLayout }),

  /** roof fabric & lining shown (off = cut-away plan view) */
  roof: true,
  toggleRoof: () => set({ roof: !get().roof }),

  quality: isTouch || isSmallScreen ? 'auto' : 'high', // auto | high | low
  perfLow: false,
  setQuality: (quality) => set({ quality }),
  setPerfLow: (perfLow) => set({ perfLow }),

  selected: null,
  select: (id) => set({ selected: id, cmd: id ? { type: 'section', id, t: Date.now() } : get().cmd }),
  clearSelection: () => set({ selected: null }),

  /* camera command bus: {type:'view'|'section'|'walk'|'zoom'|'walkTo', id, amount, t} */
  cmd: null,
  view: (id) => set({ cmd: { type: 'view', id, t: Date.now() }, mode: 'orbit' }),
  zoom: (amount) => set({ cmd: { type: 'zoom', amount, t: Date.now() } }),

  capture: 0,
  requestCapture: () => set({ capture: Date.now() }),

  toast: null,
  showToast: (text) => {
    set({ toast: { text, t: Date.now() } })
    setTimeout(() => {
      if (get().toast?.text === text) set({ toast: null })
    }, 3800)
  },
}))
