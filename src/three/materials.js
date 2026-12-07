import * as THREE from 'three'
import { carpetTexture, glowDiscTexture, grilleTexture, ledBlossomTexture, ledFeedTexture, ledLandscapeTexture, pvcTexture, velvetTexture } from './textures'

const std = (o) => new THREE.MeshStandardMaterial(o)

/* ------------------------------------------------------------------
   Glow materials: emissive LEDs, screens, bulbs. Brightness is scaled
   by time of day (subtle in daylight, blooming at night).
------------------------------------------------------------------- */
const glowRegistry = []
let NIGHT = false
function applyGlow(m) {
  const { base, day, uniform } = m.userData.glow
  const k = NIGHT ? 1 : day
  if (uniform) m.uniforms.uGlow.value = k
  else m.color.setRGB(base[0] * k, base[1] * k, base[2] * k)
}
export function glow(r, g, b, { day = 0.35, opacity = 1, side = THREE.FrontSide, map = null, blending, depthWrite = true } = {}) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false, side, transparent: opacity < 1 || !!blending, opacity, map })
  if (blending) m.blending = blending
  m.depthWrite = depthWrite
  m.userData.glow = { base: [r, g, b], day }
  glowRegistry.push(m)
  applyGlow(m)
  return m
}
export function registerGlow(material, base, day = 0.35) {
  material.userData.glow = { base, day, uniform: true }
  glowRegistry.push(material)
  applyGlow(material)
  return material
}
export function setGlowLevel(night) {
  NIGHT = night
  for (const m of glowRegistry) applyGlow(m)
}

/* ---------------- Shared palette ---------------- */
export const M = {
  // PVC shed
  pvc: std({ map: pvcTexture(), color: '#f4f4f2', roughness: 0.5, metalness: 0, side: THREE.DoubleSide, emissive: '#ffe2b8', emissiveIntensity: 0 }),
  lining: std({ color: '#fbf8f2', roughness: 0.92, side: THREE.DoubleSide, emissive: '#ffe9cc', emissiveIntensity: 0.16 }),
  drape: std({ color: '#fbf7ef', roughness: 0.9, side: THREE.DoubleSide }),
  alu: std({ color: '#e4e7ea', metalness: 0.75, roughness: 0.32 }),
  aluPainted: std({ color: '#f1f1ef', metalness: 0.25, roughness: 0.4 }),
  steel: std({ color: '#5d6269', metalness: 0.8, roughness: 0.45 }),
  cable: std({ color: '#3a3d42', metalness: 0.7, roughness: 0.4 }),
  columnWrap: std({ color: '#fbf8f1', roughness: 0.88 }),
  // floor & stage
  carpet: std({ map: carpetTexture(true), color: '#ffffff', roughness: 0.98 }),
  stageCarpet: std({ map: carpetTexture(false), color: '#e0c0c0', roughness: 0.98 }),
  velvet: std({ map: velvetTexture(), color: '#ffffff', roughness: 0.95 }),
  masking: std({ color: '#0b0b0d', roughness: 0.96 }),
  gold: std({ color: '#d8b25c', metalness: 1, roughness: 0.28 }),
  goldSatin: std({ color: '#caa457', metalness: 0.85, roughness: 0.42 }),
  ivory: std({ color: '#ece4d4', roughness: 0.55 }),
  // AV
  truss: std({ color: '#c9ccd1', metalness: 0.9, roughness: 0.35 }),
  black: std({ color: '#141414', roughness: 0.55 }),
  blackGloss: std({ color: '#0d0d0f', roughness: 0.25, metalness: 0.3 }),
  grille: std({ map: grilleTexture(), color: '#ffffff', roughness: 0.6, metalness: 0.5 }),
  speakerCone: std({ color: '#2a2a2a', roughness: 0.9 }),
  ledFrame: std({ color: '#1a1b1e', roughness: 0.5, metalness: 0.4 }),
  // seating
  chairCover: std({ color: '#f5f2ec', roughness: 0.9 }),
  chairSeat: std({ color: '#fbf9f5', roughness: 0.85 }),
  chairLeg: std({ color: '#c8c8c8', metalness: 0.8, roughness: 0.35 }),
  // decor
  urn: std({ color: '#f3efe6', roughness: 0.35 }),
  leaf: std({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide }),
  // site
  trunk: std({ color: '#4a3524', roughness: 0.95 }),
  foliage: std({ color: '#4b6a36', roughness: 0.95 }),
  wall: std({ color: '#c9c6bf', roughness: 0.9 }),
  wallCap: std({ color: '#a9a69f', roughness: 0.85 }),
  paving: std({ color: '#a39d92', roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  hit: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
}

/* emissive-map materials also scale with time of day:  [material, day, night] */
const emissiveRegistry = [
  [M.pvc, 0, 0.42], // the PVC roof glows from inside after dark
  [M.lining, 0.16, 0.24],
]
export function setEmissiveLevel(night) {
  for (const [m, d, n] of emissiveRegistry) m.emissiveIntensity = night ? n : d
}

/* ---------------- Glow presets ---------------- */
export const G = {
  warm: glow(4.0, 2.6, 1.1, { day: 0.45 }), // LED strips
  bulb: glow(5.0, 3.8, 2.0, { day: 0.75 }), // pendant lamps
  amber: glow(4.2, 2.2, 0.7, { day: 0.6 }), // uplighter lenses
  white: glow(4, 4, 4, { day: 0.7 }), // wash fixture lenses
  ledMain: glow(1.25, 1.25, 1.25, { day: 1, map: ledLandscapeTexture() }),
  ledSide: glow(1.25, 1.25, 1.25, { day: 1, map: ledBlossomTexture() }),
  ledFeed: glow(1.25, 1.25, 1.25, { day: 1, map: ledFeedTexture() }), // side & delay screens: live stage feed
  // soft additive washes (uplight pools on column wraps), not exported
  wash: glow(1.0, 0.62, 0.3, { day: 0.55, map: glowDiscTexture(), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
}

/* readable material names in exported models (GLB / USDZ) */
for (const [k, m] of Object.entries(M)) m.name ||= k
for (const [k, m] of Object.entries(G)) m.name ||= 'glow-' + k
