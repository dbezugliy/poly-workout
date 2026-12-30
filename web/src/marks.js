// Little flat drawings that pop up around the lifter's head to show how it is going: music notes, sweat, "!" and so on.
import * as THREE from 'three'

const INK = '#1b1e2e'
const pen = (g) => {
  g.lineJoin = 'miter'
  return (color, pts, line = 2.5) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke() } g.fillStyle = color; g.fill() }
}
/** One mark on a 32 by 32 square. */
export const drawMark = (g, kind) => DRAW[kind](pen(g))
function tex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 32
  draw(pen(c.getContext('2d')))
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace
  return t
}
const note = (c) => (s) => { s(c, [[11, 6], [25, 3], [25, 21], [18, 24], [16, 20], [22, 17], [22, 9], [14, 11], [14, 25], [7, 28], [5, 23], [11, 20]]) }
const DRAW = {
  note: note('#2fc6ff'), note2: note('#ffc62b'), note3: note('#ff7ab8'),
  bang: (s) => { s('#ff3b4e', [[12, 2], [21, 3], [18, 20], [14, 20]]); s('#ff3b4e', [[13, 23], [18, 23], [18, 29], [13, 29]]) },
  vein: (s) => { for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const p = (a, b) => [16 + x * a, 16 + y * b]; s('#ff3b4e', [p(3, 13), p(3, 3), p(13, 3), p(13, 7), p(7, 7), p(7, 13)], 2) } },
  dots: (s) => { for (const x of [3, 13, 23]) s('#1fcfb8', [[x, 13], [x + 6, 13], [x + 6, 19], [x, 19]], 2) },
  sweat: (s) => { s('#6fd3ff', [[16, 3], [23, 17], [21, 25], [16, 28], [11, 25], [9, 17]]); s('#ffffff', [[13, 17], [15, 17], [15, 23], [13, 21]], 0) },
  spark: (s) => s('#ffe14d', [[16, 1], [19, 13], [31, 16], [19, 19], [16, 31], [13, 19], [1, 16], [13, 13]], 2),
  burst: (s) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, p = (r, d) => [16 + Math.cos(a + d) * r, 16 + Math.sin(a + d) * r]; s('#ffffff', [p(6, -0.13), p(15.5, 0), p(6, 0.13)], 0) } },
}
const made = {}

export class Marks {
  constructor(scene) { this.scene = scene; this.list = [] }
  clear() { for (const m of this.list) { this.scene.remove(m.s); m.s.material.dispose() } this.list = [] }
  /** x and y are metres right of and above the head as seen on screen; dx and dy are how far it drifts over its life. */
  add(kind, { x = 0.3, y = 0.2, dx = 0, dy = 0.1, life = 1, size = 0.2, wait = 0, tilt = 0, at = null } = {}) {
    if (this.list.length > 24) return
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: (made[kind] ??= tex(DRAW[kind])), transparent: true, depthTest: false, depthWrite: false, fog: false, rotation: tilt }))
    s.renderOrder = 20; s.visible = false; this.scene.add(s)
    this.list.push({ kind, tilt, s, x, y, dx, dy, life, size, at, t: -wait })
  }
  /** Pops in bigger than it ends up, drifts, and shrinks away. */
  update(dt, head, cam) {
    if (!this.list.length) return
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1)
    this.list = this.list.filter((m) => {
      m.t += dt
      const k = m.t / m.life; if (k >= 1) { this.scene.remove(m.s); m.s.material.dispose(); return false }
      m.s.visible = k >= 0; if (k < 0) return true
      const pop = k < 0.12 ? (k / 0.12) * 1.35 : k < 0.24 ? 1.35 - ((k - 0.12) / 0.12) * 0.35 : k > 0.82 ? (1 - k) / 0.18 : 1
      m.s.scale.setScalar(m.size * Math.max(0.01, pop))
      m.s.position.copy(m.at ?? head).addScaledVector(right, m.x + m.dx * k).addScaledVector(up, m.y + m.dy * k)
      return true
    })
  }
}

const rnd = (a, b) => a + Math.random() * (b - a), side = () => (Math.random() < 0.5 ? -1 : 1)
/** What a mood throws up, called every so often. */
export const MOODS = {
  music: { every: 4.6, go(m) { const s = side(); m.add(['note', 'note2', 'note3'][Math.floor(Math.random() * 3)], { x: s * 0.27, y: 0.12, dx: s * 0.12, dy: 0.26, life: 1.9, tilt: rnd(-0.3, 0.3) }); m.add('note', { x: s * 0.38, y: 0.02, dx: s * 0.1, dy: 0.3, life: 1.9, size: 0.15, wait: 0.45, tilt: rnd(-0.3, 0.3) }) } },
  party: { every: 0.62, go(m) { const s = side(); m.add(Math.random() < 0.5 ? 'spark' : ['note', 'note2', 'note3'][Math.floor(Math.random() * 3)], { x: s * rnd(0.3, 0.55), y: rnd(-0.1, 0.25), dx: s * 0.1, dy: 0.22, life: 1.1, size: rnd(0.13, 0.22), tilt: rnd(-0.4, 0.4) }) } },
  work: { every: 1.9, go(m) { const s = side(); m.add('sweat', { x: s * 0.17, y: 0.1, dx: s * 0.15, dy: -0.12, life: 0.8, size: 0.12, tilt: s * 0.6 }) } },
  strain: { every: 0.75, go(m) { const s = side(); m.add('sweat', { x: s * 0.18, y: 0.12, dx: s * 0.22, dy: rnd(-0.1, 0.06), life: 0.7, size: 0.15, tilt: s * 0.7 }) } },
  dazed: { every: 1.5, go(m) { const s = side(); m.add('dots', { x: s * 0.33, y: 0.16, dy: 0.05, life: 1.3, size: 0.24 }) } },
}
