// The looping pictures on exercise tickets. Each loop is drawn once into a sheet of small frames, then replayed.
import * as THREE from 'three'
import { Rig, liveliness, GRAY } from './rig.js'
import { muscleFigure } from './anatomy.js'
import { Gear } from './gear.js'
import { BY_ID, clipAt, settle } from './exercises.js'
import { FINISHES } from './finish.js'
import { Ink } from './ink.js'

const CELL = 112, COLS = 6, ROWS = 4, FRAMES = COLS * ROWS
const BIG = 288     // ids that start with b: are drawn larger, for the held-up ticket
/** Who takes the other part in a celebration for two while no friend is linked. */
export const STAND_IN = { ...GRAY, skin: '#a56a43', hair: '#23181c', style: 2, eyes: 1, mouth: 1, top: '#35c4ff', bottom: '#2b2d3a', accent: '#ffc62b' }
let gl, scene, cam, rig, mate, disc, look = GRAY, pen = null
const sizeOf = (id) => (pen ? (id.startsWith('b:') ? 520 : 248) : id.startsWith('b:') ? BIG : CELL), plain = (id) => id.replace(/^b:/, '')
export const sheets = new Map()
const live = new Set()

const HERE = { x: 0, z: 0, turn: 0 }
function setup() {
  scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#c98a6a', 2))
  const sun = new THREE.DirectionalLight('#fff3d0', 2.4); sun.position.set(2, 4, 3); scene.add(sun)
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30)
  rig = new Rig(look); scene.add(rig.group)
  disc = new THREE.Mesh(new THREE.CircleGeometry(1, 9), new THREE.MeshBasicMaterial({ color: '#1b1e2e', transparent: true, opacity: 0.22 })); disc.rotation.x = -Math.PI / 2
  scene.add(disc)
}

/** Fewer, held drawings in the 2D theme: about eight a second, the way limited animation is timed. */
const drawings = (secs) => Math.max(8, Math.min(24, Math.round(secs * 8)))
/** things: the equipment groups to draw along with the cast. */
function shoot(id, frame, cast, things, secs, after) {
  const n = sizeOf(id)
  if (pen) return sketch(id, n, frame, cast, things, secs, after)
  if (!gl) { gl = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); gl.setPixelRatio(1); gl.setScissorTest(true) }
  gl.setSize(n * COLS, n * ROWS, false)
  for (let f = 0; f < FRAMES; f++) {
    frame(f / FRAMES)
    const x = (f % COLS) * n, y = (ROWS - 1 - Math.floor(f / COLS)) * n
    gl.setViewport(x, y, n, n); gl.setScissor(x, y, n, n); gl.render(scene, cam)
  }
  const out = document.createElement('canvas'); out.width = n * COLS; out.height = n * ROWS
  out.getContext('2d').drawImage(gl.domElement, 0, 0)
  sheets.set(id, { out, cols: COLS, frames: FRAMES, done: FRAMES }); after()
}
/** The picture being drawn by hand right now: a drawing or two between screen updates, so nothing ever stutters. */
let job = null, quick = false
function sketch(id, n, frame, cast, things, secs, after) {
  // Everything on screen first gets one still picture; the loops are filled in after that.
  const still = quick && cast.length > 0, N = cast.length && !still ? drawings(secs) : 1, cols = Math.min(N, 6), out = document.createElement('canvas'), g = out.getContext('2d'), sheet = { out, cols, frames: N, done: 0, still }
  out.width = n * cols; out.height = n * Math.ceil(N / cols)
  const step = () => {
    const f = sheet.done
    frame(f / N); scene.updateMatrixWorld(true)
    g.save(); g.beginPath(); g.rect((f % cols) * n, Math.floor(f / cols) * n, n, n); g.clip(); g.translate((f % cols) * n, Math.floor(f / cols) * n)
    pen.begin(g, cam, n, n, { line: Math.max(1.05, n / 190) }); pen.now = f / N
    draw2d(cast, things); g.restore(); sheet.done++
    if (sheet.done === N) { job = null; after() }
  }
  job = { id, step, after }; sheets.set(id, sheet); step()
  // These are large, so pictures that are out of sight make room, oldest first.
  if (sheets.size > 34) { const used = new Set([...live].map((c) => c.dataset.ex)); for (const k of [...sheets.keys()]) { if (sheets.size <= 34) break; if (!used.has(k)) sheets.delete(k) } }
}
/** Leaves a picture unfinished; it starts over when it is needed again. */
function drop() { if (!job) return; const j = job; job = null; sheets.delete(j.id); j.after() }
/** One drawing: shadow, then people and equipment, sorted front to back. */
function draw2d(cast, things) {
  if (!cast.length) return things.forEach((x) => pen.anatomy(x))
  if (disc.visible) pen.ground(cast.flatMap(([r]) => r.points().map((p) => r.group.localToWorld(p))))
  for (const x of things) pen.things(x.group)
  for (const [r, , fists] of cast) pen.figure(r, { fists })
  pen.flush()
}
/** Frees the large pictures once the held-up ticket is put down. */
export function dropBig() { if (job?.id.startsWith('b:')) drop(); for (const k of sheets.keys()) if (k.startsWith('b:')) sheets.delete(k) }

/** The back of a ticket: the front and back of a figure, with the muscles this move trains in red. */
function bakeMuscles(id) {
  const fig = new THREE.Group(), front = muscleFigure(plain(id).slice(2)), back = front.clone()
  front.position.x = -0.42; back.position.x = 0.42; fig.add(front, back)
  rig.group.visible = disc.visible = false
  scene.add(fig)
  cam.position.set(0, 1.05, 3.75); cam.lookAt(0, 0.91, 0); cam.updateMatrixWorld()
  if (pen) back.rotation.y = Math.PI
  shoot(id, pen ? () => {} : (t) => { const sway = Math.sin(t * Math.PI * 2) * 0.55; front.rotation.y = sway; back.rotation.y = Math.PI + sway }, [], [front, back], 3, () => {
    scene.remove(fig); fig.traverse((o) => o.geometry?.dispose())
    rig.group.visible = true
  })
}

function bake(id) {
  if (!scene) setup()
  if (plain(id).startsWith('m:')) return bakeMuscles(id)
  if (plain(id).startsWith('f:')) return bakeFinish(id)
  const ex = BY_ID[plain(id)], gear = new Gear(ex)
  scene.add(gear.group)
  const pose = (t) => { const [src, k] = clipAt(ex, t); rig.apply(liveliness(src.base, src.keys, k)); gear.update(rig.hands, t, rig.joints); for (const g of [rig.group, gear.group]) { settle(g, HERE, ex, t); g.updateMatrixWorld() } }
  const pts = []
  for (let i = 0; i < 10; i++) { pose(i / 10); pts.push(...rig.points().map((p) => rig.group.localToWorld(p))); if (gear.bar) for (const s of [-1, 1]) pts.push(gear.bar.position.clone().add(new THREE.Vector3(s * (ex.gear.bar === 'smith' ? 0.6 : 0.3), 0, 0))) }
  aim(pts, ex.az, ex.el, !ex.gear.hang)
  shoot(id, pose, [[rig, null, gear.gripped]], [gear], ex.secs, () => { scene.remove(gear.group); gear.dispose(); rig.group.position.set(0, 0, 0); rig.group.rotation.y = 0 })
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
  cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld()
  disc.position.set(box.getCenter(new THREE.Vector3()).x, 0.002, box.getCenter(new THREE.Vector3()).z)
  const s = box.getSize(new THREE.Vector3()); disc.scale.set(s.x / 2 + 0.12, s.z / 2 + 0.12, 1); disc.visible = shadow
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
  shoot(id, pose, cast, [], c.secs, () => {
    for (const [r] of cast) { r.group.position.set(0, 0, 0); r.group.rotation.y = 0; r.dress(); r.express(null) }
    if (c.duo) scene.remove(mate.group)
  })
}

export function setTicketLook(next) {
  if (JSON.stringify(next) === JSON.stringify(look)) return
  drop()
  look = next
  if (rig) rig.setLook(look)
  for (const k of sheets.keys()) if (!plain(k).startsWith('m:')) sheets.delete(k)
}

/** Hand-drawn or low poly pictures. */
export function setTicketStyle(flat) { if (!!pen === !!flat) return; drop(); pen = flat ? new Ink() : null; sheets.clear() }
/** Someone's face for the profile list, on a square canvas. */
export function portrait(c, char) {
  const n = (c.width = c.height = 132), r = new Rig(char), k = new THREE.PerspectiveCamera(24, 1, 0.1, 10), ink = new Ink()
  r.apply(liveliness({}, [[0, {}], [1, {}]], 0)); r.group.updateMatrixWorld(true)
  k.position.set(0.42, 1.62, 1.25); k.lookAt(0, 1.585, 0); k.updateMatrixWorld()
  ink.begin(c.getContext('2d'), k, n, n, { line: 1.5 }); ink.figure(r); ink.flush(); r.dispose()
}

const seen = new IntersectionObserver((list) => list.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target))), { rootMargin: '60px' })
/** Start a looping picture on every <canvas data-ex> inside el. */
export function mountTickets(el) {
  for (const c of el.querySelectorAll('canvas[data-who]')) portrait(c, JSON.parse(c.dataset.who))
  for (const c of live) if (!c.isConnected) { live.delete(c); seen.unobserve(c) }
  el.querySelectorAll('canvas[data-ex]').forEach((c) => { c.width = c.height = sizeOf(c.dataset.ex); seen.observe(c) })
}

let last = 0
export function tickTickets(now) {
  if (!live.size) return
  // One loop is drawn per frame, so scrolling never waits for all of them.
  if (job) {
    if (![...live].some((c) => c.isConnected && c.dataset.ex === job.id)) drop()
    else { const t = performance.now(); do job.step(); while (job && performance.now() - t < 9) }
  }
  if (!job) {
    const here = [...live].filter((c) => c.isConnected), blank = here.find((c) => !sheets.has(c.dataset.ex)), next = blank ?? here.find((c) => sheets.get(c.dataset.ex).still)
    quick = !!blank && !!pen; if (next) bake(next.dataset.ex)
  }
  if (now - last < 80) return
  last = now
  for (const c of live) {
    if (!c.isConnected) { live.delete(c); continue }
    const sh = sheets.get(c.dataset.ex); if (!sh) continue
    const key = plain(c.dataset.ex)
    let secs = (key.startsWith('f:') ? FINISHES[key.slice(2)] : BY_ID[key])?.secs ?? 5, f = Math.floor(((now / 1000 / secs) % 1) * sh.frames)
    if (f >= sh.done && sh.done) f = sh.done - 1
    const n = sizeOf(c.dataset.ex), g = c.getContext('2d'); g.clearRect(0, 0, n, n)
    g.drawImage(sh.out, (f % sh.cols) * n, Math.floor(f / sh.cols) * n, n, n, 0, 0, n, n)
  }
}
