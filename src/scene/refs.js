/** Tiny shared refs between the 3D scene and the DOM UI (kept separate so the UI doesn't pull in three.js). */
export const sceneRef = { scene: null, gl: null, camera: null }
export const rig = { controls: null }
/** Walk input written by the on-screen pad & keyboard, read every frame by the camera rig. */
export const walkInput = { f: 0, s: 0, turn: 0 }
