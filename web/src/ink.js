// The 2D theme's artist. It takes a posed lifter and what they hold, and draws them flat, the way a cel is made: a pen line
// that is heavier on the shadow side, one flat color per area, one hard shadow tone, and the whole thing slightly faded.
import * as THREE from 'three'
import { FACES } from './rig.js'
import { toHsl, fromHsl } from './rig-look.js'
import { drawMark } from './marks.js'

export const INK = '#241c20', PAPER = '#f3e9d2'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * k)) }
const memo = (fn) => { const seen = new Map(); return (c) => { let v = seen.get(c); if (!v) { if (seen.size > 600) seen.clear(); seen.set(c, (v = fn(c))) } return v } }
/** A bright screen color as sun-bleached paint: less saturated, leaning towards warm paper. */
export const fade = memo((c) => { const [h, s, l] = toHsl(c); return mix(fromHsl(h, s * 0.74, l), '#ecdcb8', 0.13) })
/** The one shadow tone: darker, a little cooler. */
const dusk = memo((c) => { const [r, g, b] = rgb(c); return hex([r * 0.7, g * 0.67, b * 0.74]) })
const lit = memo((c) => mix(c, '#fff8e6', 0.32))

function hull(pts) {
  if (pts.length < 4) return pts
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), out = []
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  for (const list of [p, p.slice().reverse()]) {
    const from = out.length
    for (const q of list) { while (out.length >= from + 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop(); out.push(q) }
    out.pop()
  }
  return out
}
const RING = Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * TAU), Math.sin((i / 14) * TAU)])
const unique = new WeakMap()
/** The corners of a shape, each once. */
function corners(geo) {
  let list = unique.get(geo)
  if (!list) {
    const p = geo.attributes.position, seen = new Set(); list = []
    for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = v.toArray().map((x) => x.toFixed(4)).join(); if (!seen.has(k)) { seen.add(k); list.push(v) } }
    unique.set(geo, list)
  }
  return list
}
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]

export class Ink {
  /** o.line: pen width in pixels. o.tone: a last change to every color, such as evening or sunset. */
  begin(g, cam, W, H, o = {}) {
    this.g = g; this.W = W; this.H = H; this.line = o.line ?? 1.5; this.tone = o.tone ?? null; this.pen = o.pen ?? INK
    this.m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    this.f = (cam.projectionMatrix.elements[5] * H) / 2
    this.eye = V().setFromMatrixPosition(cam.matrixWorld)
    this.right = V().setFromMatrixColumn(cam.matrixWorld, 0); this.upward = V().setFromMatrixColumn(cam.matrixWorld, 1)
    this.sun = o.sun ?? [-0.62, -0.78]     // where the light comes from on the page
    this.sun3 = V().copy(this.right).multiplyScalar(this.sun[0]).addScaledVector(this.upward, -this.sun[1]).addScaledVector(V().subVectors(this.eye, V()).normalize(), 0.3).normalize()
    this.list = []; this.all = this.list
    g.lineJoin = 'round'; g.lineCap = 'round'
  }
  c(color) { const f = fade(color); return this.tone ? this.tone(f) : f }
  sh(color) { const f = dusk(fade(color)); return this.tone ? this.tone(f, true) : f }
  li(color) { const f = lit(fade(color)); return this.tone ? this.tone(f) : f }
  /** A place in the room as [x, y, distance] on the page. */
  at(v) {
    const e = this.m.elements, w = Math.max(0.05, e[3] * v.x + e[7] * v.y + e[11] * v.z + e[15])
    return [((e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12]) / w * 0.5 + 0.5) * this.W, (0.5 - ((e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13]) / w) * 0.5) * this.H, w]
  }
  unit(p, draw, extra) { const u = { p, d: this.at(p)[2], draw, ...extra }; this.list.push(u); return u }
  trace(pts, close = true) { const g = this.g; pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath() }
  /** The pen line around some shapes together: thicker away from the light. */
  outline(shapes, k = 1) {
    const g = this.g, l = this.line * k
    g.strokeStyle = g.fillStyle = this.pen
    g.beginPath(); for (const s of shapes) this.trace(s)
    g.lineWidth = l * 2; g.stroke()
    g.save(); g.translate(-this.sun[0] * l * 0.75, -this.sun[1] * l * 0.75); g.stroke(); g.restore()
  }
  /** Flat color, with a hair of overlap so neighbours never show a seam. */
  fill(shape, color) { const g = this.g; g.fillStyle = g.strokeStyle = color; g.lineWidth = 0.7; g.beginPath(); this.trace(shape); g.fill(); g.stroke() }
  stroke(pts, k = 0.8, color = this.pen) { const g = this.g; g.strokeStyle = color; g.lineWidth = this.line * k; g.beginPath(); this.trace(pts, false); g.stroke() }

  // ---------------------------------------------------------------- limbs and bodies: rings of cloth and skin
  rings(rings, M, k = 1) {
    return rings.map((r) => {
      const c = r.c.clone().applyMatrix4(M), C = this.at(c), kk = typeof k === 'function' ? k(r) : k
      const ax = (v, len) => { const q = this.at(v.clone().multiplyScalar(len * kk).add(r.c).applyMatrix4(M)); return [q[0] - C[0], q[1] - C[1], q[2] - C[2]] }
      const A = ax(r.x, r.rx), B = ax(r.y, r.ry)
      return { c, C, A, B, pts: RING.map(([x, y]) => [C[0] + A[0] * x + B[0] * y, C[1] + A[1] * x + B[1] * y, A[2] * x + B[2] * y]) }
    })
  }
  /** Draws rings j0 to j1. colors has one entry per stretch between two rings. */
  tube(R, colors, j0, j1, { bare = false, shade = true, hems = true, from = j0 } = {}) {
    const shapes = []; for (let j = j0; j < j1; j++) shapes.push(hull([...R[j].pts, ...R[j + 1].pts]))
    if (!bare) this.outline(shapes)
    // The end nearer to us goes on last, so cuffs and stripes curve the right way.
    const order = shapes.map((_, i) => i); if (R[j0].C[2] < R[j1].C[2]) order.reverse()
    for (const i of order) this.fill(shapes[i], this.c(colors[j0 + i]))
    if (shade) {
      // The side away from the light, one hard edge, following the limb.
      const a = R[j0].C, b = R[j1].C; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const len = Math.hypot(nx, ny)
      if (len > 2) {
        nx /= len; ny /= len; if (nx * this.sun[0] + ny * this.sun[1] > 0) { nx = -nx; ny = -ny }
        const wide = (r) => Math.hypot(r.A[0] * nx + r.A[1] * ny, r.B[0] * nx + r.B[1] * ny)
        for (let j = Math.max(j0, from); j < j1; j++) {
          const p = R[j], q = R[j + 1], w = wide(p), v = wide(q), at = (r, n) => [r.C[0] + nx * n, r.C[1] + ny * n]
          this.fill([at(p, w), at(q, v), at(q, v * 0.3), at(p, w * 0.3)], this.sh(colors[j]))
        }
      }
    }
    const gap = (j) => (R[j + 1] ? Math.hypot(R[j + 1].C[0] - R[j].C[0], R[j + 1].C[1] - R[j].C[1]) : 99)
    if (hems) for (let j = j0 + 1; j < j1; j++) if (colors[j] !== colors[j - 1] && Math.min(gap(j - 1), gap(j)) > this.line * 7) this.hem(R[j])
  }
  /** The visible half of a cuff or hem. */
  hem(r, k = 0.9) {
    const n = r.pts.length; let i0 = 0; for (let i = 0; i < n; i++) if (r.pts[i][2] > 0 && r.pts[(i + 1) % n][2] <= 0) i0 = (i + 1) % n
    const arc = []; for (let i = 0; i < n; i++) { const p = r.pts[(i0 + i) % n]; if (p[2] > 0) break; arc.push(p) }
    if (arc.length > 1) this.stroke(arc, k)
  }

  /** A whole lifter. fists: hands closed around something. */
  figure(rig, { fists = false } = {}) {
    const M = rig.body.matrixWorld, L = rig.look, box = L.costume === 'red' || L.costume === 'blue'
    const world = (v) => v.clone().applyMatrix4(M)
    const T = this.rings(rig.torso.rings, M, (r) => (r.rx > 0.08 ? 1.05 : 1.02)), tc = rig.torso.colors.map((c) => (Array.isArray(c) ? c[0] : c)), ref = Array.isArray(rig.torso.colors[4]) ? rig.torso.colors[4] : null
    const middle = world(rig.torso.rings[4].c), chest = world(rig.torso.rings[6].c)
    let drawn = false
    this.unit(middle.lerp(chest, 0.5), () => {
      drawn = true; this.tube(T, tc, 0, 8, { from: tc.findIndex((c) => c !== tc[0]) })
      for (const l of legs) if (l.st.n) this.tube(l.R, l.col, 0, 2, { bare: true, hems: false, shade: false })
      if (ref) this.stripes(T)
      this.folds(T, rig)
      this.hem(T[7], 0.9)
    }, { torso: true, body: true })
    const J = rig.joints, legs = []
    for (const i of [0, 1]) {
      const { S, E, W, H, K, A } = J[i]
      const limb = (tube, cut, up, low, k, patch) => {
        const R = this.rings(tube.rings, M, k), n = R.length - 1, col = tube.colors, st = { n: 0 }
        if (patch) legs.push({ R, col, st })
        const joint = () => { if (++st.n === 2) this.tube(R, col, cut - 2, cut + 2, { bare: true }) }
        this.unit(world(up), () => { this.tube(R, col, 0, cut, { from: patch ? (col[3] === col[0] ? 2 : 3) : 0 }); patch?.(R, col); joint() }, { body: true, root: i + 1 })
        this.unit(world(low), () => { this.tube(R, col, cut - 1, n); joint() }, { body: true })
        return R
      }
      const mid = (a, b) => a.clone().lerp(b, 0.5)
      limb(rig.legs[i], 5, mid(H, K), mid(K, A), 0.94, (R, col) => {
        // Shorts are one piece of cloth with the hips.
        this.tube(T, tc, 1, 2, { bare: true, hems: false, shade: false }); this.tube(R, col, 1, 2, { bare: true, hems: false, shade: false })
      })
      const AR = limb(rig.arms[i], 5, mid(S, E), mid(E, W), 0.93)
      this.hand(world(W), world(E), L, { fist: fists || rig.grip, box, side: i ? -1 : 1, pole: world(S), wide: Math.hypot(...AR[8].A.slice(0, 2)) })
      this.shoe(rig.shoes[i], L)
      if (this.trail) this.smear(rig, i, world(W), this.c(box ? (L.costume === 'red' ? '#e2231a' : '#2563eb') : L.skin)), this.smear(rig, i + 2, world(A), this.c(L.accent))
    }
    this.head(rig)
    // The neck stays behind the chin and in its shadow, however far the head tips back.
    const neck = this.unit(world(rig.torso.rings[8].c).lerp(world(rig.torso.rings[9].c), 0.5), () => {
      const n = hull([...T[8].pts, ...T[9].pts]); this.outline([n]); this.fill(n, this.sh(L.skin))
      if (drawn) this.tube(T, tc, 7, 8, { bare: true, shade: false, hems: false }), this.hem(T[7], 0.9)
    }, { body: true, head: true }), top = this.list.find((u) => u.head && u !== neck && u.rig === rig)
    if (top) neck.d = Math.max(neck.d, top.d + 0.004)
  }
  stripes(T) {
    const g = this.g
    for (let i = 0; i < 14; i += 2) {
      const line = []; for (let j = 3; j <= 7; j++) if (T[j].pts[i][2] <= 0) line.push(T[j].pts[i])
      if (line.length > 2) { g.strokeStyle = this.c('#1d1f29'); g.lineWidth = Math.max(2, Math.hypot(T[5].A[0], T[5].A[1]) * 0.16); g.beginPath(); this.trace(line, false); g.stroke() }
    }
  }
  /** A few quick lines where the shirt creases at the waist. */
  folds(T, rig) {
    const a = T[3], b = T[5], s = 1 + Math.min(2, Math.abs(rig.bent ?? 0) / 25)
    for (const side of [1, -1]) {
      const w = [a.A[0] * side, a.A[1] * side], up = [b.C[0] - a.C[0], b.C[1] - a.C[1]], p = [a.C[0] + w[0] * 0.92, a.C[1] + w[1] * 0.92]
      this.stroke([p, [p[0] - w[0] * 0.32 * s + up[0] * 0.12, p[1] - w[1] * 0.32 * s + up[1] * 0.12]], 0.7)
      this.stroke([[p[0] + up[0] * 0.24, p[1] + up[1] * 0.24], [p[0] + up[0] * 0.3 - w[0] * 0.2 * s, p[1] + up[1] * 0.3 - w[1] * 0.2 * s]], 0.6)
    }
  }
  hand(W, E, L, { fist, box, side, pole }) {
    const d = V().subVectors(W, E).normalize(), c = W.clone().addScaledVector(d, box ? 0.05 : 0.03)
    this.unit(c.clone(), () => {
      const g = this.g, P = this.at(c), s = this.f / P[2], F = this.at(c.clone().addScaledVector(d, 0.1)), fx = (F[0] - P[0]) / (0.1 * s), fy = (F[1] - P[1]) / (0.1 * s), long = Math.min(1, Math.hypot(fx, fy)), a = Math.atan2(fy, fx)
      const S = this.at(pole), turn = Math.sign((S[0] - P[0]) * -fy + (S[1] - P[1]) * fx) || side
      g.save(); g.translate(P[0], P[1]); g.rotate(a); g.scale(s * 0.01, s * 0.01 * -turn)   // from here on in centimetres, fingers towards +x
      const l = this.line / (s * 0.01), draw = (paths, color) => {
        g.strokeStyle = this.pen; g.lineWidth = l * 2.3; for (const p of paths) g.stroke(p)
        g.fillStyle = color; for (const p of paths) g.fill(p)
      }
      const x = (v) => v * (0.62 + 0.38 * long)
      if (box) {
        const col = L.costume === 'red' ? '#e2231a' : '#2563eb', glove = new Path2D(), cuff = new Path2D(), thumb = new Path2D()
        cuff.rect(x(-12), -5.6, x(6), 11.2); glove.ellipse(x(2), 0, x(10.5), 9.2, 0, 0, TAU); thumb.ellipse(x(1), -7, x(5.5), 3.2, 0.25, 0, TAU)
        draw([cuff], this.c('#f4f2ea')); draw([glove], this.c(col)); g.fillStyle = this.sh(col); g.save(); g.clip(glove); g.fillRect(-20, 3, 40, 12); g.restore(); draw([thumb], this.c(col))
        g.fillStyle = this.li(col); g.beginPath(); g.ellipse(x(5), -4, x(2.6), 1.1, 0.4, 0, TAU); g.fill()
      } else if (fist) {
        const palm = new Path2D(), thumb = new Path2D()
        palm.roundRect(x(-4.6), -4.9, x(10.6), 9.8, 3); thumb.roundRect(x(-1.5), -6, x(7), 3.6, 1.8)
        draw([palm], this.c(L.skin)); g.fillStyle = this.sh(L.skin); g.fillRect(x(-3), 2.6, x(7.6), 2)
        g.strokeStyle = this.pen; g.lineWidth = l * 0.8; g.beginPath(); for (const y of [-1.2, 1, 3.1]) { g.moveTo(x(5.6), y); g.lineTo(x(1.8), y + 0.2) } g.stroke()
        draw([thumb], this.c(L.skin))
      } else {
        // An open hand: long, a little loose, with the thumb apart.
        const palm = new Path2D(), thumb = new Path2D()
        palm.moveTo(x(-4.5), -3.6); palm.quadraticCurveTo(x(2), -5, x(6), -4.4); palm.lineTo(x(12.6), -2.8); palm.quadraticCurveTo(x(14.6), -1.6, x(13.6), 0.2); palm.quadraticCurveTo(x(13.8), 2, x(11.6), 2.8); palm.lineTo(x(5), 4.4); palm.quadraticCurveTo(x(-1), 4.8, x(-4.5), 3.4); palm.closePath()
        thumb.moveTo(x(-2.4), -3); thumb.quadraticCurveTo(x(1), -7.6, x(5.4), -8); thumb.quadraticCurveTo(x(7.2), -7.4, x(5.6), -6); thumb.quadraticCurveTo(x(3.4), -5, x(2.6), -2.4); thumb.closePath()
        draw([thumb, palm], this.c(L.skin)); g.fillStyle = this.sh(L.skin); g.beginPath(); g.moveTo(x(-4), 3); g.quadraticCurveTo(x(2), 1.6, x(11), 2.6); g.lineTo(x(5), 4.2); g.quadraticCurveTo(x(-1), 4.6, x(-4), 3.3); g.fill()
        g.strokeStyle = this.pen; g.lineWidth = l * 0.8; g.beginPath(); for (const [y, r] of [[-1.7, 13.6], [0.1, 13.8], [1.6, 12.6]]) { g.moveTo(x(r), y); g.lineTo(x(7), y * 1.25) } g.stroke()
      }
      g.restore()
    }, { body: true, hand: true })
  }
  /** Big trainers: a thick pale sole, a colored upper and a rubber toe. */
  shoe(group, L) {
    const M = group.matrixWorld, P = (x, y, z) => this.at(V(x, y, z).applyMatrix4(M)), loop = (y, w, back, front, k = 1) => RING.map(([a, b]) => P(a * w, y, b > 0 ? b * front * k : b * -back * k))
    this.unit(V(0, -0.01, 0.05).applyMatrix4(M), () => {
      const sole = hull([...loop(-0.09, 0.066, -0.105, 0.225), ...loop(-0.05, 0.069, -0.11, 0.232)]), upper = hull([...loop(-0.05, 0.062, -0.1, 0.2), ...loop(-0.01, 0.056, -0.098, 0.17), ...loop(0.045, 0.047, -0.085, 0.045)])
      const toe = hull([...RING.filter(([, b]) => b > -0.1).map(([a, b]) => P(a * 0.061, -0.05, 0.18 + b * 0.044)), ...RING.filter(([, b]) => b > -0.1).map(([a, b]) => P(a * 0.05, -0.012, 0.16 + b * 0.022))])
      this.outline([sole, upper])
      this.fill(upper, this.c(L.accent)); this.fill(sole, this.c('#f4f2ea'))
      { const g = this.g; g.save(); g.beginPath(); this.trace(upper); this.trace(sole); g.clip(); this.outline([toe], 0.35); this.fill(toe, this.c('#f4f2ea')); g.restore() }
      this.stroke([...loop(-0.052, 0.068, -0.108, 0.23), loop(-0.052, 0.068, -0.108, 0.23)[0]].filter((p, i, a) => i < a.length), 0.55)
      for (const z of [0.05, 0.078, 0.106]) this.stroke([P(-0.026, 0.032 - z * 0.3, z), P(0.026, 0.032 - z * 0.3, z)], 0.9, this.c('#f4f2ea'))
    }, { body: true })
  }
  /** Streaks behind a hand or foot that whips past. */
  smear(rig, k, now, color) {
    const old = (this.trail.get(rig) ?? this.trail.set(rig, []).get(rig)), was = old[k]; old[k] = now.clone()
    if (!was) return
    const far = was.distanceTo(now); if (far < 0.2 || far > 0.8) return
    this.unit(was.clone().lerp(now, 0.4).addScaledVector(V().subVectors(now, this.eye).normalize(), 0.15), () => {
      const g = this.g, a = this.at(was), b = this.at(now), r = (0.05 * this.f) / b[2], n = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l
      g.globalAlpha *= 0.6; g.fillStyle = color; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] + n[0] * r, b[1] + n[1] * r); g.lineTo(b[0] - n[0] * r, b[1] - n[1] * r); g.fill(); g.globalAlpha /= 0.6
      for (const s of [-0.9, 0.1, 0.95]) this.stroke([[a[0] + (b[0] - a[0]) * 0.18 * Math.abs(s) + n[0] * r * s * 0.5, a[1] + (b[1] - a[1]) * 0.18 * Math.abs(s) + n[1] * r * s * 0.5], [a[0] + (b[0] - a[0]) * 0.8 + n[0] * r * s, a[1] + (b[1] - a[1]) * 0.8 + n[1] * r * s]], 0.6)
    })
  }

  // ---------------------------------------------------------------- the head
  head(rig) {
    const L = rig.look, U = rig.head.userData.shape, big = 1.04, H = new THREE.Matrix4().makeScale(big, big, big).setPosition(0, 0.012, 0)
    H.premultiply(rig.head.matrix).premultiply(rig.body.matrixWorld)
    const w = U.w, P = (x, y, z) => this.at(V(x, y, z).applyMatrix4(H)), centre = V(0, 0, 0).applyMatrix4(H)
    // Where we look from, as the head sees it.
    const from = this.eye.clone().applyMatrix4(H.clone().invert()).normalize()
    const hair = rig.head.children.find((o) => o.userData.parts), locks = hair ? this.locks(hair, H, from) : null
    this.unit(centre, () => {
      const g = this.g, shapes = []
      const c0 = P(0, 0.018, -0.006), R = this.at(V(0, 0.018, -0.006).applyMatrix4(H).addScaledVector(this.right, 0.149 * big)), r = Math.hypot(R[0] - c0[0], R[1] - c0[1])
      const chin = -0.118 - 0.05 * U.drop, jut = 0.066 + 0.05 * U.jut, jaw = 0.108 * (1 - U.jaw * 0.5) * w
      const face = [...RING.map(([a, b]) => [c0[0] + a * r * (0.98 + (w - 1) * 0.7), c0[1] + b * r])]
      for (const s of [-1, 1]) face.push(P(s * 0.128 * w, -0.03, 0.045), P(s * jaw, -0.1, 0.05), P(s * jaw * 0.86, -0.104, 0.0), P(s * jaw * 0.6, chin * 0.88, jut * 0.8), P(s * (0.012 + Math.max(0, -U.jaw) * 0.16 + Math.max(0, 0.12 - U.jaw) * 0.09), chin, jut))
      const nose = [P(0, -0.012, 0.142), P(0, -0.052, 0.176), P(0, -0.068, 0.146), P(0.012, -0.06, 0.148), P(-0.012, -0.06, 0.148)]
      shapes.push(hull(face), hull(nose))
      const ears = L.style != null && ![5, 6, 8, 9, 10, 18, 19].includes(L.style) ? [-1, 1].map((s) => hull(RING.map(([a, b]) => P(s * (0.149 * w + 0.012 + a * 0.008), -0.012 + b * 0.034, -0.004 + a * 0.02)))) : []
      if (locks) this.crown(locks.back, L.hair, true)
      const ties = rig.head.children.filter((o) => o.geometry?.type === 'TorusGeometry' && Math.abs(o.position.x) + Math.abs(o.position.y) > 0.07 && o.position.z < 0.12), near = (o) => o.position.x * from.x + o.position.y * from.y + o.position.z * from.z > 0
      for (const o of ties) if (!near(o)) this.solid(o, 0.8)
      this.outline([...shapes, ...ears])
      for (const e of ears) this.fill(e, this.c(L.skin))
      for (const s of shapes) this.fill(s, this.c(L.skin))
      // cheek and jaw in shadow on the far side of the light
      const far = Math.sign(from.x * 0.6 + 0.35) || 1
      g.save(); g.beginPath(); this.trace(shapes[0]); g.clip()
      this.fill([P(-far * 0.155 * w, 0.02, 0.0), P(-far * 0.092 * w, -0.045, 0.1), P(-far * 0.05, -0.115, 0.1), P(0, chin + 0.012, jut), P(0, chin - 0.03, jut), P(-far * 0.2, -0.2, 0)], this.sh(L.skin))
      g.restore()
      this.face(rig, P, from, w)
      if (locks) { this.shadow(locks.front, shapes[0], L); this.crown(locks.front, L.hair) }
      for (const o of ties) if (near(o)) this.solid(o, 0.8)
      if (L.glasses) this.glasses(L, P, from, w)
      if (rig.lines) this.gloom(P, from)
    }, { body: true, head: true, rig })
  }
  /** Splits the hair into locks: those behind the head, and those over it, furthest first. */
  locks(mesh, H, from) {
    const p = mesh.geometry.attributes.position, back = [], front = [], v = V()
    for (const [at, n] of mesh.userData.parts) {
      const f = { tris: [], d: 0, n: 0, y: 0 }, b = { tris: [], d: 0, n: 0, y: 0 }, mid = V(), pts = []
      for (let i = at; i < at + n; i++) { v.fromBufferAttribute(p, i).multiplyScalar(1.02); mid.add(v); pts.push([v.x, v.y, v.z]) }
      mid.multiplyScalar(1 / n)
      let size = 0; for (const q of pts) size = Math.max(size, Math.hypot(q[0] - mid.x, q[1] - mid.y, q[2] - mid.z))
      const wraps = size > 0.125, side = mid.dot(from) > -0.012
      const page = pts.map((q) => this.at(v.set(...q).applyMatrix4(H)))
      for (let i = 0; i < n; i += 3) {
        const to = wraps ? (pts[i][0] + pts[i + 1][0] + pts[i + 2][0]) * from.x + (pts[i][1] + pts[i + 1][1] + pts[i + 2][1]) * from.y + (pts[i][2] + pts[i + 1][2] + pts[i + 2][2]) * from.z > 0 : side
        const o = to ? f : b, [A, B, C] = [page[i], page[i + 1], page[i + 2]]
        // Every triangle runs the same way round, so together they make one solid shape.
        o.tris.push((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 ? [A, B, C] : [A, C, B]); o.d += A[2] + B[2] + C[2]; o.y += A[1] + B[1] + C[1]; o.n += 3
      }
      for (const [o, list] of [[f, front], [b, back]]) if (o.n) { o.d = o.d / o.n + (wraps ? 0.06 : 0); o.y /= o.n; o.wraps = wraps; o.y1 = Math.max(...o.tris.flat().map((q) => q[1])); list.push(o) }
    }
    const far = (a, b) => b.d - a.d
    return { back: back.sort(far), front: front.sort(far) }
  }
  /** All the locks on one side of the head: one heavy line around the lot, light ones between them. */
  crown(list, color, back) {
    if (!list.length) return
    const g = this.g, paths = list.map((k) => { const p = new Path2D(); for (const [a, b, c] of k.tris) { p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); p.lineTo(c[0], c[1]); p.closePath() } return p })
    g.strokeStyle = this.pen; g.lineWidth = this.line * 2; for (const p of paths) g.stroke(p)
    g.save(); g.translate(-this.sun[0] * this.line * 0.7, -this.sun[1] * this.line * 0.7); for (const p of paths) g.stroke(p); g.restore()
    const base = this.c(color), dark = this.sh(color)
    list.forEach((k, i) => {
      const p = paths[i]
      if (!k.wraps) { g.strokeStyle = this.pen; g.lineWidth = this.line * 0.95; g.stroke(p) }
      g.fillStyle = g.strokeStyle = back ? dark : base; g.lineWidth = 0.8; g.fill(p); if (k.wraps) g.stroke(p)
      if (k.wraps || back) return
      // the tips fall into shadow
      const low = new Path2D(); for (const t of k.tris) if ((t[0][1] + t[1][1] + t[2][1]) / 3 > k.y + (k.y1 - k.y) * 0.3) { low.moveTo(t[0][0], t[0][1]); low.lineTo(t[1][0], t[1][1]); low.lineTo(t[2][0], t[2][1]); low.closePath() }
      g.fillStyle = g.strokeStyle = dark; g.lineWidth = 0.5; g.fill(low); g.stroke(low)
    })
  }
  /** What the fringe throws on the forehead. */
  shadow(front, face, L) {
    const g = this.g, s = this.line * 2.6
    g.save(); g.beginPath(); this.trace(face); g.clip(); g.translate(s * 0.4, s * 1.5); g.fillStyle = this.sh(L.skin)
    // Only the fringe reaches the face, and one simple outline per lock is plenty.
    for (const k of front) { const low = Math.max(...face.map((p) => p[1])); if (k.wraps) for (const t of k.tris) { if (Math.min(t[0][1], t[1][1], t[2][1]) > low) continue; g.beginPath(); this.trace(t); g.fill() } else { g.beginPath(); this.trace(hull(k.tris.flat())); g.fill() } }
    g.restore()
  }
  /** Runs draw in centimetres on a patch of the face, or not at all when it is turned away. s mirrors it. */
  patch(P, from, at, u, n, s, draw) {
    const d = n[0] * from.x + n[1] * from.y + n[2] * from.z; if (d < 0.12) return
    const g = this.g, O = P(...at), X = P(at[0] + u[0] * 0.02, at[1] + u[1] * 0.02, at[2] + u[2] * 0.02), Y = P(at[0], at[1] - 0.02, at[2])
    g.save(); g.transform((X[0] - O[0]) / 2 * s, (X[1] - O[1]) / 2 * s, (Y[0] - O[0]) / 2, (Y[1] - O[1]) / 2, O[0], O[1])
    this.cm = Math.max(0.001, Math.hypot(Y[0] - O[0], Y[1] - O[1]) / 2)   // pixels in a centimetre
    draw(g, this.line / this.cm); g.restore()
  }
  face(rig, P, from, w) {
    const L = rig.look, wear = rig.worn ? FACES[rig.worn] ?? {} : {}, eyes = L.eyes ? wear.eyes ?? L.eyes : 0, mouth = L.mouth || wear.shade ? wear.mouth ?? L.mouth : 0
    const ink = this.pen, white = this.c('#ffffff'), iris = this.c(L.eyeColor), irisDark = this.sh(L.eyeColor)
    for (const s of [1, -1]) {
      const turn = 0.44, at = [s * 0.06 * w, -0.012, 0.13], u = [Math.cos(turn) * s, 0, -Math.sin(turn)], n = [Math.sin(turn) * s, 0.02, Math.cos(turn)]
      this.patch(P, from, at, u, n, 1, (g, l) => {
        if (rig.swirls) {
          g.fillStyle = white; g.strokeStyle = ink; g.lineWidth = l * 1.4; g.beginPath(); g.ellipse(0, 0, 3.7, 3.7, 0, 0, TAU); g.fill(); g.stroke()
          g.beginPath(); for (let i = 0; i < 46; i++) { const a = i * 0.36 - (this.now ?? 0) * TAU * 2, r = i * 0.075; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) } g.lineWidth = l * 1.2; g.stroke(); return
        }
        if (eyes) this.drawEye(g, l, eyes, { ink, white, iris, irisDark, s, look: Math.max(-0.5, Math.min(0.5, from.x)) * s })
      })
      if (L.blush) this.patch(P, from, [s * 0.082 * w, -0.066, 0.108], [Math.cos(0.7) * s, 0, -Math.sin(0.7)], [Math.sin(0.7) * s, -0.1, Math.cos(0.7)], 1, (g, l) => {
        g.strokeStyle = this.c('#e2503c'); g.lineWidth = Math.max(l * 0.9, 0.22); g.beginPath(); for (const x of [-1.6, -0.4, 0.8]) { g.moveTo(x + 0.6, -0.7); g.lineTo(x - 0.2, 0.8) } g.stroke()
      })
    }
    // the nose is one short tick on the shadow side
    const side = from.x > 0.12 ? -1 : 1
    this.patch(P, from, [0, -0.052, 0.158], [1, 0, 0], [0, -0.05, 1], 1, (g, l) => { if (!eyes && !mouth) return; g.strokeStyle = ink; g.lineWidth = l; g.beginPath(); g.moveTo(side * 0.5, -1); g.lineTo(side * 0.9, 0.5); g.lineTo(-side * 0.1, 0.7); g.stroke() })
    if (mouth) this.patch(P, from, [0, -0.104, 0.142], [1, 0, 0], [0, -0.05, 1], 1, (g, l) => this.mouth(g, l, mouth))
    if (wear.shade) this.patch(P, from, [0, 0.03, 0.14], [1, 0, 0], [0, 0.05, 1], 1, (g) => { g.fillStyle = this.tone ? this.tone('#3a1c22', true) : '#33222e'; g.beginPath(); g.moveTo(-15, -10); g.lineTo(15, -10); g.lineTo(14, 4.4); for (let i = 0; i < 13; i++) g.lineTo(12.4 - i * 2.05, i % 2 ? 4.6 : 6.6); g.lineTo(-14, 4.4); g.fill() })
  }
  /** One eye, outer corner towards +x, in centimetres. Heavy upper lashes, a flat iris that is darker above, one light. */
  drawEye(g, l, kind, { ink, white, iris, irisDark, s, look }) {
    const brow = (x0, y0, x1, y1, bow = -0.9) => { g.fillStyle = ink; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bow, x1, y1); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bow + 0.75, x0, y0 + 0.5); g.fill() }
    const line = (...p) => { g.strokeStyle = ink; g.lineWidth = Math.max(l * 1.7, 0.5); g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() }
    if (kind === 5) { g.fillStyle = ink; g.beginPath(); g.ellipse(0, 0, 0.95, 1.75, 0, 0, TAU); g.fill(); g.fillStyle = white; g.beginPath(); g.ellipse(-0.25 * s, -0.7, 0.34, 0.5, 0, 0, TAU); g.fill(); return brow(-1.6, -3.7, 1.6, -3.6, -0.5) }
    if (kind === 6) { g.strokeStyle = ink; g.lineWidth = Math.max(l * 1.9, 0.62); g.beginPath(); g.moveTo(-2.4, 0.9); g.quadraticCurveTo(0.1, -2.9, 2.7, 0.6); g.stroke(); return brow(-2.2, -3.8, 2.5, -3.7) }
    if (kind === 7) { line([2.4, -1.8], [-1.8, 0.1], [2.4, 1.8]); return brow(-2.6, -2.7, 2.3, -4.2, -0.2) }
    // lid: how high the upper lid stands inside and outside. low: the lower lid. r: iris size.
    const K = { 1: { i: -1.7, m: -2.5, o: -0.6, low: 2.1, r: 1.55 }, 2: { i: -2, m: -3.3, o: -1.2, low: 2.8, r: 1.3 }, 3: { i: -0.1, m: -0.7, o: 0.1, low: 1.9, r: 1.5 }, 4: { i: 0.1, m: -1.5, o: -1.7, low: 1.7, r: 1.35 }, 8: { i: -2, m: -2, o: 0.1, low: 1.9, r: 1.2 } }[kind] ?? {}
    const lid = (dy) => { g.moveTo(-2.5, 0.5 + dy * 0.3); g.quadraticCurveTo(-1.7, K.i + dy, 0.1, K.m * 0.86 + dy); g.quadraticCurveTo(2.1, (K.m + K.o) / 2 + dy, 2.8, K.o + 0.7 + dy * 0.4) }
    const shape = new Path2D(); { const q = shape; q.moveTo(-2.5, 0.5); q.quadraticCurveTo(-1.7, K.i, 0.1, K.m * 0.86); q.quadraticCurveTo(2.1, (K.m + K.o) / 2, 2.8, K.o + 0.7); q.quadraticCurveTo(2.2, K.low, 0.5, K.low); q.quadraticCurveTo(-1.6, K.low - 0.1, -2.5, 0.5) }
    g.fillStyle = white; g.fill(shape)
    g.save(); g.clip(shape)
    const x = look * 1.1, y = -0.05, ry = K.r * 1.42
    g.fillStyle = iris; g.beginPath(); g.ellipse(x, y, K.r, ry, 0, 0, TAU); g.fill()
    g.fillStyle = irisDark; g.beginPath(); g.ellipse(x, y, K.r, ry, 0, Math.PI, TAU); g.fill()
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, K.r * 0.46, ry * 0.5, 0, 0, TAU); g.fill()
    g.strokeStyle = ink; g.lineWidth = l * 0.7; g.beginPath(); g.ellipse(x, y, K.r, ry, 0, 0, TAU); g.stroke()
    g.fillStyle = white; g.beginPath(); g.ellipse(x - 0.55 * s, y - ry * 0.48, 0.46, 0.62, 0, 0, TAU); g.fill()
    g.restore()
    // upper lashes: a wedge that thickens towards the outside
    g.fillStyle = ink; g.beginPath(); lid(0); g.lineTo(3.4, K.o + 0.1); g.quadraticCurveTo(2.3, (K.m + K.o) / 2 - 0.95, 0.1, K.m * 0.86 - 0.62); g.quadraticCurveTo(-1.8, K.i - 0.35, -2.7, 0.55); g.fill()
    g.strokeStyle = ink; g.lineWidth = l * 0.8; g.beginPath(); g.moveTo(-0.4, K.low + 0.02); g.quadraticCurveTo(1.5, K.low, 2.2, K.low - 0.9); g.stroke()
    ;({ 1: () => brow(-2.5, -4.1, 2.9, -4.1), 2: () => brow(-2.1, -5.5, 2.5, -5.3, -1.1), 3: () => brow(-2.3, -3, 2.9, -2.9, -0.4), 4: () => brow(-2.7, -1.8, 2.9, -4.2, -0.6), 8: () => brow(-2.4, -4.6, 2.7, -2.7, -0.3) })[kind]?.()
  }
  mouth(g, l, kind) {
    const lip = this.pen, red = this.c('#b8443c'), white = this.c('#ffffff'); g.strokeStyle = lip; g.lineWidth = Math.max(l * 1.1, 0.34)
    const curve = (...a) => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[2], a[3], a[4], a[5]); g.stroke() }
    const open = (path, teeth) => { g.fillStyle = red; g.beginPath(); path(); g.closePath(); g.fill(); if (teeth) { g.save(); g.clip(); g.fillStyle = white; g.fillRect(-6, -3, 12, teeth); g.restore() } g.stroke() }
    if (kind === 1) curve(-1.9, 0.4, 0.8, 0.7, 2.3, -0.6)
    if (kind === 2) curve(-2.5, -0.5, 0, 1.6, 2.5, -0.5)
    if (kind === 3) open(() => { g.moveTo(-3.1, -1.1); g.quadraticCurveTo(0, -0.3, 3.1, -1.1); g.quadraticCurveTo(2.3, 2.7, 0, 2.7); g.quadraticCurveTo(-2.3, 2.7, -3.1, -1.1) }, 3.5)
    if (kind === 4) curve(-1.9, 0, 0, 0.1, 1.9, 0)
    if (kind === 5) open(() => g.ellipse(0, 0.5, 1.8, 2.2, 0, 0, TAU), 0)
    if (kind === 6) { g.fillStyle = white; g.beginPath(); g.moveTo(-3, -1.2); g.lineTo(3, -1.5); g.lineTo(2.6, 1.5); g.lineTo(-2.7, 1.3); g.closePath(); g.fill(); g.stroke(); g.lineWidth = l * 0.7; g.beginPath(); g.moveTo(-2.9, 0.05); g.lineTo(2.8, -0.05); for (const x of [-1.5, 0, 1.5]) { g.moveTo(x, -1.3); g.lineTo(x, 1.4) } g.stroke() }
    if (kind === 7) curve(-2.2, 1, 0, -1.1, 2.2, 1)
    if (kind >= 8) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-3.2 + i * 0.8, (i + kind) % 2 ? -0.6 : 0.6); g.stroke() }
  }
  gloom(P, from) {
    this.patch(P, from, [0, 0.055, 0.137], [1, 0, 0], [0, 0.2, 1], 1, (g, l) => { g.strokeStyle = this.c('#3f63e0'); g.lineWidth = Math.max(l * 1.1, 0.36); g.beginPath(); [5, 7.6, 6, 8.4, 6.6, 8, 5.4].forEach((h, i) => { const x = -7.6 + i * 2.5; g.moveTo(x, -5); g.lineTo(x, h - 5) }); g.stroke() })
  }
  glasses(L, P, from, w) {
    const col = this.c(L.glassesColor)
    for (const s of [1, -1]) {
      const ear = [P(s * 0.112 * w, 0.004, 0.13), P(s * 0.156 * w, 0.004, 0.02)]
      if (from.x * s > -0.2) { this.stroke(ear, 3.2); this.stroke(ear, 1.7, col) }
      this.patch(P, from, [s * 0.061 * w, -0.012, 0.152], [Math.cos(0.3) * s, 0, -Math.sin(0.3)], [Math.sin(0.3) * s, 0, Math.cos(0.3)], 1, (g, l) => {
        const p = new Path2D(); if (L.glasses === 2) p.ellipse(0, 0, 4.5, 4.5, 0, 0, TAU); else { p.moveTo(-4.4, -3); p.lineTo(5.2, -3.4); p.lineTo(4.6, 2.7); p.quadraticCurveTo(0, 4, -3.9, 2.6); p.closePath() }
        g.fillStyle = L.glasses === 3 ? this.c('#20222c') : 'rgba(214,236,232,.28)'; g.fill(p)
        if (L.glasses === 3) { g.save(); g.clip(p); g.fillStyle = 'rgba(190,226,220,.5)'; g.beginPath(); g.moveTo(-1, -5); g.lineTo(1.6, -5); g.lineTo(-1.8, 5); g.lineTo(-4.4, 5); g.fill(); g.restore() }
        g.strokeStyle = this.pen; g.lineWidth = l * 3; g.stroke(p); g.strokeStyle = col; g.lineWidth = l * 1.5; g.stroke(p)
      })
    }
    if (from.z > 0.1) { const b = [P(-0.018, -0.002, 0.166), P(0, 0.003, 0.17), P(0.018, -0.002, 0.166)]; this.stroke(b, 3); this.stroke(b, 1.5, col) }
  }

  // ---------------------------------------------------------------- things: bars, benches, dumbbells
  /** One solid shape from the 3D description, drawn as an object with its lit top and shaded side. */
  solid(mesh, k = 1, color) {
    const geo = mesh.geometry, M = mesh.matrixWorld, type = geo.type, base = color ?? '#' + (mesh.material.color?.getHexString() ?? '888888')
    if (type === 'TorusGeometry' || type === 'TubeGeometry') {
      let pts, r
      if (type === 'TorusGeometry') { const { radius, tube } = geo.parameters; r = tube; pts = Array.from({ length: 21 }, (_, i) => V(Math.cos((i / 20) * TAU) * radius, Math.sin((i / 20) * TAU) * radius, 0)) } else { r = geo.parameters.radius; pts = geo.parameters.path.getPoints(24) }
      pts = pts.map((p) => this.at(p.clone().applyMatrix4(M)))
      const px = Math.max(1.2, (r * 2 * this.f) / pts[0][2]) / this.line
      this.stroke(pts, px + 2.2 * k); this.stroke(pts, px, this.c(base)); return
    }
    const shape = hull(corners(geo).map((v) => this.at(v.clone().applyMatrix4(M))))
    this.outline([shape], k); this.fill(shape, this.c(base))
    const eye = this.eye, inner = 0.55 * k
    if (type === 'BoxGeometry') {
      const { width: w, height: h, depth: d } = geo.parameters, hs = [w / 2, h / 2, d / 2], N = new THREE.Matrix3().getNormalMatrix(M)
      for (const f of SIDES) {
        const axis = f.findIndex((v) => v), c = V(f[0] * hs[0], f[1] * hs[1], f[2] * hs[2]).applyMatrix4(M), n = V(...f).applyMatrix3(N).normalize()
        if (V().subVectors(eye, c).dot(n) <= 0) continue
        const [a, b] = [0, 1, 2].filter((i) => i !== axis), quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const v = [f[0] * hs[0], f[1] * hs[1], f[2] * hs[2]]; v[a] = p * hs[a]; v[b] = q * hs[b]; return this.at(V(...v).applyMatrix4(M)) })
        const l = n.dot(this.sun3); this.fill(quad, n.y > 0.55 ? this.li(base) : l > 0.15 ? this.c(base) : this.sh(base))
        if (Math.min(w, h, d) > 0.035) this.stroke([...quad, quad[0]], inner)
      }
      return
    }
    if (type === 'CylinderGeometry') {
      const { radiusTop: r1, radiusBottom: r0, height: h } = geo.parameters, a = this.at(V(0, h / 2, 0).applyMatrix4(M)), b = this.at(V(0, -h / 2, 0).applyMatrix4(M)); let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const len = Math.hypot(nx, ny), wa = (r1 * this.f) / a[2], wb = (r0 * this.f) / b[2]
      if (len > 1 && wa > 1.2) { nx /= len; ny /= len; if (nx * this.sun[0] + ny * this.sun[1] > 0) { nx = -nx; ny = -ny } const g = this.g; g.save(); g.beginPath(); this.trace(shape); g.clip(); this.fill([[a[0] + nx * wa * 1.1, a[1] + ny * wa * 1.1], [b[0] + nx * wb * 1.1, b[1] + ny * wb * 1.1], [b[0] + nx * wb * 0.25, b[1] + ny * wb * 0.25], [a[0] + nx * wa * 0.25, a[1] + ny * wa * 0.25]], this.sh(base)); g.restore() }
      for (const s of [1, -1]) {
        const c = V(0, (s * h) / 2, 0).applyMatrix4(M), n = V(0, s, 0).transformDirection(M), r = s > 0 ? r1 : r0
        if (V().subVectors(eye, c).dot(n) <= 0 || (r * this.f) / this.at(c)[2] < 2) continue
        const cap = RING.map(([x, y]) => this.at(V(x * r, (s * h) / 2, y * r).applyMatrix4(M)))
        this.fill(cap, this.li(base)); this.stroke([...cap, cap[0]], inner)
      }
      return
    }
    // anything round: a crescent of shadow
    const g = this.g, mid = shape.reduce((a, p) => [a[0] + p[0] / shape.length, a[1] + p[1] / shape.length], [0, 0]), r = Math.hypot(shape[0][0] - mid[0], shape[0][1] - mid[1])
    if (r > 3) { g.save(); g.beginPath(); this.trace(shape); g.clip(); g.beginPath(); g.rect(mid[0] - r * 3, mid[1] - r * 3, r * 6, r * 6); g.ellipse(mid[0] + this.sun[0] * r * 0.4, mid[1] + this.sun[1] * r * 0.4, r * 1.02, r * 1.02, 0, 0, TAU, true); g.fillStyle = this.sh(base); g.fill('evenodd'); g.restore() }
  }
  /** Every separate piece of equipment in a group. Pieces of one object are drawn together, furthest first. */
  things(group, k = 0.9) {
    for (const child of group.children) {
      if (!child.visible) continue
      const meshes = []; child.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o) })
      if (!meshes.length) continue
      const parts = meshes.map((m) => { m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere(); const p = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld); return { m, p, d: this.at(p)[2] } }).sort((a, b) => b.d - a.d)
      const draw = () => { for (const x of parts) this.solid(x.m, k) }, deck = child.userData.bench != null
      const p = parts.reduce((a, x) => a.addScaledVector(x.p, 1 / parts.length), V())
      if (child.userData.floor) for (const x of parts) this.unit(x.p, () => this.solid(x.m, k), { floor: true }); else this.unit(p, draw, deck ? { bench: child } : {})
    }
  }

  /** The muscle chart: rounded shapes for each muscle, trained ones in red. */
  anatomy(group) {
    const all = group.children.map((m) => { const p = m.getWorldPosition(V()); return { shape: hull(corners(m.geometry).map((v) => this.at(v.clone().applyMatrix4(m.matrixWorld)))), d: this.at(p)[2], color: '#' + m.material.color.getHexString() } }).sort((a, b) => b.d - a.d)
    const high = (x) => Math.min(...x.shape.map((p) => p[1])), head = all.reduce((p, q) => (high(q) < high(p) ? q : p)); all.splice(all.indexOf(head), 1); all.push(head)
    this.outline(all.map((x) => x.shape), 1.1)
    for (const { shape, color } of all) { this.outline([shape], 0.4); this.fill(shape, color === '#f0230f' ? '#d8402c' : color === '#ff9c8a' ? '#eda08c' : color === '#9aa3b4' ? '#b9b3a4' : '#efe6d2') }
  }
  /** Marks that pop up around the head. */
  marks(list) {
    for (const m of list) {
      if (!m.s.visible) continue
      const P = this.at(m.s.position), size = (m.s.scale.x * this.f) / P[2], g = this.g
      g.save(); g.translate(P[0], P[1]); g.rotate(-m.tilt); g.scale(size / 32, size / 32); g.translate(-16, -16); drawMark(g, m.kind); g.restore()
    }
  }
  /** A flat shadow on the floor under some points. */
  ground(points, y = 0.004, alpha = 0.34) {
    const pts = []; for (const p of points) for (const [a, b] of RING) if (p.y < 1.25 || points.length < 8) pts.push(this.at(V(p.x + a * 0.13, y, p.z + b * 0.13)))
    if (pts.length < 3) return
    const g = this.g; g.save(); g.globalAlpha = alpha; g.fillStyle = '#3a2f4a'; g.beginPath(); this.trace(hull(pts)); g.fill(); g.restore()
  }
  /** Works out who is in front of what, for everything added since the last call, and draws it. */
  flush() {
    const list = this.list, deck = list.find((u) => u.bench); this.list = []
    const far = (a, b) => b.d - a.d
    if (!deck) { for (const u of list.sort(far)) u.draw(); return }
    // A body on a bench overlaps it in depth, so each part is placed by which side of the pad it is on.
    const B = deck.bench, inv = B.matrixWorld.clone().invert(), eye = this.eye.clone().applyMatrix4(inv), a = (B.userData.bench * Math.PI) / 180, back = (q) => (q.y - 0.42) * Math.cos(a) + q.z * Math.sin(a), behind = [], before = []
    for (const u of list) {
      if (u === deck) continue
      const q = u.p.clone().applyMatrix4(inv)
      let front
      if (Math.abs(q.x) > 0.2 && Math.abs(eye.x) > 0.2 && !u.torso && !u.head) front = q.x > 0 === eye.x > 0 || q.y > 0.5
      else if (q.z > 0.02 && a < 1.3) front = q.y > 0.4 === eye.y > 0.42 || (q.z > 0.42 && eye.z > q.z)
      else if (q.z < -0.95) front = u.d < deck.d
      else front = back(q) > 0 === back(eye) > 0
      ;(front ? before : behind).push(u)
    }
    for (const u of behind.sort(far)) u.draw(); deck.draw(); for (const u of before.sort(far)) u.draw()
  }
}
