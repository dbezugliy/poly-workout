// The looping pictures on exercise tickets. Each loop is drawn once into a sheet of small frames, then replayed.
import * as THREE from 'three'
import { Rig, liveliness, GRAY } from './rig.js'
import { muscleFigure } from './anatomy.js'
import { Gear } from './gear.js'
import { BY_ID, clipAt, settle } from './exercises.js'
import { FINISHES } from './finish.js'
import { psxScene } from './psx.js'

const CELL = 112, COLS = 6, ROWS = 4, FRAMES = COLS * ROWS
const BIG = 288     // ids that start with b: are drawn larger, for the held-up ticket
/** Who takes the other part in a celebration for two while no friend is linked. */
export const STAND_IN = { ...GRAY, skin: '#a56a43', hair: '#23181c', style: 2, eyes: 1, mouth: 1, top: '#35c4ff', bottom: '#2b2d3a', accent: '#ffc62b' }
let gl, scene, cam, rig, mate, disc, look = GRAY, style = 'poly'
const sizeOf = (id) => (id.startsWith('b:') ? (style === 'psx' ? 168 : BIG) : CELL), plain = (id) => id.replace(/^b:/, '')
export const sheets = new Map()
const live = new Set()

const HERE = { x: 0, z: 0, turn: 0 }
function setup() {
  gl = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  gl.setPixelRatio(1); gl.setScissorTest(true)
  scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#c98a6a', 2))
  const sun = new THREE.DirectionalLight('#fff3d0', 2.4); sun.position.set(2, 4, 3); scene.add(sun)
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30)
  rig = new Rig(look); wear(); scene.add(rig.group)
  disc = new THREE.Mesh(new THREE.CircleGeometry(1, 9), new THREE.MeshBasicMaterial({ color: '#1b1e2e', transparent: true, opacity: 0.22 })); disc.rotation.x = -Math.PI / 2
  scene.add(disc)
}

const DUMMY = new THREE.MeshLambertMaterial({ color: '#a4a4a4', flatShading: true, side: THREE.DoubleSide })
/** In the plain theme everyone is the same gray figure, without a face or clothes. */
function wear() {
  rig.setLook(style === 'plain' ? GRAY : look)
  if (style === 'plain') { rig.head.userData.face.visible = false; rig.group.traverse((o) => { if (o.isMesh) o.material = DUMMY }) }
}
/** 'poly', 'psx' or 'plain'. Every loop is drawn again. */
export function setTicketStyle(next) { if (next === style) return; style = next; sheets.clear(); if (rig) wear(); document.querySelectorAll('canvas[data-ex]').forEach((c) => { c.width = c.height = sizeOf(c.dataset.ex) }) }

function shoot(id, frame) {
  const n = sizeOf(id)
  if (style === 'psx') psxScene('ticket', n, n)
  gl.setSize(n * COLS, n * ROWS, false)
  for (let f = 0; f < FRAMES; f++) {
    frame(f / FRAMES)
    const x = (f % COLS) * n, y = (ROWS - 1 - Math.floor(f / COLS)) * n
    gl.setViewport(x, y, n, n); gl.setScissor(x, y, n, n); gl.render(scene, cam)
  }
  const out = document.createElement('canvas'); out.width = n * COLS; out.height = n * ROWS
  out.getContext('2d').drawImage(gl.domElement, 0, 0)
  sheets.set(id, out)
}
/** Frees the large pictures once the held-up ticket is put down. */
export function dropBig() { for (const k of sheets.keys()) if (k.startsWith('b:')) sheets.delete(k) }

/** The back of a ticket: the front and back of a figure, with the muscles this move trains in red. */
function bakeMuscles(id) {
  const fig = new THREE.Group(), front = muscleFigure(plain(id).slice(2), style === 'plain'), back = front.clone()
  front.position.x = -0.42; back.position.x = 0.42; fig.add(front, back)
  rig.group.visible = disc.visible = false
  scene.add(fig)
  cam.position.set(0, 1.05, 3.75); cam.lookAt(0, 0.91, 0)
  shoot(id, (t) => { const sway = Math.sin(t * Math.PI * 2) * 0.55; front.rotation.y = sway; back.rotation.y = Math.PI + sway })
  scene.remove(fig); fig.traverse((o) => o.geometry?.dispose())
  rig.group.visible = true
}

function bake(id) {
  if (!gl) setup()
  if (plain(id).startsWith('m:')) return bakeMuscles(id)
  if (plain(id).startsWith('f:')) return bakeFinish(id)
  const ex = BY_ID[plain(id)], gear = new Gear(ex)
  scene.add(gear.group)
  const pose = (t) => { const [src, k] = clipAt(ex, t); rig.apply(liveliness(src.base, src.keys, k)); gear.update(rig.hands, t, rig.joints); for (const g of [rig.group, gear.group]) { settle(g, HERE, ex, t); g.updateMatrixWorld() } }
  const pts = []
  for (let i = 0; i < 10; i++) { pose(i / 10); pts.push(...rig.points().map((p) => rig.group.localToWorld(p))); if (gear.bar) for (const s of [-1, 1]) pts.push(gear.bar.position.clone().add(new THREE.Vector3(s * (ex.gear.bar === 'smith' ? 0.6 : 0.3), 0, 0))) }
  aim(pts, ex.az, ex.el, !ex.gear.hang)
  shoot(id, pose)
  scene.remove(gear.group); gear.dispose(); rig.group.position.set(0, 0, 0); rig.group.rotation.y = 0
}
/** Points the camera so everything in pts fits, with a shadow underneath. */
function aim(pts, azimuth, height, shadow) {
  const box = new THREE.Box3().setFromPoints(pts), c = box.getCenter(new THREE.Vector3())
  const az = (azimuth * Math.PI) / 180, el = (height * Math.PI) / 180
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  // Move the camera back until every point fits, and centre what it sees.
  let d = 3
  for (let k = 0; k < 6; k++) {
    cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld()
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9
    for (const p of pts) { const v = p.clone().project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) }
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1)
    const w = d * Math.tan((15 * Math.PI) / 180)
    c.addScaledVector(right, ((x0 + x1) / 2) * w).addScaledVector(up, ((y0 + y1) / 2) * w)
    d *= Math.max(x1 - x0, y1 - y0) / 2 / 0.84
  }
  cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c)
  disc.position.set(box.getCenter(new THREE.Vector3()).x, 0.002, box.getCenter(new THREE.Vector3()).z)
  const s = box.getSize(new THREE.Vector3()); disc.scale.set(s.x / 2 + 0.12, s.z / 2 + 0.12, 1); disc.visible = shadow && style !== 'plain'
}
/** A celebration for the gallery. */
function bakeFinish(id) {
  const c = FINISHES[plain(id).slice(2)], parts = c.duo ? [...c.duo] : [c], pts = []
  if (c.duo) { mate ??= new Rig(STAND_IN); scene.add(mate.group) }
  const cast = parts.map((part, i) => [i ? mate : rig, part])
  for (const [r, part] of cast) { const [x, z, turn] = part.at ?? [0, 0, 0]; r.group.position.set(x, 0, z); r.group.rotation.y = turn; r.dress(part.costume); r.express(part.face ?? null) }
  const pose = (t) => { for (const [r, part] of cast) { r.apply(part.fn ? part.fn(t) : liveliness(part.base, part.keys, t), t); r.group.updateMatrixWorld(true) } }
  for (let i = 0; i < 10; i++) { pose(i / 10); for (const [r] of cast) pts.push(...r.points().map((p) => r.group.localToWorld(p))) }
  aim(pts, c.duo ? 62 : 28, plain(id) === 'f:out' ? 48 : 14, true)
  shoot(id, pose)
  for (const [r] of cast) { r.group.position.set(0, 0, 0); r.group.rotation.y = 0; r.dress(); r.express(null) }
  if (c.duo) scene.remove(mate.group)
}

export function setTicketLook(next) {
  if (JSON.stringify(next) === JSON.stringify(look)) return
  look = next
  if (rig) wear()
  for (const k of sheets.keys()) if (!plain(k).startsWith('m:')) sheets.delete(k)
}

const seen = new IntersectionObserver((list) => list.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target))), { rootMargin: '60px' })
/** Start a looping picture on every <canvas data-ex> inside el. */
export function mountTickets(el) {
  for (const c of live) if (!c.isConnected) { live.delete(c); seen.unobserve(c) }
  el.querySelectorAll('canvas[data-ex]').forEach((c) => { c.width = c.height = sizeOf(c.dataset.ex); seen.observe(c) })
}

let last = 0
export function tickTickets(now) {
  if (!live.size) return
  // One loop is drawn per frame, so scrolling never waits for all of them.
  for (const c of live) if (c.isConnected && !sheets.has(c.dataset.ex)) { bake(c.dataset.ex); break }
  if (now - last < 80) return
  last = now
  for (const c of live) {
    if (!c.isConnected) { live.delete(c); continue }
    const sh = sheets.get(c.dataset.ex); if (!sh) continue
    const key = plain(c.dataset.ex), secs = (key.startsWith('f:') ? FINISHES[key.slice(2)] : BY_ID[key])?.secs ?? 5, f = Math.floor(((now / 1000 / secs) % 1) * FRAMES)
    const n = sizeOf(c.dataset.ex), g = c.getContext('2d'); g.clearRect(0, 0, n, n)
    g.drawImage(sh, (f % COLS) * n, Math.floor(f / COLS) * n, n, n, 0, 0, n, n)
  }
}
