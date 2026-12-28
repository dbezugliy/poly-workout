// The looping pictures on exercise tickets. Each loop is drawn once into a sheet of small frames, then replayed.
import * as THREE from 'three'
import { Rig, liveliness, GRAY } from './rig.js'
import { muscleFigure } from './anatomy.js'
import { Gear } from './gear.js'
import { BY_ID, clipAt } from './exercises.js'

const CELL = 112, COLS = 6, ROWS = 4, FRAMES = COLS * ROWS
let gl, scene, cam, rig, disc, look = GRAY
export const sheets = new Map()
const live = new Set()

function setup() {
  gl = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  gl.setPixelRatio(1); gl.setSize(CELL * COLS, CELL * ROWS, false); gl.setScissorTest(true)
  scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#c98a6a', 2))
  const sun = new THREE.DirectionalLight('#fff3d0', 2.4); sun.position.set(2, 4, 3); scene.add(sun)
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30)
  rig = new Rig(look); scene.add(rig.group)
  disc = new THREE.Mesh(new THREE.CircleGeometry(1, 9), new THREE.MeshBasicMaterial({ color: '#1b1e2e', transparent: true, opacity: 0.22 })); disc.rotation.x = -Math.PI / 2
  scene.add(disc)
}

function shoot(id, frame) {
  for (let f = 0; f < FRAMES; f++) {
    frame(f / FRAMES)
    const x = (f % COLS) * CELL, y = (ROWS - 1 - Math.floor(f / COLS)) * CELL
    gl.setViewport(x, y, CELL, CELL); gl.setScissor(x, y, CELL, CELL); gl.render(scene, cam)
  }
  const out = document.createElement('canvas'); out.width = CELL * COLS; out.height = CELL * ROWS
  out.getContext('2d').drawImage(gl.domElement, 0, 0)
  sheets.set(id, out)
}

/** The back of a ticket: the front and back of a figure, with the muscles this move trains in red. */
function bakeMuscles(id) {
  const fig = new THREE.Group(), front = muscleFigure(id.slice(2)), back = front.clone()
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
  if (id.startsWith('m:')) return bakeMuscles(id)
  const ex = BY_ID[id], gear = new Gear(ex)
  scene.add(gear.group)
  const pose = (t) => { const [src, k] = clipAt(ex, t); rig.apply(liveliness(src.base, src.keys, k)); gear.update(rig.hands, t) }
  const pts = []
  for (let i = 0; i < 10; i++) { pose(i / 10); pts.push(...rig.points()); if (gear.bar) for (const s of [-1, 1]) pts.push(gear.bar.position.clone().add(new THREE.Vector3(s * (ex.gear.bar === 'smith' ? 0.6 : 0.3), 0, 0))) }
  const box = new THREE.Box3().setFromPoints(pts), c = box.getCenter(new THREE.Vector3())
  const az = (ex.az * Math.PI) / 180, el = (ex.el * Math.PI) / 180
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
  const s = box.getSize(new THREE.Vector3()); disc.scale.set(s.x / 2 + 0.12, s.z / 2 + 0.12, 1); disc.visible = !ex.gear.hang
  shoot(id, pose)
  scene.remove(gear.group); gear.dispose()
}

export function setTicketLook(next) {
  if (JSON.stringify(next) === JSON.stringify(look)) return
  look = next
  if (rig) rig.setLook(look)
  for (const k of sheets.keys()) if (!k.startsWith('m:')) sheets.delete(k)
}

const seen = new IntersectionObserver((list) => list.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target))), { rootMargin: '60px' })
/** Start a looping picture on every <canvas data-ex> inside el. */
export function mountTickets(el) {
  for (const c of live) if (!c.isConnected) { live.delete(c); seen.unobserve(c) }
  el.querySelectorAll('canvas[data-ex]').forEach((c) => { c.width = c.height = CELL; seen.observe(c) })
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
    const secs = BY_ID[c.dataset.ex]?.secs ?? 5, f = Math.floor(((now / 1000 / secs) % 1) * FRAMES)
    const g = c.getContext('2d'); g.clearRect(0, 0, CELL, CELL)
    g.drawImage(sh, (f % COLS) * CELL, Math.floor(f / COLS) * CELL, CELL, CELL, 0, 0, CELL, CELL)
  }
}
