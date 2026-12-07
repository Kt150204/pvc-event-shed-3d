# PVC Event Shed: Interactive 3D

A browser-based, to-scale 3D model of an **80 × 160 ft white PVC event shed** with its full event set-up: red carpet, a **60 ft stage** with a central LED screen and lighting truss, two 8 × 6 ft side LED walls, two delay screens, a six-speaker audio system, a clear 10 ft central walkway, **two computed seating layouts (A: 1,528 chairs, B: 1,564 chairs, the maximum)**, ceiling lighting and stage flowers. Clients open a link on their phone, tablet or computer and can orbit, lift the roof, walk the red carpet at eye level and tap any element for details. Nothing needs to be installed.

![Interior, central walkway](screenshots/10-interior-walkway.jpg)

## Revision 2 (2026-12-08): seating and stage layout

The previous version (40 ft stage, 900 chairs) is preserved in `..\PVC_Event_Shed_backups\rev1_2026-12-08_40ft-stage_900-seats\`.

- **Stage** widened from 40 ft to **60 ft** (24 ft deep, 4 ft high), centred on the walkway. Central LED widened to ≈ 40 × 10 ft. The four truss towers now stand on the floor beside the stage (±32 ft), 19 ft high, below the ceiling lining. All 12 moving heads and 10 washes are spread along the wider spans. Flower banks run along the full stage front, and the urns stand on the deck corners.
- **Seating** is computed from the usable floor, not copied to a target. Two symmetrical blocks either side of a continuous **10 ft walkway**, with side aisles along the columns and two cross aisles. Chairs are left out only where equipment stands.
  - **Layout A:** 1,528 chairs (1.55 ft seats × 2.6 ft rows).
  - **Layout B:** 1,564 chairs (1.5 × 2.5 ft), the maximum.
  - **2,000 chairs do not fit:** they would need ≈ 142 ft of seating depth, and only 114 ft is available. See [verification/CAPACITY.md](verification/CAPACITY.md).
- **LED screens on ground-support truss stands.** Nothing hangs from the shed frame, which is not rated for rigging loads without an engineer's sign-off. Each stand is two box-truss towers on ballasted base plates, with rear stabilisers.
  - **Side LED walls:** on the stage wings, turned inward, bottom edge 9.5 ft.
  - **Delay screens (new, client request):** 8 × 6 ft, mid-hall on the floor at the outer edge of each block, facing the rear rows and turned 17° inward, bottom edge 7.5 ft. The side aisle stays clear.
  - Both pairs show a live camera feed of the stage.
- **Audio:**
  - The mains flank the stage front.
  - The fill and delay pairs stand in small cut-outs at the outer block edges, behind the cross aisles, reachable from the side aisle.
  - The FOH desk moved to the entrance foyer, off the walkway.
- **Viewer:**
  - A Seating A / B toggle (top centre); `?layout=B` opens Layout B.
  - Live chair counts, plus Walkway and Delay screen sections.
  - Labels mode shows the block counts, the walkway, the side and cross aisles, and the screens.
  - Downloads follow the selected layout.

The visual reference is the client sheet in [reference/reference-sheet.jpg](reference/reference-sheet.jpg).

The project is built with the same workflow as the Cradle Ceremony project (`Downloads\ritika3d`):

- **Stack:** Vite, React, React Three Fiber, drei, postprocessing and zustand.
- **Geometry and textures:** fully procedural.
- **Dimensions:** one layout file is the single source of truth, with every dimension flagged as confirmed or estimated.
- **Outputs:** Chrome-driven scripts produce the renders and the GLB and USDZ models, and a GitHub Pages deploy workflow is included.

## What's in the venue

| Area | Notes |
|---|---|
| PVC shed | 80 × 160 ft clear-span shed with no internal columns. 11 aluminium portal frames (≈ 250 × 120 mm profile) stand at ≈ 16 ft bays, tied by eave beams, a ridge purlin and 3 purlins per slope, with steel cable cross-bracing in the end bays. Every column stands on a steel base plate. |
| Roof | Gable (pitched) roof in white PVC fabric with a slight sag between frames. Aluminium keder caps run along every rafter and the ridge, with a PVC valance at the eaves. The stage-end gable is closed in PVC. The entrance gable is open below the eave and closed in PVC above it. |
| Interior finish | Pleated white ceiling lining, swagged between the frames, with a scalloped pelmet along each eave. White drapes are tied back between the columns (open sides, as in the reference). Each column has a fabric wrap and an amber uplighter, and a pleated white drape covers the back wall. |
| Red carpet | Wall-to-wall red carpet in 12 ft rolls, within the footprint. The size is adjustable. |
| Main stage | 60 ft wide, red-carpeted deck with a black velvet skirt and gold edge trim. Central carpeted steps lead up from the aisle. Banks of red, yellow and white flowers line the stage front, with flower urns at the corners and flower stands beside the screen. |
| Central LED screen | ≈ 40 × 10 ft, two-thirds of the stage width, in front of black masking, with pleated white drapes on either side. |
| Lighting truss | Four-tower ground-support box truss with the towers on the floor beside the stage, carrying 12 moving heads and 10 LED wash fixtures. |
| Side LED walls | Two 8 × 6 ft LED walls on ground-support truss stands on the front wings of the stage, turned inward toward the audience, showing the live stage feed. |
| Delay screens | Two 8 × 6 ft repeater screens on floor truss stands, halfway down the hall at the outer edge of each block. They face the rear rows, are turned inward, and show the live stage feed. |
| Audio | Six professional two-way speakers on tripods: a main left/right pair flanking the stage front, and a side-fill pair and a delay pair at the outer edge of the blocks. The front-of-house mixing desk is in the entrance foyer. |
| Seating | White-covered banquet chairs in two symmetrical blocks either side of the 10 ft walkway, with side aisles and two cross aisles. Layout A has 1,528 chairs; Layout B has 1,564, the maximum. |
| Lighting | Bell pendants along the ridge, globe pendants along each slope, column uplighters, and interior fill lights that stay on in daylight. |
| Entrance | Open gable end with tall flower urns. A paved approach runs from the compound gate. |

## Dimensions: what's confirmed and what's estimated

Units are feet. These come from the client brief:

- **PVC shed:** 80 ft wide × 160 ft long, height ≈ 20 ft
- **Main stage:** 60 ft wide (revision 2)
- **Central walkway:** 10 ft, continuous from the entrance to the stage
- **Seating:** ≈ 1,500 (Layout A); ≈ 2,000 only if feasible (it is not; Layout B is the 1,564-chair maximum)
- **Side LED walls:** 2, each 8 × 6 ft
- **Audio:** 6 professional speakers
- **Roof:** pitched (gable), white PVC fabric

**Dimension conflict.** The reference sheet itself is labelled 160 × 160 ft and 160 × 200 ft. The confirmed **80 × 160 ft** from the brief is used here.

**Height.** The sheet draws the "≈ 20 ft" height beside the side columns, so it is modelled as the **eave height**. The ridge rises above it at the roof pitch, to ≈ 33 ft. If 20 ft is meant as the ridge height, change `SHED.eaveHeight` (or `SHED.pitchDeg`) in the layout file and everything else follows.

Everything else is an estimate from the reference and standard event sizes. The app labels each one "Estimated" in the info cards, in the Dimensions & assumptions panel and in Labels mode:

| Item | Estimate |
|---|---|
| Roof pitch / ridge height | 18° / ≈ 33.0 ft |
| Frame bays | 10 bays at ≈ 16 ft (11 frames) |
| Red carpet | 80 × 160 ft (full floor), adjustable |
| Stage depth / height | ≈ 24 ft / ≈ 4 ft (5 risers) |
| Central LED screen | ≈ 40 × 10 ft, bottom 3 ft above the deck |
| Lighting truss | ≈ 65 × 23 ft, 19 ft high, towers beside the stage |
| Side LED walls | on truss stands on the stage wings, bottom edge ≈ 9.5 ft above the floor, turned 20° inward |
| Delay screens | 8 × 6 ft, on floor truss stands mid-hall, bottom edge ≈ 7.5 ft, turned 17° inward |
| Speaker positions | main pair flanking the stage front; side fills and delays at the outer block edges, behind the cross aisles |
| Chair footprint | 1.46 × 1.5 ft (compact banquet chair with cover) |
| Seating rules | 8 ft front clearance, side aisles ≥ 3.5 ft, 2 cross aisles × 4 ft, 10 ft entrance foyer, ≥ 12" clear between rows |

**Every position and size lives in one file**, [src/config/layout.js](src/config/layout.js). Change a number there and the model, labels, info cards, verification and exports update. The carpet is clamped so it can never exceed the shed footprint.

## Using the experience

- **Rotate:** drag. **Zoom:** pinch or scroll. **Pan:** two fingers or right-drag.
- **Section chips** (bottom) fly the camera to each element. Tapping an element in the 3D view does the same and opens its info card.
- **Camera rail:** Walk, Inside, Top, Front, Side, Reset, Zoom + and −.
- **Walk mode:** drag to look around, tap the carpet to walk there, or use the on-screen pad (WASD or arrow keys on desktop).
- **Top bar:** Day / Evening lighting, **Roof** (lift the roof for a cut-away view), Labels & dimensions (ruler), Full screen, and **⋯** for:
  - screenshot
  - GLB download
  - AR (USDZ)
  - graphics quality
  - assumptions

## Deliverables

| Deliverable | Where |
|---|---|
| Interactive 3D model (source, fully parametric) | `src/`, edit [src/config/layout.js](src/config/layout.js) |
| Editable 3D model (glTF binary, metres) | [public/models/pvc-event-shed.glb](public/models/pvc-event-shed.glb) (Layout A, ≈ 36 MB) and [pvc-event-shed-layoutB.glb](public/models/pvc-event-shed-layoutB.glb) (Layout B), grouped by part (structure, roof, stage, truss, screens, seating …) with named materials |
| Editable Blender file (imperial units) | [model/pvc-event-shed.blend](model/pvc-event-shed.blend), made from the GLBs. Layout A seating is in collection *Seating Layout A*; Layout B's is in the hidden collection *Seating Layout B*. Swap the two to change layouts. |
| AR model (iPhone / iPad Quick Look) | [pvc-event-shed.usdz](public/models/pvc-event-shed.usdz) and [pvc-event-shed-layoutB.usdz](public/models/pvc-event-shed-layoutB.usdz), 1:100 scale (the shed is ≈ 0.49 m long) |
| Presentation renders (31 views) | [screenshots/](screenshots/): exterior, plans of Layout A and B, a labelled plan, interior, stage, side and delay screens, close-ups, evening; contact sheet `00-contact-sheet.jpg` |
| Capacity calculation | [verification/CAPACITY.md](verification/CAPACITY.md): area breakdown, both layouts, maximum capacity, why 2,000 does not fit, sensitivity table |
| Verification report | [verification/REPORT.md](verification/REPORT.md) (+ `report.json`, `blender_check.json`, `exports_check.json`) |
| Reference | [reference/reference-sheet.jpg](reference/reference-sheet.jpg) |

## Run locally

Requires Node 18+.

```bash
npm install
npm run dev        # http://localhost:5173 (also shown on your LAN for phone testing)
npm run build      # production build in ./dist
npm run preview    # serve the production build
```

With `npm run dev` running, in a second terminal:

```bash
npm run verify          # checks the live model against the brief → verification/REPORT.md
npm run screenshots     # re-renders ./screenshots (1920 × 1080)
npm run export-models   # regenerates the GLB and USDZ for layouts A and B
```

Without the dev server:

```bash
npm run capacity                 # seating capacity → verification/CAPACITY.md
python scripts/check-exports.py  # checks the GLB / USDZ files → verification/exports_check.json
python scripts/contact-sheet.py  # rebuilds screenshots/00-contact-sheet.jpg (Pillow)
```

These scripts drive a locally installed Chrome or Edge. To rebuild the Blender file from a fresh GLB:

```bash
"C:/Program Files/Blender Foundation/Blender 5.1/blender.exe" -b --factory-startup --python scripts/glb-to-blend.py
```

## Verification

`npm run verify` measures the live scene, loading Layout A and then Layout B (63 checks). It checks:

- **Dimensions:** the 80 × 160 ft footprint, the 20 ft eave, the gable roof, the stage at exactly 60 ft and centred, the 2 × 8 × 6 ft LED walls, the 6 speakers, and the carpet within the footprint.
- **Screens:**
  - every screen faces the audience and is turned inward;
  - every stand rests on the floor or the deck, so nothing hangs from the shed;
  - every screen sits above head height.
- **Each layout:**
  - rendered chair count matches the computed layout;
  - lateral spacing is 1.5–2 ft;
  - row pitch and clearance between rows;
  - no chair overlaps another;
  - the left and right blocks are mirror images;
  - the walkway has no chairs in it and nothing physical in a 10 ft × 7 ft prism, with a self-test that the detector catches a test box;
  - side and cross aisles;
  - chairs are clear of the columns, stage, truss, speakers, screen stands, FOH desk and flowers.
- **Rig and integrity:** truss below the lining; no NaN, infinite or invalid normals; every mesh has a material; all parts present.

The exported files are checked independently:

- **Blender script:** 80.0 × 160.0 ft structure, 60.0 ft stage, and chair counts for both layouts (one welded seat per chair).
- **`check-exports.py`:** reads the GLB buffers and the USDZ geometry directly, for both layouts.

Results are in [verification/](verification/).

## Deploy

The site is fully static (HTML, JS and assets only; no server).

- **GitHub Pages:** pushing to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which builds and publishes. In the repo, set **Settings → Pages → Source: GitHub Actions** (one time).
- **Netlify / Vercel / any static host:** build command `npm run build`, output folder `dist`.

The build uses relative paths, so it also works from a sub-folder.

## Tech

- **Stack:** React, Vite, Three.js, React Three Fiber, drei, postprocessing
- **Geometry and textures:** fully procedural (canvas textures for the carpet, PVC, velvet, speaker grilles and the LED content), with no external model or texture downloads
- **Rendering:**
  - ACES tone mapping and bloom
  - a static shadow map, refreshed only when lighting or the roof changes
  - day / evening lighting, with an emissive PVC roof glow after dark
  - interior event lighting that stays on in daylight
- **Mobile:**
  - instanced chairs, fixtures and flowers
  - adaptive resolution
  - lighter flower meshes on phones
  - a "Battery" quality mode

## Project layout

```
src/config/layout.js     dimensions, positions, seating engine & layouts, section info, camera presets (single source of truth)
src/scene/Shed.jsx       portal frames, purlins, bracing, roof fabric, gables, lining, drapes
src/scene/Stage.jsx      stage, steps, central LED, masking, truss, moving heads, washes, stage flowers
src/scene/AV.jsx         side LED walls & delay screens on truss stands, six speakers, FOH desk
src/scene/Seating.jsx    red carpet, event chairs (layout A / B from the seating engine in layout.js)
src/scene/Lighting.jsx   pendants, uplighters, interior lights, entrance urns
src/scene/*.jsx          environment, camera rig, labels, experience
src/three/*.js           procedural geometry, materials, canvas textures, florals
src/ui/                  loader, intro, toolbar, info panel, walk pad
src/export.js            GLB / USDZ exporter (bakes instances, groups by part)
scripts/                 screenshots, model export, verification, capacity, export checks, GLB → .blend, contact sheet
```
