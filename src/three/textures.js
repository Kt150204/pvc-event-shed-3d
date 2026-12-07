import * as THREE from 'three'
import { rng } from './util'

// All textures are generated procedurally on <canvas>: zero network requests, instant on mobile.
const cache = new Map()
const memo = (key, fn) => {
  if (!cache.has(key)) cache.set(key, fn())
  return cache.get(key)
}

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function tex(c, { repeat = [1, 1], srgb = true, aniso = 8, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.anisotropy = aniso
  t.generateMipmaps = mip
  t.needsUpdate = true
  return t
}

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`

/* ---------------- Lawn ---------------- */
export const grassTexture = (striped = false) =>
  memo('grass' + striped, () => {
    const S = 512
    const [c, g] = canvas(S, S)
    const r = rng(striped ? 11 : 12)
    g.fillStyle = striped ? '#4a7535' : '#466e33'
    g.fillRect(0, 0, S, S)
    if (striped) {
      g.fillStyle = 'rgba(255,255,220,0.045)'
      g.fillRect(0, 0, S / 2, S)
    }
    for (let i = 0; i < 26000; i++) {
      const x = r() * S
      const y = r() * S
      const l = 18 + r() * 22
      g.strokeStyle = hsl(80 + r() * 30, 28 + r() * 22, l, 0.55)
      g.lineWidth = 0.6 + r() * 0.8
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 5)
      g.stroke()
    }
    for (let i = 0; i < 60; i++) {
      const x = r() * S, y = r() * S, rad = 20 + r() * 60
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, r() > 0.5 ? 'rgba(20,45,10,0.10)' : 'rgba(150,190,90,0.07)')
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    return tex(c)
  })

/* ---------------- Red carpet: cut-pile fibres, 12-ft roll seams ----------------
   One tile = 12 × 12 ft (one roll width); UVs are in feet, so repeat = 1/12. */
export const carpetTexture = (seams = true) =>
  memo('carpet' + seams, () => {
    const S = 512
    const [c, g] = canvas(S, S)
    const r = rng(seams ? 41 : 42)
    g.fillStyle = '#a8121c'
    g.fillRect(0, 0, S, S)
    // fibre speckle
    const img = g.getImageData(0, 0, S, S)
    const d = img.data
    for (let i = 0; i < d.length; i += 4) {
      const k = 0.82 + r() * 0.3
      d[i] = Math.min(255, d[i] * k + r() * 10)
      d[i + 1] = d[i + 1] * k
      d[i + 2] = d[i + 2] * k + r() * 4
    }
    g.putImageData(img, 0, 0)
    // soft pile shading (brush marks)
    for (let i = 0; i < 90; i++) {
      const x = r() * S, y = r() * S, rad = 30 + r() * 80
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, r() > 0.5 ? 'rgba(60,0,6,0.10)' : 'rgba(255,90,90,0.05)')
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    if (seams) {
      // roll seam along one edge (rolls run the length of the shed)
      g.fillStyle = 'rgba(40,0,4,0.35)'
      g.fillRect(0, 0, 2, S)
    }
    return tex(c, { repeat: [1 / 12, 1 / 12] })
  })

/* ---------------- PVC fabric (outer roof): faint scrim weave ---------------- */
export const pvcTexture = () =>
  memo('pvc', () => {
    const S = 256
    const [c, g] = canvas(S, S)
    const r = rng(5)
    g.fillStyle = '#f7f7f5'
    g.fillRect(0, 0, S, S)
    g.strokeStyle = 'rgba(160,165,170,0.08)'
    g.lineWidth = 1
    for (let i = 0; i < S; i += 4) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke()
      g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke()
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * S, y = r() * S, rad = 20 + r() * 50
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, 'rgba(200,200,195,0.035)')
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    return tex(c, { repeat: [1 / 6, 1 / 6] })
  })

/* ---------------- Black velvet (stage skirt / masking): vertical folds ---------------- */
export const velvetTexture = () =>
  memo('velvet', () => {
    const W = 256, H = 64
    const [c, g] = canvas(W, H)
    const gr = g.createLinearGradient(0, 0, W, 0)
    for (let i = 0; i <= 16; i++) {
      const l = 6 + 7 * (0.5 + 0.5 * Math.sin((i / 16) * Math.PI * 8))
      gr.addColorStop(i / 16, `rgb(${l},${l},${l + 1})`)
    }
    g.fillStyle = gr
    g.fillRect(0, 0, W, H)
    return tex(c, { repeat: [1 / 4, 1] })
  })

/* ---------------- Speaker grille: perforated steel ---------------- */
export const grilleTexture = () =>
  memo('grille', () => {
    const S = 128
    const [c, g] = canvas(S, S)
    g.fillStyle = '#26282b'
    g.fillRect(0, 0, S, S)
    g.fillStyle = '#0b0c0d'
    for (let y = 4; y < S; y += 8) for (let x = (y / 8) % 2 ? 8 : 4; x < S; x += 8) {
      g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill()
    }
    return tex(c, { repeat: [3, 5] })
  })

/* ---------------- Central LED content: an original sunrise landscape with a blossom tree ----------------
   Drawn at the screen's 32:10 aspect.                                                                     */
export const ledLandscapeTexture = () =>
  memo('ledLandscape', () => {
    const W = 1600, H = 500
    const [c, g] = canvas(W, H)
    const r = rng(77)
    // sky
    const sky = g.createLinearGradient(0, 0, 0, H * 0.62)
    sky.addColorStop(0, '#2a4fb8')
    sky.addColorStop(0.45, '#7b6bd6')
    sky.addColorStop(0.75, '#f39ab4')
    sky.addColorStop(1, '#ffd38a')
    g.fillStyle = sky
    g.fillRect(0, 0, W, H)
    // sun glow
    const sun = g.createRadialGradient(W * 0.36, H * 0.56, 4, W * 0.36, H * 0.56, 300)
    sun.addColorStop(0, 'rgba(255,250,225,1)')
    sun.addColorStop(0.12, 'rgba(255,226,150,0.9)')
    sun.addColorStop(1, 'rgba(255,190,120,0)')
    g.fillStyle = sun
    g.fillRect(0, 0, W, H)
    // clouds
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = 30 + r() * H * 0.3, w = 60 + r() * 160
      g.fillStyle = `rgba(255,${220 + r() * 30},${230 + r() * 20},${0.18 + r() * 0.2})`
      g.beginPath(); g.ellipse(x, y, w, w * 0.18, 0, 0, Math.PI * 2); g.fill()
    }
    // mountain ranges
    const ridge = (base, amp, col, seed) => {
      const rr = rng(seed)
      g.fillStyle = col
      g.beginPath()
      g.moveTo(0, H)
      let y = base
      for (let x = 0; x <= W; x += 20) {
        y = base - amp * (0.5 + 0.5 * Math.sin(x * 0.006 + seed)) - rr() * amp * 0.3
        g.lineTo(x, y)
      }
      g.lineTo(W, H)
      g.fill()
    }
    ridge(H * 0.6, 70, '#8a7ad0', 1)
    ridge(H * 0.66, 55, '#5f6fbf', 2)
    // rolling hills
    const hill = (cx, cy, rx, ry, c0, c1) => {
      const gr = g.createLinearGradient(0, cy - ry, 0, cy + ry)
      gr.addColorStop(0, c0)
      gr.addColorStop(1, c1)
      g.fillStyle = gr
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill()
    }
    hill(W * 0.2, H * 0.92, W * 0.45, H * 0.26, '#6fbf4a', '#2f7a2a')
    hill(W * 0.8, H * 0.95, W * 0.5, H * 0.28, '#7fcc55', '#2b6e2a')
    hill(W * 0.55, H * 1.02, W * 0.5, H * 0.24, '#94d266', '#3c8a33')
    // river
    g.fillStyle = 'rgba(150,220,255,0.75)'
    g.beginPath()
    g.moveTo(W * 0.36 - 10, H * 0.7)
    g.bezierCurveTo(W * 0.42, H * 0.8, W * 0.28, H * 0.9, W * 0.34, H)
    g.lineTo(W * 0.46, H)
    g.bezierCurveTo(W * 0.4, H * 0.9, W * 0.47, H * 0.8, W * 0.36 + 10, H * 0.7)
    g.fill()
    // blossom tree (centre-right)
    const tx = W * 0.6, ty = H * 0.86
    g.strokeStyle = '#4a2a1c'
    g.lineCap = 'round'
    const branch = (x, y, len, ang, w, depth) => {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len
      g.lineWidth = w
      g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke()
      if (depth > 0) {
        branch(x2, y2, len * 0.72, ang - 0.45 - r() * 0.2, w * 0.68, depth - 1)
        branch(x2, y2, len * 0.72, ang + 0.45 + r() * 0.2, w * 0.68, depth - 1)
      }
    }
    branch(tx, ty, 110, -Math.PI / 2, 30, 5)
    const blobs = [['#ff6fa8', 0.85], ['#ffb3d1', 0.8], ['#ff9a5c', 0.6], ['#e070ff', 0.6], ['#ffffff', 0.6], ['#ffd25c', 0.5]]
    // canopy: soft shaded clusters, then fine blossom dots on top
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r())
      const x = tx + Math.cos(a) * d * 280, y = ty - 250 + Math.sin(a) * d * 115
      const rad = 30 + r() * 45
      const gr = g.createRadialGradient(x, y - rad * 0.3, 0, x, y, rad)
      gr.addColorStop(0, r() > 0.5 ? 'rgba(255,150,195,0.9)' : 'rgba(250,120,170,0.9)')
      gr.addColorStop(1, 'rgba(160,50,120,0)')
      g.fillStyle = gr
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    for (let i = 0; i < 2600; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r())
      const x = tx + Math.cos(a) * d * 300, y = ty - 250 + Math.sin(a) * d * 130
      const [col, al] = blobs[(r() * blobs.length) | 0]
      g.fillStyle = col
      g.globalAlpha = al * 0.8
      g.beginPath(); g.arc(x, y, 2 + r() * 6, 0, Math.PI * 2); g.fill()
    }
    g.globalAlpha = 1
    // foreground flowers
    for (let i = 0; i < 900; i++) {
      const x = r() * W, y = H * 0.8 + r() * H * 0.2
      g.fillStyle = ['#ff5a8a', '#ffd34d', '#ffffff', '#c86bff', '#ff8a3d'][(r() * 5) | 0]
      g.beginPath(); g.arc(x, y, 2 + r() * 5, 0, Math.PI * 2); g.fill()
    }
    // light sparkle
    for (let i = 0; i < 120; i++) {
      const x = r() * W, y = r() * H * 0.6, rad = 1 + r() * 3
      const gr = g.createRadialGradient(x, y, 0, x, y, rad * 4)
      gr.addColorStop(0, 'rgba(255,255,240,0.9)')
      gr.addColorStop(1, 'rgba(255,255,240,0)')
      g.fillStyle = gr
      g.fillRect(x - rad * 4, y - rad * 4, rad * 8, rad * 8)
    }
    const t = tex(c)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    return t
  })

/* ---------------- Side LED content: an original blossom close-up (8:6) ---------------- */
export const ledBlossomTexture = () =>
  memo('ledBlossom', () => {
    const W = 800, H = 600
    const [c, g] = canvas(W, H)
    const r = rng(88)
    const bg = g.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.7)
    bg.addColorStop(0, '#4b3aa8')
    bg.addColorStop(0.6, '#1f2a78')
    bg.addColorStop(1, '#0b1238')
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    // bokeh
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = r() * H, rad = 6 + r() * 30
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, `rgba(${200 + r() * 55},${150 + r() * 80},255,0.35)`)
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    // leaves
    for (let i = 0; i < 14; i++) {
      const x = r() * W, y = H * 0.55 + r() * H * 0.45
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2)
      const gr = g.createLinearGradient(-60, 0, 60, 0)
      gr.addColorStop(0, '#1f7a3a'); gr.addColorStop(1, '#6fd16b')
      g.fillStyle = gr
      g.beginPath(); g.ellipse(0, 0, 70, 22, 0, 0, Math.PI * 2); g.fill()
      g.restore()
    }
    const bloom = (x, y, R, petals, c0, c1) => {
      for (let k = 0; k < 2; k++) {
        const rr = R * (k ? 0.62 : 1)
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * Math.PI * 2 + k * 0.3
          g.save(); g.translate(x, y); g.rotate(a)
          const gr = g.createLinearGradient(0, 0, rr, 0)
          gr.addColorStop(0, c1); gr.addColorStop(1, c0)
          g.fillStyle = gr
          g.beginPath(); g.ellipse(rr * 0.55, 0, rr * 0.55, rr * 0.2, 0, 0, Math.PI * 2); g.fill()
          g.restore()
        }
      }
      const cg = g.createRadialGradient(x, y, 0, x, y, R * 0.2)
      cg.addColorStop(0, '#fff3a0'); cg.addColorStop(1, '#f0a020')
      g.fillStyle = cg
      g.beginPath(); g.arc(x, y, R * 0.2, 0, Math.PI * 2); g.fill()
    }
    bloom(W * 0.3, H * 0.42, 190, 10, '#f7a8e8', '#b13fd0')
    bloom(W * 0.72, H * 0.6, 160, 9, '#ffc3ec', '#d0458f')
    bloom(W * 0.62, H * 0.2, 90, 8, '#e3b8ff', '#8b47d8')
    bloom(W * 0.1, H * 0.82, 100, 9, '#ffb8d8', '#c43f86')
    bloom(W * 0.92, H * 0.18, 70, 8, '#f2c6ff', '#9f50e0')
    const t = tex(c)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    return t
  })

/* ---------------- Side / delay LED content: live camera feed of the stage (8:6) ----------------
   A stylised IMAG shot: the central LED, the truss lights, two performers on the red deck,
   the flower banks along the stage front, a LIVE tag and a lower-third.                      */
export const ledFeedTexture = () =>
  memo('ledFeed', () => {
    const W = 800, H = 600
    const [c, g] = canvas(W, H)
    const r = rng(31)
    g.fillStyle = '#07060c'
    g.fillRect(0, 0, W, H)
    // the central LED screen behind the performers (reuses the stage content)
    const land = ledLandscapeTexture().image
    g.drawImage(land, 0, 0, land.width, land.height, -40, 70, W + 80, (W + 80) * (land.height / land.width))
    g.fillStyle = 'rgba(5,4,10,0.25)'
    g.fillRect(0, 70, W, 280)
    // black masking edges + truss line with moving-head beams
    g.fillStyle = '#0c0a12'
    g.fillRect(0, 0, W, 70)
    g.strokeStyle = '#8a8f99'; g.lineWidth = 6
    g.beginPath(); g.moveTo(0, 52); g.lineTo(W, 52); g.stroke()
    const beams = ['255,210,122', '122,140,255', '255,106,213', '255,255,255', '180,108,255', '111,224,255']
    for (let i = 0; i < 6; i++) {
      const x = 70 + i * 132, tx = x + (r() - 0.5) * 260
      const gr = g.createLinearGradient(x, 56, tx, H * 0.75)
      gr.addColorStop(0, `rgba(${beams[i]},0.55)`); gr.addColorStop(1, `rgba(${beams[i]},0)`)
      g.fillStyle = gr
      g.beginPath(); g.moveTo(x - 6, 56); g.lineTo(x + 6, 56); g.lineTo(tx + 70, H * 0.75); g.lineTo(tx - 70, H * 0.75); g.fill()
      g.fillStyle = `rgba(${beams[i]},1)`
      g.beginPath(); g.arc(x, 62, 9, 0, Math.PI * 2); g.fill()
    }
    // red carpeted deck in perspective
    const deck = g.createLinearGradient(0, 360, 0, 470)
    deck.addColorStop(0, '#7a0f18'); deck.addColorStop(1, '#b0182a')
    g.fillStyle = deck
    g.beginPath(); g.moveTo(0, 380); g.lineTo(W, 380); g.lineTo(W, 470); g.lineTo(0, 470); g.fill()
    g.fillStyle = '#d8b25a'; g.fillRect(0, 466, W, 6) // gold trim
    // two performers (silhouettes with a warm key light)
    const figure = (x, s, col, lean) => {
      g.save(); g.translate(x, 380); g.scale(s, s); g.rotate(lean)
      const sp = g.createRadialGradient(0, -40, 10, 0, -40, 160)
      sp.addColorStop(0, 'rgba(255,230,190,0.35)'); sp.addColorStop(1, 'rgba(255,230,190,0)')
      g.fillStyle = sp; g.fillRect(-170, -210, 340, 230)
      g.fillStyle = col
      g.beginPath(); g.ellipse(0, -150, 15, 18, 0, 0, Math.PI * 2); g.fill() // head
      g.beginPath(); g.moveTo(-26, -128); g.quadraticCurveTo(0, -138, 26, -128); g.lineTo(44, 0); g.lineTo(-44, 0); g.closePath(); g.fill() // body / dress
      g.lineWidth = 9; g.strokeStyle = col; g.lineCap = 'round'
      g.beginPath(); g.moveTo(-22, -122); g.quadraticCurveTo(-58, -96, -66, -150); g.stroke() // raised arm
      g.beginPath(); g.moveTo(22, -122); g.quadraticCurveTo(48, -90, 40, -70); g.stroke()
      g.restore()
    }
    figure(W * 0.4, 1.05, '#2a0a2e', -0.04)
    figure(W * 0.6, 1.1, '#3b0f14', 0.05)
    // flower banks along the stage front (red, yellow, white)
    const pal = ['#d81b2c', '#f3c623', '#fff4e6', '#e2483a', '#ffd44f']
    for (let i = 0; i < 260; i++) {
      const x = r() * W, y = 470 + r() * 70 - Math.sin((x / W) * Math.PI * 6) * 8
      g.fillStyle = pal[(r() * pal.length) | 0]
      g.beginPath(); g.arc(x, y, 7 + r() * 9, 0, Math.PI * 2); g.fill()
    }
    g.fillStyle = '#1f5a2a'
    g.fillRect(0, 540, W, 60)
    for (let i = 0; i < 120; i++) {
      g.fillStyle = r() > 0.5 ? '#2e7a3a' : '#16442a'
      g.beginPath(); g.ellipse(r() * W, 540 + r() * 50, 16, 6, r() * 3, 0, Math.PI * 2); g.fill()
    }
    // lower third + LIVE tag
    g.fillStyle = 'rgba(12,8,18,0.72)'
    g.fillRect(40, 500, 430, 58)
    g.fillStyle = '#c8102e'; g.fillRect(40, 500, 8, 58)
    g.fillStyle = '#ffffff'; g.font = '600 30px Jost, Arial, sans-serif'
    g.fillText('LIVE FROM THE MAIN STAGE', 62, 540)
    g.fillStyle = '#c8102e'
    g.beginPath(); g.roundRect ? g.roundRect(W - 150, 24, 112, 44, 8) : g.rect(W - 150, 24, 112, 44); g.fill()
    g.fillStyle = '#fff'; g.font = '700 26px Jost, Arial, sans-serif'
    g.beginPath(); g.arc(W - 128, 46, 8, 0, Math.PI * 2); g.fill()
    g.fillText('LIVE', W - 112, 56)
    // LED pixel grid (subtle)
    g.fillStyle = 'rgba(0,0,0,0.12)'
    for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H)
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1)
    const t = tex(c)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    return t
  })

/* ---------------- Soft glow disc (uplight pools on the PVC) ---------------- */
export const glowDiscTexture = () =>
  memo('glowDisc', () => {
    const S = 128
    const [c, g] = canvas(S, S)
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.4, 'rgba(255,255,255,0.45)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, S, S)
    const t = tex(c, { mip: true })
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    return t
  })
