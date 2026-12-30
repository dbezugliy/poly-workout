// The low poly lifter. Limbs and torso are tubes of rings that are rebuilt every pose, so joints never gap.
import * as THREE from 'three'
import { hair, OVER_EARS } from './hair.js'

import { GRAY } from './rig-look.js'
import { STAND } from './pose.js'
import { TILE, texture, isPsx } from './psx.js'
export { GRAY }

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const UPPER_ARM = 0.27, FOREARM = 0.25, THIGH = 0.42, SHIN = 0.42
export const flat = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...extra })
const solid = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true })

class Tube {
  /** skin: which color is skin, the rest is cloth. down: how far along the texture each ring sits. */
  constructor(sides, colors, mat, skin, down) {
    this.sides = sides
    this.n = colors.length + 1
    const verts = colors.length * sides * 6 + sides * 6
    this.pos = new Float32Array(verts * 3)
    const col = new Float32Array(verts * 3)
    const c = new THREE.Color()
    let k = 0
    const put = (color, n, shade) => { c.set(color).multiplyScalar(shade); for (let i = 0; i < n; i++) { col[k++] = c.r; col[k++] = c.g; col[k++] = c.b } }
    colors.forEach((color) => { for (let s = 0; s < sides; s++) put(Array.isArray(color) ? color[s % 2] : color, 6, s % 2 ? 1 : 0.94) })
    put(colors[0], sides * 3, 1)
    put(colors[colors.length - 1], sides * 3, 1)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.normal = new Float32Array(verts * 3); g.setAttribute('normal', new THREE.BufferAttribute(this.normal, 3).setUsage(THREE.DynamicDrawUsage))
    const tex = new Float32Array(verts * 3), kind = (c) => (c === skin ? TILE.skin : TILE.cloth), across = 64 / sides; k = 0
    const uv = (u, j, t) => { tex[k++] = Math.round(u * across); tex[k++] = Math.round(down[j]); tex[k++] = t }
    colors.forEach((color, j) => { const t = kind(color); for (let s = 0; s < sides; s++) { uv(s, j, t); uv(s + 1, j, t); uv(s + 1, j + 1, t); uv(s, j, t); uv(s + 1, j + 1, t); uv(s, j + 1, t) } })
    for (const [j, c] of [[0, colors[0]], [colors.length, colors[colors.length - 1]]]) for (let s = 0; s < sides * 3; s++) uv(s, j, kind(c))
    g.setAttribute('tex', new THREE.BufferAttribute(tex, 3))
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
    if (!isPsx()) return
    // Rounded light: every corner faces straight out from the middle of its ring.
    k = 0
    const out = rings.map((r) => Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * Math.PI * 2; return V().addScaledVector(r.x, Math.cos(a) / r.rx).addScaledVector(r.y, Math.sin(a) / r.ry).normalize() })), set = (v) => { this.normal[k++] = v.x; this.normal[k++] = v.y; this.normal[k++] = v.z }
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < sides; i++) { const i2 = (i + 1) % sides, a = out[j][i], b = out[j][i2], c = out[j + 1][i2], d = out[j + 1][i]; set(a); set(b); set(c); set(a); set(c); set(d) }
    for (const j of [0, rings.length - 1]) for (let i = 0; i < sides; i++) { set(out[j][i]); set(out[j][i]); set(out[j][(i + 1) % sides]) }
    this.mesh.geometry.attributes.normal.needsUpdate = true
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

/** Passing expressions: other eyes and mouth for a moment. Numbers past the ones you can choose are only used here. */
export const FACES = { happy: { eyes: 6, mouth: 3 }, tired: { eyes: 7, mouth: 5 }, strain: { eyes: 7, mouth: 6 }, grit: { mouth: 6 }, shock: { eyes: 2, mouth: 5 }, angry: { eyes: 4, mouth: 7 }, broken: { mouth: 8, shade: true }, broken2: { mouth: 9, shade: true }, worried: { eyes: 8, mouth: 7 }, open: { mouth: 5 } }
function gloomTexture() {
  const c = document.createElement('canvas'); c.width = 48; c.height = 24
  const g = c.getContext('2d')
  const shade = g.createLinearGradient(0, 0, 0, 24); shade.addColorStop(0, 'rgba(70,90,200,.28)'); shade.addColorStop(1, 'rgba(70,90,200,0)')
  g.fillStyle = shade; g.fillRect(0, 0, 48, 24)
  g.fillStyle = '#2f57e8'; [13, 19, 15, 22, 17, 21, 14, 20, 12].forEach((h, i) => g.fillRect(5 + i * 4.5, 0, 2, h))
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace
  return t
}
let gloomMap
function faceTexture(look) {
  const c = document.createElement('canvas')
  c.width = 48; c.height = 32
  const g = c.getContext('2d')
  const px = (color, ...r) => { g.fillStyle = color; g.fillRect(...r) }
  const K = '#1b1e2e', W = '#ffffff', iris = look.eyeColor
  const eye = [() => {}, (e) => {
    e(K, 9, 9, 9, 2); e(K, 8, 10, 2, 2); e(W, 10, 11, 8, 6); e(iris, 12, 11, 5, 6); e(K, 13, 12, 3, 4); e(W, 13, 12, 1, 1); e(K, 9, 4, 8, 1); e(K, 8, 5, 2, 1)
  }, (e) => {
    e(K, 9, 8, 10, 1); e(W, 9, 9, 10, 9); e(iris, 11, 10, 6, 7); e(K, 12, 11, 4, 5); e(W, 12, 11, 2, 2); e(K, 9, 18, 10, 1); e(K, 10, 3, 7, 1); e(K, 9, 4, 2, 1)
  }, (e) => {
    e(K, 9, 12, 10, 2); e(W, 10, 14, 8, 3); e(iris, 12, 14, 5, 3); e(K, 13, 14, 3, 2); e(K, 9, 6, 9, 1)
  }, (e) => {
    e(K, 8, 9, 4, 2); e(K, 11, 10, 8, 2); e(W, 10, 12, 8, 4); e(iris, 13, 12, 4, 4); e(K, 14, 12, 2, 4); e(K, 8, 4, 4, 2); e(K, 11, 5, 4, 2); e(K, 14, 6, 5, 2)
  }, (e) => { e(iris, 12, 11, 4, 5); e(K, 12, 12, 4, 4); e(W, 12, 11, 1, 1) }, (e) => {
    e(K, 9, 13, 2, 2); e(K, 10, 11, 3, 2); e(K, 13, 10, 3, 2); e(K, 15, 11, 3, 2); e(K, 17, 13, 2, 2); e(K, 10, 5, 7, 1)
  }, (e) => {
    e(K, 9, 8, 3, 2); e(K, 12, 10, 3, 2); e(K, 15, 12, 4, 2); e(K, 12, 14, 3, 2); e(K, 9, 16, 3, 2)
  }, (e) => {
    e(K, 9, 10, 10, 1); e(W, 10, 11, 8, 6); e(iris, 12, 12, 4, 4); e(K, 13, 13, 2, 2); e(K, 9, 7, 3, 1); e(K, 12, 6, 3, 1); e(K, 15, 5, 4, 1)
  }][look.eyes] ?? (() => {})
  for (const m of [0, 1]) {
    eye((color, x, y, w, h) => px(color, m ? 48 - x - w : x, y, w, h))
    if (look.blush) px('rgba(244,67,31,.35)', m ? 48 - 7 - 5 : 7, 19, 5, 2)
  }
  const lip = '#7a3426'
  ;[() => {}, () => { px(lip, 21, 24, 6, 1); px(lip, 20, 23, 1, 1) }, () => { px(lip, 20, 24, 8, 1); px(lip, 19, 23, 1, 1); px(lip, 28, 23, 1, 1) },
    () => { px(lip, 18, 22, 12, 5); px(W, 19, 23, 10, 2); px('#c8505a', 21, 26, 6, 1) }, () => px(lip, 20, 24, 8, 1), () => { px(lip, 21, 22, 6, 5); px('#c8505a', 22, 25, 4, 2) },
    () => { px(lip, 18, 21, 12, 6); px(W, 19, 22, 10, 4); for (const x of [21, 24, 27]) px(lip, x, 22, 1, 4); px(lip, 19, 24, 10, 1) }, () => { px(lip, 20, 23, 8, 1); px(lip, 19, 24, 1, 2); px(lip, 28, 24, 1, 2) },
    // a trembling lip, in two halves of a shiver
    ...[0, 1].map((k) => () => { for (let i = 0; i < 6; i++) px(K, 17 + i * 2.5, 24 + ((i + k) % 2) * 1.4, 2.8, 1.5) })][look.mouth]?.()
  if (look.shade) {
    // Everything above the cheeks is lost in shadow, ragged at the edge.
    px('#1c0a12', 0, 0, 48, 18); for (let i = 0; i < 12; i++) px('#1c0a12', i * 4, 18, 2.4, 1 + ((i * 5) % 3))
  }
  const t = new THREE.CanvasTexture(c)
  t.magFilter = t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// How each face shape changes the head: overall width, jaw narrowing, how far the chin drops and juts out.
const FACE = [
  { w: 1, jaw: 0.26, drop: 1.14, jut: 0.62 }, { w: 1.07, jaw: 0.1, drop: 1.02, jut: 0.46 }, { w: 1.02, jaw: -0.2, drop: 1.14, jut: 0.66 },
  { w: 0.92, jaw: 0.16, drop: 1.42, jut: 0.7 }, { w: 1.06, jaw: 0.62, drop: 1.26, jut: 0.72 }, { w: 1, jaw: 0.02, drop: 1.32, jut: 0.98 },
]
function headPoint(theta, phi, r = 1, shape = FACE[0]) {
  // theta 0 faces forward, phi 0 is the middle of the face.
  let x = Math.sin(theta) * Math.cos(phi) * shape.w, y = Math.sin(phi), z = Math.cos(theta) * Math.cos(phi)
  if (y < 0) {
    // The lower half is a jaw: it narrows, drops and pushes forward into a chin.
    const d = -y
    x *= 1 - d * shape.jaw
    z = z * (1 - d * 0.18) + d * d * shape.jut
    y *= shape.drop
  }
  return V(x * 0.148 * r, y * 0.158 * r, z * 0.148 * r)
}

function patch(t0, t1, p0, p1, nt, np, r, shape) {
  const pos = [], uv = []
  for (let j = 0; j < np; j++) for (let i = 0; i < nt; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]
    for (const [a, b] of q) {
      const p = headPoint(t0 + ((t1 - t0) * a) / nt, p0 + ((p1 - p0) * b) / np, r, shape)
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
  const head = new THREE.Group(), PI = Math.PI, shape = FACE[look.shape] ?? FACE[0]
  const on = (t, p, r) => headPoint(t, p, r, shape)
  const skull = new THREE.Mesh(patch(-PI, PI, -PI / 2, PI / 2, 10, 8, 1, shape), new THREE.MeshLambertMaterial({ color: look.skin, emissive: look.skin, emissiveIntensity: 0.16, flatShading: true, side: THREE.DoubleSide }))
  const face = new THREE.Mesh(patch(-1.05, 1.05, -0.78, 0.55, 8, 6, 1.02, shape), new THREE.MeshBasicMaterial({ map: faceTexture(look), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide }))
  head.add(skull, face); head.userData = { face, shape }
  if (!OVER_EARS.includes(look.style)) for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.04), skull.material); ear.position.set(s * 0.148 * shape.w, -0.01, 0); head.add(ear) }

  for (const m of hair(look, shape, on, patch)) head.add(m)

  if (look.glasses) {
    const m = solid(look.glassesColor), w = shape.w, add = (g, x, y, z, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; head.add(o); return o }
    for (const s of [-1, 1]) {
      const ring = look.glasses === 2 ? new THREE.TorusGeometry(0.043, 0.0065, 4, 10) : new THREE.TorusGeometry(0.056, 0.0075, 4, 4).rotateZ(PI / 4).scale(1.12, 0.82, 1)
      add(ring, s * 0.062 * w, 0, 0.152, s * 0.3)
      if (look.glasses === 3) add(new THREE.CircleGeometry(0.056, 4).rotateZ(PI / 4).scale(1.12, 0.82, 1), s * 0.062 * w, 0, 0.153, s * 0.3).material = new THREE.MeshLambertMaterial({ color: '#14151c', side: THREE.DoubleSide })
      const a = V(s * 0.108 * w, 0.012, 0.137), b = V(s * 0.158 * w, 0.004, -0.02), arm = add(new THREE.BoxGeometry(0.009, 0.012, a.distanceTo(b)), 0, 0, 0)
      arm.position.addVectors(a, b).multiplyScalar(0.5); arm.lookAt(b)
    }
    add(new THREE.BoxGeometry(0.034, 0.01, 0.01), 0, 0.008, 0.166)
  }
  // Lit as a ball rather than as flat faces, when light is worked out at the corners.
  { const g = skull.geometry, p = g.attributes.position, n = g.attributes.normal, v = V(); texture(g, 'skin', 128); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z) } }
  head.traverse((o) => { if (o.isMesh && o !== face) o.castShadow = true })
  return head
}

const TORSO_DOWN = [-12, -6, 4, 13, 17, 36, 49, 59, 68, 78]
const LERP3 = ['hip', 'hand', 'handR', 'elbow', 'elbowR', 'foot', 'footR', 'knee', 'kneeR']
const LERP1 = ['pitch', 'bend', 'twist', 'head', 'toe', 'toeR', 'roll']
// Limbs can be posed two ways. hand and foot say where the end goes, for hands on a bar or feet on the floor.
// up + fore and thigh + shin say which way each bone points, for anything that swings on a joint: curls, raises, flies, kicks.
const DIRS = ['up', 'fore', 'thigh', 'shin']
// ankle: how far the foot points, for legs posed by bones. drop: hands hang on straight arms. reach: hands stay out in front on straight arms. clasp: hands behind the head. sole: feet turned sole to sole.
const EXTRA = { ankle: 20, drop: 0, reach: 0, clasp: 0, sole: 0 }
function slerp(a, b, k) {
  const A = V(...a).normalize(), B = V(...b).normalize(), w = Math.acos(Math.max(-1, Math.min(1, A.dot(B))))
  return w < 0.001 ? A : A.multiplyScalar(Math.sin((1 - k) * w) / Math.sin(w)).addScaledVector(B, Math.sin(k * w) / Math.sin(w))
}
export { STAND }
const mirror = (p) => [-p[0], p[1], p[2]]
const full = (p) => ({ ...p, handR: p.handR ?? mirror(p.hand), elbowR: p.elbowR ?? mirror(p.elbow), footR: p.footR ?? mirror(p.foot), kneeR: p.kneeR ?? mirror(p.knee), toeR: p.toeR ?? p.toe, ...Object.fromEntries(DIRS.map((d) => [d + 'R', p[d + 'R'] === undefined ? p[d] && mirror(p[d]) : p[d + 'R']])) })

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
  for (const f in EXTRA) { const x = A[f] ?? EXTRA[f]; o[f] = x + ((B[f] ?? EXTRA[f]) - x) * k }
  for (const d of DIRS) for (const f of [d, d + 'R']) if (A[f] && B[f]) o[f] = slerp(A[f], B[f], k)
  if (A.sh && B.sh) o.sh = A.sh.map((v, n) => v + (B.sh[n] - v) * k)
  // Nothing sinks through the floor when a move overshoots.
  if (!o.roll) for (const f of ['hand', 'handR', 'foot', 'footR']) o[f][1] = Math.max(o[f][1], Math.min(A[f][1], B[f][1]))
  if (A.lean || B.lean) {
    // Lying on one side: everything above was given in the room, so turn it into the tilted body's own directions.
    const a = -((A.lean ?? 0) + ((B.lean ?? 0) - (A.lean ?? 0)) * k) * Math.PI / 180, q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a), back = q.clone().invert(), hip = V(...o.hip)
    for (const f of ['hand', 'handR', 'foot', 'footR']) o[f] = V(...o[f]).sub(hip).applyQuaternion(back).toArray()
    for (const f of ['elbow', 'elbowR', 'knee', 'kneeR', ...DIRS, ...DIRS.map((d) => d + 'R')]) if (o[f]) o[f] = V(...o[f]).applyQuaternion(back).toArray()
    o.hip = [0, 0, 0]; o.tip = { q, at: hip }
  }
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
  /** Below 1, see makes the whole figure see-through. */
  constructor(look, see = 1) {
    this.see = see
    this.group = new THREE.Group()   // place and turn this one
    this.body = new THREE.Group()    // rolls about the body's own length
    this.group.add(this.body)
    this.hands = [V(), V(), V(), V()]   // both hands, then both ankles
    this.setLook(look)
  }
  setLook(look) {
    this.body.traverse((o) => { o.geometry?.dispose() })
    this.body.clear()
    const mat = flat()
    this.look = look
    const ref = look.costume === 'ref', L = ref ? { ...look, topStyle: 0, bottomStyle: 1, bottom: '#1d1f29', accent: '#1d1f29' } : look, shirt = ref ? ['#ffffff', '#1d1f29'] : L.top
    for (const k in this.maps ?? {}) this.maps[k].dispose()
    this.maps = {}; const worn = this.worn, gloomy = !!this.lines; this.worn = this.lines = null
    const tank = L.topStyle === 1, long = L.topStyle === 2, pants = L.bottomStyle === 1
    this.torso = new Tube(8, [L.bottom, L.bottom, L.bottom, shirt, shirt, shirt, shirt, L.skin, L.skin], mat, L.skin, TORSO_DOWN)
    const sock = L.skin === GRAY.skin ? '#cdd1d8' : '#f4f2ea'
    const legColors = pants ? [...Array(11).fill(L.bottom), L.accent] : [L.bottom, L.bottom, L.bottom, L.skin, L.skin, L.skin, sock, sock, L.accent, sock, L.accent, sock]
    const arm = tank ? L.skin : shirt
    const armColors = [arm, arm, arm, ...Array(4).fill(long ? L.top : L.skin), L.accent, L.accent]
    this.legSpec = LEG.map(([t, x, y]) => {
      const k = t <= 1 ? 1 + L.thighs * 0.3 * Math.min(1, Math.max(0, t + 0.2) * 2) : 1 + L.calves * 0.38 * Math.max(0, 1 - Math.abs(t - 1.35) / 0.45)
      // Below -1 the whole lower leg thins out, not just the muscle.
      const thin = t > 1 ? 1 + Math.min(0, L.calves + 1) * 0.3 + Math.min(0, L.thighs + 1) * 0.3 * Math.max(0, 1 - (t - 1) / 0.3) : 1
      const loose = (pants && t > 0.52 ? 1.22 : 1) * thin
      return [t, x * k * loose, y * k * loose]
    })
    this.armSpec = ARM.map(([t, r]) => {
      const bulge = 1 + L.arms * 0.5 * Math.max(0, 1 - Math.abs(t - 0.5) / 0.6) + L.shoulders * 0.28 * Math.max(0, 1 - Math.abs(t - 0.08) / 0.35)
      const fit = tank && t < 0.44 ? 0.76 : long && t > 0.44 && t < 1.73 ? 1.12 : 1
      return [t, r * bulge * fit * (L.arms > 0 && t > 1 && t < 1.6 ? 1 + L.arms * 0.18 : 1)]
    })
    this.legs = [0, 1].map(() => new Tube(6, legColors, mat, L.skin, LEG.map(([t]) => t * 54)))
    this.arms = [0, 1].map(() => new Tube(6, armColors, mat, L.skin, ARM.map(([t]) => t * 34)))
    this.head = buildHead(L)
    this.fists = [0, 1].map((s) => this.makeHand(L, s ? -1 : 1))
    this.shoes = [0, 1].map(() => this.makeShoe(L))
    this.body.add(this.torso.mesh, this.head, ...this.legs.map((t) => t.mesh), ...this.arms.map((t) => t.mesh), ...this.fists, ...this.shoes)
    if (this.see < 1) this.body.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity: this.see, side: THREE.FrontSide }); o.castShadow = false } })
    if (this.swirls) { this.swirls = null; this.dizzy(true) }
    if (worn) this.express(worn)
    if (gloomy) this.gloom(true)
  }
  /** Something to wear for a show: 'red' or 'blue' boxing gloves, 'ref' for a referee, or nothing to change back. */
  dress(costume = null) {
    const { costume: was = null, ...own } = this.look
    if (costume !== was) this.setLook(costume ? { ...own, costume } : own)
  }
  /** Puts on one of FACES, or the person's own face again. A blank face stays blank. */
  express(name) {
    if (name === this.worn) return
    this.worn = name
    const { face } = this.head.userData, L = this.look, f = FACES[name] ?? {}
    this.maps.own ??= face.material.map
    face.material.map = !f || !name ? this.maps.own : (this.maps[name] ??= faceTexture({ ...L, eyes: L.eyes ? f.eyes ?? L.eyes : 0, mouth: L.mouth || f.shade ? f.mouth ?? L.mouth : 0, shade: f.shade }))
  }
  /** Blue lines down the forehead: this one hurts. */
  gloom(on) {
    if (!on) { if (this.lines) this.head.remove(this.lines); this.lines = null; return }
    if (this.lines) return
    this.lines = new THREE.Mesh(patch(-0.95, 0.95, -0.12, 0.8, 8, 5, 1.045, this.head.userData.shape), new THREE.MeshBasicMaterial({ map: (gloomMap ??= gloomTexture()), transparent: true, depthTest: false, depthWrite: false }))   // over the fringe, and only from the front
    this.lines.renderOrder = 19
    this.head.add(this.lines)
  }
  /** Swirls over the eyes, for when it was all too much. */
  dizzy(on) {
    if (!on) { this.swirls?.forEach((s) => this.head.remove(s)); this.swirls = null; return }
    if (this.swirls) return
    this.swirls = [-1, 1].map((s) => {
      const g = new THREE.Group(), pts = Array.from({ length: 25 }, (_, i) => { const a = i * 0.5, r = 0.002 + i * 0.0024; return V(Math.cos(a) * r, Math.sin(a) * r, 0.004) })
      const eye = new THREE.Mesh(new THREE.CircleGeometry(0.07, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }))
      g.add(eye, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.008, 3), new THREE.MeshBasicMaterial({ color: '#1b1e2e' })))
      g.position.set(s * 0.072, 0.005, 0.158); g.rotation.y = s * 0.35
      this.head.add(g)
      return g
    })
  }
  makeHand(L, s) {
    const h = new THREE.Group(), glove = { red: '#e2231a', blue: '#2563eb' }[L.costume], m = solid(glove ?? L.skin)
    if (glove) {
      const add = (geo, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, solid(c)); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; h.add(o) }
      add(new THREE.IcosahedronGeometry(0.088, 1), glove, 0, 0, 0.06, 0.95, 0.9, 1.12); add(new THREE.DodecahedronGeometry(0.036, 0), glove, -s * 0.07, 0.025, 0.05, 1, 1, 1.4)
      const cuff = new THREE.CylinderGeometry(0.06, 0.056, 0.07, 7); cuff.rotateX(Math.PI / 2); add(cuff, '#f4f2ea', 0, 0, -0.035)
      return h
    }
    const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), m); palm.scale.set(0.95, 0.85, 1.15); palm.position.z = 0.03
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.06), m); thumb.position.set(-s * 0.045, 0.02, 0.035); thumb.rotation.y = -s * 0.5
    texture(palm.geometry, 'skin', 128); texture(thumb.geometry, 'skin', 128)
    palm.castShadow = true
    h.add(palm, thumb)
    return h
  }
  makeShoe(L) {
    const g = new THREE.Group()
    const box = (w, h, d, x, y, z, c, taper = 1) => {
      const b = new THREE.BoxGeometry(w, h, d); const p = b.attributes.position
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, p.getY(i) * taper)
      const m = new THREE.Mesh(texture(b, 'cloth', 128), solid(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m)
    }
    box(0.125, 0.04, 0.3, 0, -0.07, 0.055, '#f4f2ea')
    box(0.115, 0.07, 0.14, 0, -0.02, 0.125, L.accent, 0.1)
    box(0.115, 0.11, 0.14, 0, 0.0, -0.015, L.accent)
    box(0.05, 0.03, 0.09, 0, 0.022, 0.09, '#f4f2ea', -0.6)
    return g
  }
  apply(p, t = 0) {
    const rad = Math.PI / 180
    this.body.quaternion.identity(); this.body.position.set(0, 0, 0)
    if (p.tip) { this.body.quaternion.copy(p.tip.q); this.body.position.copy(p.tip.at) }
    this.swirls?.forEach((s) => { s.rotation.z = -t * Math.PI * 4 })
    if (p.roll) { const a = p.roll * rad, py = 0.14; this.body.rotation.z = a; this.body.position.set(Math.sin(a) * py, py - Math.cos(a) * py + Math.abs(Math.sin(a)) * 0.08, 0) }
    // spine
    const at = (s) => {
      const a = (p.pitch + p.bend * Math.max(0, s)) * rad, tw = p.twist * rad * Math.min(1, Math.max(0, s))
      const u = V(0, Math.cos(a), Math.sin(a)), f = V(0, -Math.sin(a), Math.cos(a)), x = V(1, 0, 0)
      return { u, x: V().copy(x).multiplyScalar(Math.cos(tw)).addScaledVector(f, -Math.sin(tw)), f: V().copy(f).multiplyScalar(Math.cos(tw)).addScaledVector(x, Math.sin(tw)) }
    }
    const hip = V(...p.hip)
    // sh pins the shoulders, for moves that roll up from them.
    if (p.sh) { hip.set(0, 0, 0); for (let i = 0; i < 6; i++) hip.addScaledVector(at((0.86 * (i + 0.5)) / 6).u, -0.43 / 6); hip.add(V(...p.sh)) }
    // Past 1.5 the belly also grows forward, over the belt.
    const L = this.look, big = Math.max(0, L.waist - 1.5), wa = 1 + Math.min(1.5, L.waist) * 0.26 + big * 0.12, wy = wa + big * 0.16, reach = 0.165 + L.shoulders * 0.022 + L.chest * 0.012
    const spec = [[-0.09, 0.07, 0.07], [-0.05, 0.135, 0.105], [0.03, 0.145 * (1 + big * 0.09), 0.108 * (1 + big * 0.14), big * 0.012], [0.1, 0.125 * wa, 0.1 * wy, big * 0.024], [0.13, 0.13 * wa, 0.105 * wy, big * 0.024], [0.28, 0.14 * (1 + L.chest * 0.1 + big * 0.07), 0.11 * (1 + L.chest * 0.16 + big * 0.1), big * 0.01], [0.38, 0.165 * (1 + L.chest * 0.13), 0.122 * (1 + L.chest * 0.34)], [0.46, 0.15 * (1 + L.shoulders * 0.14), 0.092 * (1 + L.chest * 0.1)], [0.5, 0.055, 0.055], [0.6, 0.05, 0.05]]
    const rings = []
    const spine = (h) => { const s = h / 0.5, b = at(s); const pt = V().copy(hip); const n = 6; for (let i = 0; i < n; i++) pt.addScaledVector(at((s * (i + 0.5)) / n).u, h / n); return { ...b, pt } }
    for (const [h, rx, ry, out = 0] of spec) { const b = spine(h); rings.push({ c: b.pt.addScaledVector(b.f, out), x: b.x, y: b.f, rx, ry }) }
    this.torso.update(rings); this.rings = rings
    this.chest = spine(0.34)
    // head
    const nk = spine(0.58), hp = p.head * rad
    const hu = V().copy(nk.u).multiplyScalar(Math.cos(hp)).addScaledVector(nk.f, Math.sin(hp)), hf = V().crossVectors(nk.x, hu)
    this.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(nk.x, hu, hf))
    this.head.position.copy(nk.pt).addScaledVector(hu, 0.13).addScaledVector(hf, 0.015)
    // limbs
    const sh = spine(0.43), pelvis = at(0)
    this.joints = []
    // Bones laid out by direction, instead of reaching for a point.
    const limb = (root, a, b, l1, l2, pole) => {
      const mid = V().copy(root).addScaledVector(V(...a), l1), end = V().copy(mid).addScaledVector(V(...b), l2), way = V().subVectors(end, root).normalize()
      const bent = V().subVectors(mid, root); bent.addScaledVector(way, -bent.dot(way))
      const out = bent.length() > 0.03 ? bent : V(...pole).addScaledVector(way, -V(...pole).dot(way))
      return { mid, end, out: out.normalize() }
    }
    for (const i of [0, 1]) {
      const s = i ? -1 : 1
      const S = V().copy(sh.pt).addScaledVector(sh.x, s * reach)
      const side = i ? 'R' : '', target = V(...p['hand' + side]), pole = p['elbow' + side]
      if (p.drop) target.y += (S.y - Math.sqrt(Math.max(0, 0.514 ** 2 - (target.x - S.x) ** 2 - (target.z - S.z) ** 2)) - target.y) * p.drop
      if (p.reach) target.z += (S.z + Math.sqrt(Math.max(0, 0.514 ** 2 - (target.x - S.x) ** 2 - (target.y - S.y) ** 2)) - target.z) * p.reach
      if (p.clasp) target.lerp(V().copy(this.head.position).addScaledVector(nk.x, s * 0.13).addScaledVector(hf, -0.06), p.clasp)
      const arm = p['up' + side] ? limb(S, p['up' + side], p['fore' + side], UPPER_ARM, FOREARM, pole) : solve(S, target, UPPER_ARM, FOREARM, p.clasp ? V().copy(nk.x).multiplyScalar(s).addScaledVector(hf, 0.5) : V(...pole))
      this.arms[i].update(limbRings(S, arm, this.armSpec))
      this.hands[i].copy(arm.end)
      this.fists[i].position.copy(arm.end)
      this.fists[i].quaternion.setFromUnitVectors(V(0, 0, 1), V().subVectors(arm.end, arm.mid).normalize())
      const H = V().copy(hip).addScaledVector(pelvis.x, s * 0.082).addScaledVector(pelvis.u, -0.02)
      const bones = p['thigh' + side] && [...p['thigh' + side]], leg = bones ? limb(H, bones, p['shin' + side], THIGH, SHIN, [0, bones[2], -bones[1]]) : solve(H, V(...p['foot' + side]), THIGH, SHIN, V(...p['knee' + side]))
      this.hands[i + 2].copy(leg.end)
      this.legs[i].update(limbRings(H, leg, this.legSpec))
      this.joints[i] = { S, E: arm.mid, W: arm.end, H, K: leg.mid, A: leg.end }
      const a = (i ? p.toeR ?? p.toe : p.toe) * rad, d = V(0, -Math.sin(a), Math.cos(a)), n = V(0, Math.cos(a), Math.sin(a))
      this.shoes[i].position.copy(leg.end)
      this.shoes[i].quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), n, d))
      if (bones) {
        // Feet follow the shin: ankle 0 is flexed, 90 is toes fully pointed.
        const z = V().subVectors(leg.end, leg.mid).normalize(), front = V().copy(leg.out).addScaledVector(z, -leg.out.dot(z)).normalize(), k = p.ankle * rad
        const fd = V().copy(front).multiplyScalar(Math.cos(k)).addScaledVector(z, Math.sin(k)), fn = V().copy(z).multiplyScalar(-Math.cos(k)).addScaledVector(front, Math.sin(k))
        this.shoes[i].quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(fn, fd), fn, fd))
      }
      if (p.sole) this.shoes[i].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -s * p.sole * rad))
      if (p.point) {
        // Pointed toes: the shoe carries on along the shin, sole to the back of the leg.
        const z = V().subVectors(leg.end, leg.mid).normalize(), y = V().copy(leg.out).addScaledVector(z, -leg.out.dot(z)).normalize()
        this.shoes[i].quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.3))
      }
      if (p.level) this.shoes[i].quaternion.premultiply(p.tip.q.clone().invert())
    }
  }
  /** Points used to frame the camera. */
  points() {
    const out = [V().copy(this.head.position), ...this.hands.slice(0, 2).map((h) => h.clone()), ...this.shoes.map((s) => s.position.clone())]
    out.push(V().copy(this.head.position).add(V(0, 0.2, 0)), V().copy(this.head.position).add(V(0, 0, -0.18)), V().copy(this.head.position).add(V(0, 0, 0.18)))
    for (const l of this.legs) out.push(l.grid[5 * 6].clone())
    for (const a of this.arms) out.push(a.grid[4 * 6].clone())
    this.body.updateMatrix()
    return out.map((v) => v.applyMatrix4(this.body.matrix))
  }
}
