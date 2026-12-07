/**
 * Regenerates the GLB and USDZ models from the live scene, one pair per seating layout:
 *   public/models/pvc-event-shed.glb / .usdz           (Layout A, the default)
 *   public/models/pvc-event-shed-layoutB.glb / .usdz   (Layout B, maximum)
 * Usage:  npm run dev   (in another terminal)   then   npm run export-models [url]
 */
import fs from 'node:fs'
import { launch, openVenue } from './browser.mjs'

const url = process.argv[2] || 'http://localhost:5173/'
const out = new URL('../public/models/', import.meta.url)
fs.mkdirSync(out, { recursive: true })
const browser = await launch()
const page = await openVenue(browser, url, { viewport: { width: 1200, height: 800 } })
for (const layout of ['A', 'B']) {
  const name = layout === 'A' ? 'pvc-event-shed' : `pvc-event-shed-layout${layout}`
  await page.evaluate(async (layout) => {
    window.__venue.getState().setSeatLayout(layout)
    for (let i = 0; i < 8; i++) await new Promise((r) => requestAnimationFrame(r))
  }, layout)
  for (const kind of ['glb', 'usdz']) {
    const b64 = await page.evaluate(async (kind) => {
      const ex = await import('/src/export.js')
      const { sceneRef } = await import('/src/scene/refs.js')
      const blob = kind === 'glb' ? await ex.exportGLB(sceneRef.scene, { save: false }) : await ex.exportUSDZ(sceneRef.scene, { save: false })
      const buf = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000))
      return btoa(s)
    }, kind)
    const buf = Buffer.from(b64, 'base64')
    fs.writeFileSync(new URL(`${name}.${kind}`, out), buf)
    console.log(`${name}.${kind}: ${(buf.length / 1e6).toFixed(1)} MB (layout ${layout})`)
  }
}
await browser.close()
