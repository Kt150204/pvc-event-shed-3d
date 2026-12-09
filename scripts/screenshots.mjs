/**
 * Captures presentation renders into ./screenshots.
 * Usage:  npm run dev   (in another terminal)   then   npm run screenshots [url] [only-prefix]
 */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { launch, openVenue } from './browser.mjs'

const url = process.argv[2] || 'http://localhost:5173/'
const only = process.argv[3]
const dir = new URL('../screenshots/', import.meta.url)
fs.mkdirSync(dir, { recursive: true })
const look = (p, t) => `window.__rig.controls.setLookAt(${p.join(',')}, ${t.join(',')}, true)`
const shots = [
  // exterior, day
  ['01-exterior-aerial', (s) => s.view('aerial')],
  ['02-exterior-entrance', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([34, 9, 168], [0, 12, 40]) }],
  ['03-exterior-side', (s) => s.view('side')],
  ['04-structure-frames', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([62, 30, 118], [0, 14, 20]) }],
  // plans (roof lifted): Layout A, Layout B, labelled
  ['05-plan-layoutA', (s) => { s.setSeatLayout('A'); s.toggleRoof(); s.view('top') }],
  ['06-plan-layoutB', (s) => { s.setSeatLayout('B') }],
  ['07-plan-labelled', (s) => { s.setSeatLayout('A'); s.toggleLabels() }],
  ['08-aerial-cutaway', (s) => { s.toggleLabels(); s.view('aerial') }],
  ['09-exterior-rear', (s) => { s.toggleRoof(); eval(LOOK1) }, { LOOK1: look([-78, 16, -150], [0, 12, -40]) }],
  // interior, day
  ['10-interior-walkway', (s) => s.view('inside')],
  ['11-stage', (s) => s.select('stage')],
  ['12-led-truss', (s) => s.select('led')],
  ['13-stage-flowers', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([-16, 6, -36], [-8, 2.5, -52]) }],
  ['14-side-led-left', (s) => s.select('ledLeft')],
  ['15-side-led-right', (s) => s.select('ledRight')],
  ['16-delay-screen-left', (s) => s.select('delayLeft')],
  ['17-delay-screens-rear-rows', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([-9, 5.2, 52], [0, 8.5, 4]) }],
  ['18-delay-stage-closeup', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([-17, 7, 31], [-28.7, 5.5, 13]) }],
  ['19-audio', (s) => s.select('audio')],
  ['20-pa-flown-and-stacked', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([-9, 6.5, -33], [-22, 7.5, -52]) }],
  ['21-seating', (s) => s.select('seating')],
  ['22-chairs-closeup', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([8, 5.2, 10], [-2, 1.5, -6]) }],
  ['23-interior-layoutB', (s) => { s.setSeatLayout('B'); s.view('inside') }],
  ['24-ceiling-lighting', (s) => { s.setSeatLayout('A'); s.select('lighting') }],
  ['25-view-from-stage', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([0, 10, -54], [0, 5, 60]) }],
  ['26-foh-behind-delay-left', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([-13, 8.5, -4], [-29, 4, 7.5]) }],
  ['27-walkthrough', (s) => s.setMode('walk')],
  // evening
  ['28-exterior-evening', (s) => { s.setMode('orbit'); s.toggleNight(); s.view('aerial') }],
  ['29-entrance-evening', (s) => { s.clearSelection(); eval(LOOK1) }, { LOOK1: look([34, 9, 168], [0, 12, 40]) }],
  ['30-interior-evening', (s) => s.view('inside')],
  ['31-stage-evening', (s) => s.select('stage')],
]
const browser = await launch()
const page = await openVenue(browser, url, { viewport: { width: 1920, height: 1080 } })
await page.evaluate(() => window.__venue.getState().enter())
await page.addStyleTag({ content: '.hud{display:none!important}' }) // clean renders without UI
await page.waitForTimeout(2000)
for (const [name, fn, vars = {}] of shots) {
  const src = fn.toString().replace(/eval\((\w+)\)/g, (_, k) => vars[k])
  await page.evaluate(`(${src})(window.__venue.getState())`)
  await page.waitForTimeout(3200)
  if (only && !name.startsWith(only)) continue
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.jpg`, dir)), type: 'jpeg', quality: 90 })
  console.log('saved', name)
}
await browser.close()
