// The low poly lifter. Limbs and torso are tubes of rings that are rebuilt every pose, so joints never gap.
import * as THREE from 'three'

import { GRAY } from './rig-look.js'
export { GRAY }

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const UPPER_ARM = 0.27, FOREARM = 0.25, THIGH = 0.42, SHIN = 0.42
export const flat = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...extra })
const solid = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true })

class Tube {
  constructor(sides, colors, mat) {
    this.sides = sides
    this.n = colors.length + 1
    const verts = colors.length * sides * 6 + sides * 6
    this.pos = new Float32Array(verts * 3)
    const col = new Float32Array(verts * 3)
    const c = new THREE.Color()
    let k = 0
    const put = (color, n, shade) => { c.set(color).multiplyScalar(shade); for (let i = 0; i < n; i++) { col[k++] = c.r; col[k++] = c.g; col[k++] = c.b } }
    colors.forEach((color) => { for (let s = 0; s < sides; s++) put(color, 6, s % 2 ? 1 : 0.94) })
    put(colors[0], sides * 3, 1)
    put(colors[colors.length - 1], sides * 3, 1)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.mesh = new THREE.Mesh(g, mat)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.grid = Array.from({ length: this.n * sides }, () => V())
  }
  update(rings) {
    const { sides, grid, pos } = this
    rings.forEach((r, j) => {
      for (let i = 0; i < sides; i++) {
        const a = ((i + 0.5) / sides) * Math.PI * 2
        grid[j * sides + i].copy(r.c).addScaledVector(r.x, Math.cos(a) * r.rx).addScaledVector(r.y, Math.sin(a) * r.ry)
      }
    })
    let k = 0
    const put = (v) => { pos[k++] = v.x; pos[k++] = v.y; pos[k++] = v.z }
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < sides; i++) {
      const i2 = (i + 1) % sides
      const a = grid[j * sides + i], b = grid[j * sides + i2], c = grid[(j + 1) * sides + i2], d = grid[(j + 1) * sides + i]
      put(a); put(b); put(c); put(a); put(c); put(d)
    }
    for (const j of [0, rings.length - 1]) for (let i = 0; i < sides; i++) {
      put(rings[j].c); put(grid[j * sides + i]); put(grid[j * sides + ((i + 1) % sides)])
    }
    this.mesh.geometry.attributes.position.needsUpdate = true
  }
}

/** Two-bone reach. Returns the middle joint and the end that was actually reachable. */
export function solve(root, target, l1, l2, pole) {
  const dir = V().subVectors(target, root)
  let d = dir.length()
  dir.normalize()
  const max = (l1 + l2) * 0.998
  d = Math.min(Math.max(d, 0.08), max)
  const end = V().copy(root).addScaledVector(dir, d)
  const out = V().copy(pole).addScaledVector(dir, -pole.dot(dir))
  if (out.lengthSq() < 1e-6) out.set(0, 0, 1).addScaledVector(dir, -dir.z)
  out.normalize()
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  return { mid: V().copy(root).addScaledVector(dir, a).addScaledVector(out, h), end, out }
}

function limbRings(root, ik, spec) {
  const d1 = V().subVectors(ik.mid, root).normalize(), d2 = V().subVectors(ik.end, ik.mid).normalize()
  const side = V().crossVectors(V().subVectors(ik.end, root).normalize(), ik.out).normalize()
  const mid = V().addVectors(d1, d2).normalize()
  return spec.map(([t, rx, ry]) => {
    // t runs 0 to 1 along the upper bone and 1 to 2 along the lower one.
    const lower = t > 1
    const c = lower ? V().lerpVectors(ik.mid, ik.end, t - 1) : V().lerpVectors(root, ik.mid, t)
    const near = Math.max(0, 1 - Math.abs(t - 1) / 0.25)
    const dir = V().copy(lower ? d2 : d1).lerp(mid, near).normalize()
    return { c, x: side, y: V().crossVectors(side, dir).normalize(), rx, ry: ry ?? rx }
  })
}

const LEG = [[-0.1, 0.1, 0.1], [0.12, 0.112, 0.112], [0.5, 0.108, 0.108], [0.56, 0.076, 0.08], [0.9, 0.06, 0.062], [1.05, 0.056, 0.06], [1.2, 0.064, 0.07], [1.42, 0.066, 0.076], [1.5, 0.066, 0.074], [1.58, 0.064, 0.07], [1.66, 0.062, 0.066], [1.74, 0.062, 0.064], [1.95, 0.066, 0.07]]
const ARM = [[-0.05, 0.05], [0.12, 0.074], [0.4, 0.07], [0.45, 0.05], [0.88, 0.041], [1.05, 0.041], [1.25, 0.047], [1.72, 0.036], [1.73, 0.046], [1.93, 0.046]]

function faceTexture(look) {
  const c = document.createElement('canvas')
  c.width = 48; c.height = 32
  const g = c.getContext('2d')
  const px = (color, ...r) => { g.fillStyle = color; g.fillRect(...r) }
  for (const m of [0, 1]) {
    const x = (v, w) => (m ? 48 - v - w : v)
    px('#1b1e2e', x(9, 9), 9, 9, 2)
    px('#1b1e2e', x(8, 2), 10, 2, 2)
    px('#ffffff', x(10, 8), 11, 8, 6)
    px('#5a4636', x(12, 5), 11, 5, 6)
    px('#1b1e2e', x(13, 3), 12, 3, 4)
    px('#ffffff', x(13, 1), 12, 1, 1)
    px('#1b1e2e', x(9, 8), 4, 8, 1)
    px('#1b1e2e', x(8, 2), 5, 2, 1)
    px('rgba(244,67,31,.35)', x(7, 5), 19, 5, 2)
  }
  px('#7a3426', 21, 24, 6, 1)
  px('#7a3426', 20, 23, 1, 1)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function headPoint(theta, phi, r = 1, chin = 0) {
  // theta 0 faces forward, phi 0 is the middle of the face.
  let x = Math.sin(theta) * Math.cos(phi), y = Math.sin(phi), z = Math.cos(theta) * Math.cos(phi)
  if (y < 0) {
    // The lower half is a jaw: it narrows, drops and pushes forward into a chin.
    const d = -y, jut = d * d
    x *= 1 - d * (0.26 - chin * 0.2)
    z = z * (1 - d * 0.18) + jut * (0.62 + chin * 0.3)
    y *= 1.14 + chin * 0.16
  }
  return V(x * 0.148 * r, y * 0.158 * r, z * 0.148 * r)
}

function patch(t0, t1, p0, p1, nt, np, r, chin = 0) {
  const pos = [], uv = []
  for (let j = 0; j < np; j++) for (let i = 0; i < nt; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]
    for (const [a, b] of q) {
      const p = headPoint(t0 + ((t1 - t0) * a) / nt, p0 + ((p1 - p0) * b) / np, r, chin)
      pos.push(p.x, p.y, p.z); uv.push(a / nt, b / np)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

function buildHead(look) {
  const head = new THREE.Group()
  const PI = Math.PI
  const skull = new THREE.Mesh(patch(-PI, PI, -PI / 2, PI / 2, 10, 8, 1, look.chin), new THREE.MeshLambertMaterial({ color: look.skin, flatShading: true, side: THREE.DoubleSide }))
  const face = new THREE.Mesh(patch(-1.05, 1.05, -0.78, 0.55, 8, 6, 1.02, look.chin), new THREE.MeshBasicMaterial({ map: faceTexture(look), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide }))
  const hairMat = new THREE.MeshLambertMaterial({ color: look.hair, flatShading: true, side: THREE.DoubleSide })
  head.add(skull, face)
  const lock = (theta, phi, len, rad, droop, out = 0.9) => {
    const g = new THREE.ConeGeometry(rad, len, 4, 1)
    g.translate(0, len * 0.35, 0)
    const m = new THREE.Mesh(g, hairMat)
    m.position.copy(headPoint(theta, phi, out))
    const dir = headPoint(theta, phi).normalize().add(V(0, droop, 0)).normalize()
    m.quaternion.setFromUnitVectors(V(0, 1, 0), dir)
    head.add(m)
  }
  const cap = (p0, r) => {
    head.add(new THREE.Mesh(patch(0.75, 2 * PI - 0.75, p0, PI / 2, 9, 4, r), hairMat))
    head.add(new THREE.Mesh(patch(-0.8, 0.8, 0.42, PI / 2, 4, 3, r), hairMat))
  }
  const blob = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), hairMat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); head.add(m); return m }
  ;[() => {}, () => {
    cap(-0.45, 1.12)
    for (let i = 0; i < 9; i++) lock(1 + (i / 8) * (2 * PI - 2), 0.05 + (i % 2) * 0.25, 0.17, 0.065, -0.7)
    for (let i = 0; i < 7; i++) lock(i * 0.9, 0.95, 0.17, 0.07, 0.15)
    for (const t of [-0.75, -0.35, 0.1, 0.5]) lock(t, 0.62, 0.15, 0.05, -1.5, 1.05)
  }, () => cap(-0.1, 1.05), () => {
    for (let i = 0; i < 9; i++) { const a = -0.35 + i * 0.27; blob(0.05, 0, Math.cos(a - 0.4) * 0.19, 0.02 - Math.sin(a - 0.4) * 0.17, 0.55, 1.7, 1).rotation.x = -(a - 0.4) }
  }, () => {
    cap(-0.55, 1.1)
    for (const t of [-0.9, -0.5, -0.1, 0.35, 0.8]) lock(t, 0.6, 0.14, 0.055, -1.6, 1.06)
    blob(0.07, 0, 0.14, -0.13)
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 5), hairMat); tail.position.set(0, 0, -0.24); tail.rotation.x = 2.75; head.add(tail)
  }, () => {
    cap(0, 1.08)
    for (let i = 0; i < 22; i++) { const q = headPoint(i * 2.4, 0.35 + (i / 22) * 1.15, 1.12); if (q.z < 0.12 || q.y > 0.09) blob(0.048, q.x, q.y, q.z).rotation.set(i, i * 2, 0) }
  }, () => { cap(-0.2, 1.1); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.225, 1), hairMat); m.position.set(0, 0.1, -0.055); m.scale.set(1.05, 0.95, 0.9); head.add(m) }, () => {
    cap(-0.6, 1.12)
    for (let i = 0; i < 8; i++) { const t = 1.65 + (i / 7) * (2 * PI - 3.3), q = headPoint(t, -0.1, 1.02), m = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.4, 4), hairMat); m.position.set(q.x, -0.1, q.z); m.rotation.x = PI; head.add(m) }
    for (const t of [-0.8, -0.45, 0.45, 0.8]) lock(t, 0.6, 0.18, 0.055, -2.2, 1.06)
  }, () => {
    cap(-0.15, 1.08)
    for (let i = 0; i < 6; i++) { const m = blob(0.075, -0.09 + i * 0.036, 0.165 + Math.sin(i * 0.6) * 0.03, 0.09, 0.8, 0.75, 1.5); m.rotation.set(-0.3, 0.5, -0.25) }
  }][look.style ?? 0]()
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.04), skull.material); ear.position.set(s * 0.148, -0.01, 0.0); head.add(ear) }
  head.traverse((o) => { if (o.isMesh && o !== face) o.castShadow = true })
  return head
}

const LERP3 = ['hip', 'hand', 'handR', 'elbow', 'elbowR', 'foot', 'footR', 'knee', 'kneeR']
const LERP1 = ['pitch', 'bend', 'twist', 'head', 'toe', 'toeR', 'roll']
export const STAND = { hip: [0, 0.9, 0], pitch: 0, bend: 0, twist: 0, head: 0, hand: [0.24, 0.88, 0.04], elbow: [0.25, 0, -1], foot: [0.13, 0.09, 0], knee: [0.12, 0, 1], toe: 0, roll: 0 }
const mirror = (p) => [-p[0], p[1], p[2]]
const full = (p) => ({ ...p, handR: p.handR ?? mirror(p.hand), elbowR: p.elbowR ?? mirror(p.elbow), footR: p.footR ?? mirror(p.foot), kneeR: p.kneeR ?? mirror(p.knee), toeR: p.toeR ?? p.toe })

// Winds up a touch, whips through the middle, slides a little past the pose and settles.
const snap = (k) => {
  const c = 0.55 * 1.525
  return k < 0.5 ? ((2 * k) ** 2 * ((c + 1) * 2 * k - c)) / 2 : ((2 * k - 2) ** 2 * ((c + 1) * (2 * k - 2) + c) + 2) / 2
}

/** Pose at time t (0 to 1) from keys: [[time, changes], ...] on top of a base pose. */
export function poseAt(base, keys, t) {
  const b = { ...STAND, ...base }
  let i = 0
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++
  const [t0, a0] = keys[i], [t1, b0] = keys[Math.min(i + 1, keys.length - 1)]
  let k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0
  k = snap(k)
  const A = full({ ...b, ...a0 }), B = full({ ...b, ...b0 }), o = {}
  for (const f of LERP3) o[f] = A[f].map((v, n) => v + (B[f][n] - v) * k)
  for (const f of LERP1) o[f] = A[f] + (B[f] - A[f]) * k
  // Nothing sinks through the floor when a move overshoots.
  if (!o.roll) for (const f of ['hand', 'handR', 'foot', 'footR']) o[f][1] = Math.max(o[f][1], Math.min(A[f][1], B[f][1]))
  return o
}

/** Pose with follow-through: the head trails behind whatever the hips just did. */
export function liveliness(base, keys, t) {
  const p = poseAt(base, keys, t), q = poseAt(base, keys, (t - 0.05 + 1) % 1)
  const drag = (p.hip[1] - q.hip[1]) * 90 + (p.pitch - q.pitch) * -0.35
  p.head += Math.max(-14, Math.min(14, drag))
  return p
}

export class Rig {
  constructor(look) {
    this.group = new THREE.Group()   // place and turn this one
    this.body = new THREE.Group()    // rolls about the body's own length
    this.group.add(this.body)
    this.hands = [V(), V()]
    this.setLook(look)
  }
  setLook(look) {
    this.body.traverse((o) => { o.geometry?.dispose() })
    this.body.clear()
    const mat = flat()
    const L = look
    this.look = L
    const tank = L.topStyle === 1, long = L.topStyle === 2, pants = L.bottomStyle === 1
    this.torso = new Tube(8, [L.bottom, L.bottom, L.bottom, L.top, L.top, L.top, L.top, L.skin, L.skin], mat)
    const sock = L.skin === GRAY.skin ? '#cdd1d8' : '#f4f2ea'
    const legColors = pants ? [...Array(11).fill(L.bottom), L.accent] : [L.bottom, L.bottom, L.bottom, L.skin, L.skin, L.skin, sock, sock, L.accent, sock, L.accent, sock]
    const arm = tank ? L.skin : L.top
    const armColors = [arm, arm, arm, ...Array(4).fill(long ? L.top : L.skin), L.accent, L.accent]
    this.legSpec = LEG.map(([t, x, y]) => {
      const k = t <= 1 ? 1 + L.thighs * 0.3 * Math.min(1, Math.max(0, t + 0.2) * 2) : 1 + L.calves * 0.38 * Math.max(0, 1 - Math.abs(t - 1.35) / 0.45)
      const loose = pants && t > 0.52 ? 1.22 : 1
      return [t, x * k * loose, y * k * loose]
    })
    this.armSpec = ARM.map(([t, r]) => {
      const bulge = 1 + L.arms * 0.5 * Math.max(0, 1 - Math.abs(t - 0.5) / 0.6) + L.shoulders * 0.28 * Math.max(0, 1 - Math.abs(t - 0.08) / 0.35)
      const fit = tank && t < 0.44 ? 0.76 : long && t > 0.44 && t < 1.73 ? 1.12 : 1
      return [t, r * bulge * fit * (L.arms > 0 && t > 1 && t < 1.6 ? 1 + L.arms * 0.18 : 1)]
    })
    this.legs = [0, 1].map(() => new Tube(6, legColors, mat))
    this.arms = [0, 1].map(() => new Tube(6, armColors, mat))
    this.head = buildHead(L)
    this.fists = [0, 1].map((s) => this.makeHand(L, s ? -1 : 1))
    this.shoes = [0, 1].map(() => this.makeShoe(L))
    const logo = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.045, 5), new THREE.MeshLambertMaterial({ color: L.accent, side: THREE.DoubleSide }))
    this.logo = logo
    this.body.add(this.torso.mesh, this.head, logo, ...this.legs.map((t) => t.mesh), ...this.arms.map((t) => t.mesh), ...this.fists, ...this.shoes)
  }
  makeHand(L, s) {
    const h = new THREE.Group(), m = solid(L.skin)
    const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), m); palm.scale.set(0.95, 0.85, 1.15); palm.position.z = 0.03
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.06), m); thumb.position.set(-s * 0.045, 0.02, 0.035); thumb.rotation.y = -s * 0.5
    palm.castShadow = true
    h.add(palm, thumb)
    return h
  }
  makeShoe(L) {
    const g = new THREE.Group()
    const box = (w, h, d, x, y, z, c, taper = 1) => {
      const b = new THREE.BoxGeometry(w, h, d); const p = b.attributes.position
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, p.getY(i) * taper)
      const m = new THREE.Mesh(b, solid(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m)
    }
    box(0.125, 0.04, 0.3, 0, -0.07, 0.055, '#f4f2ea')
    box(0.115, 0.07, 0.14, 0, -0.02, 0.125, L.shoe, 0.1)
    box(0.115, 0.11, 0.14, 0, 0.0, -0.015, L.shoe)
    box(0.05, 0.03, 0.09, 0, 0.022, 0.09, '#f4f2ea', -0.6)
    return g
  }
  apply(p) {
    const rad = Math.PI / 180
    this.body.rotation.z = 0; this.body.position.set(0, 0, 0)
    if (p.roll) { const a = p.roll * rad, py = 0.14; this.body.rotation.z = a; this.body.position.set(Math.sin(a) * py, py - Math.cos(a) * py + Math.sin(a) * 0.08, 0) }
    // spine
    const at = (s) => {
      const a = (p.pitch + p.bend * Math.max(0, s)) * rad, tw = p.twist * rad * Math.min(1, Math.max(0, s))
      const u = V(0, Math.cos(a), Math.sin(a)), f = V(0, -Math.sin(a), Math.cos(a)), x = V(1, 0, 0)
      return { u, x: V().copy(x).multiplyScalar(Math.cos(tw)).addScaledVector(f, -Math.sin(tw)), f: V().copy(f).multiplyScalar(Math.cos(tw)).addScaledVector(x, Math.sin(tw)) }
    }
    const hip = V(...p.hip)
    const L = this.look, wa = 1 + L.waist * 0.26, reach = 0.165 + L.shoulders * 0.022 + L.chest * 0.012
    const spec = [[-0.09, 0.07, 0.07], [-0.05, 0.135, 0.105], [0.03, 0.145, 0.108], [0.1, 0.125 * wa, 0.1 * wa], [0.13, 0.13 * wa, 0.105 * wa], [0.28, 0.14 * (1 + L.chest * 0.1), 0.11 * (1 + L.chest * 0.16)], [0.38, 0.165 * (1 + L.chest * 0.13), 0.122 * (1 + L.chest * 0.34)], [0.46, 0.15 * (1 + L.shoulders * 0.14), 0.092 * (1 + L.chest * 0.1)], [0.5, 0.055, 0.055], [0.6, 0.05, 0.05]]
    const rings = []
    const spine = (h) => { const s = h / 0.5, b = at(s); const pt = V().copy(hip); const n = 6; for (let i = 0; i < n; i++) pt.addScaledVector(at((s * (i + 0.5)) / n).u, h / n); return { ...b, pt } }
    for (const [h, rx, ry] of spec) { const b = spine(h); rings.push({ c: b.pt, x: b.x, y: b.f, rx, ry }) }
    this.torso.update(rings)
    const chest = spine(0.36)
    this.logo.position.copy(chest.pt).addScaledVector(chest.f, 0.12 * (1 + L.chest * 0.34) + 0.002)
    this.logo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(chest.x, chest.u, chest.f))
    // head
    const nk = spine(0.58), hp = p.head * rad
    const hu = V().copy(nk.u).multiplyScalar(Math.cos(hp)).addScaledVector(nk.f, Math.sin(hp)), hf = V().crossVectors(nk.x, hu)
    this.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(nk.x, hu, hf))
    this.head.position.copy(nk.pt).addScaledVector(hu, 0.13).addScaledVector(hf, 0.015)
    // limbs
    const sh = spine(0.43), pelvis = at(0)
    for (const i of [0, 1]) {
      const s = i ? -1 : 1
      const S = V().copy(sh.pt).addScaledVector(sh.x, s * reach)
      const arm = solve(S, V(...(i ? p.handR : p.hand)), UPPER_ARM, FOREARM, V(...(i ? p.elbowR : p.elbow)))
      this.arms[i].update(limbRings(S, arm, this.armSpec))
      this.hands[i].copy(arm.end)
      this.fists[i].position.copy(arm.end)
      this.fists[i].quaternion.setFromUnitVectors(V(0, 0, 1), V().subVectors(arm.end, arm.mid).normalize())
      const H = V().copy(hip).addScaledVector(pelvis.x, s * 0.082).addScaledVector(pelvis.u, -0.02)
      const leg = solve(H, V(...(i ? p.footR : p.foot)), THIGH, SHIN, V(...(i ? p.kneeR : p.knee)))
      this.legs[i].update(limbRings(H, leg, this.legSpec))
      const a = (i ? p.toeR : p.toe) * rad, d = V(0, -Math.sin(a), Math.cos(a)), n = V(0, Math.cos(a), Math.sin(a))
      this.shoes[i].position.copy(leg.end)
      this.shoes[i].quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), n, d))
    }
  }
  /** Points used to frame the camera. */
  points() {
    const out = [V().copy(this.head.position), ...this.hands.map((h) => h.clone()), ...this.shoes.map((s) => s.position.clone())]
    out.push(V().copy(this.head.position).add(V(0, 0.2, 0)), V().copy(this.head.position).add(V(0, 0, -0.18)), V().copy(this.head.position).add(V(0, 0, 0.18)))
    for (const l of this.legs) out.push(l.grid[5 * 6].clone())
    for (const a of this.arms) out.push(a.grid[4 * 6].clone())
    this.body.updateMatrix()
    return out.map((v) => v.applyMatrix4(this.body.matrix))
  }
}
