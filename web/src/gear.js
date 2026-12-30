// Equipment the lifter touches. Shared by the little ticket loops and the full room.
import * as THREE from 'three'
import { stance } from './exercises.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const X = V(1), UP = V(0, 1), cache = {}
const mat = (c) => (cache[c] ??= new THREE.MeshLambertMaterial({ color: c, flatShading: true }))
const box = (w, h, d, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.castShadow = true; return m }
const cyl = (r, h, c, n = 8, r2 = r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, n), mat(c)); m.castShadow = true; return m }
const at = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m }
const group = (...m) => { const g = new THREE.Group(); if (m.length) g.add(...m); return g }

const PAD = '#23252f', STEEL = '#c9d0d8', FRAME = '#383c4a', PLATE = '#9aa3a6', RED = '#f4431f'

/** Which way a dumbbell points in the hand: always across the palm, so it turns with the forearm and never runs into it. */
function across(grip, fore) {
  const flat = (v) => v.addScaledVector(fore, -v.dot(fore)).normalize(), neutral = () => V().crossVectors(X, fore).normalize()
  if (grip === 'n') return neutral()
  if (grip === 'z') return flat(V(0, 0, 1))
  const palm = flat(V(1))
  if (grip !== 'c') return palm
  // A curl starts with the weights alongside the thighs and turns the palms up on the way.
  const k = Math.min(1, Math.max(0, (fore.y + 0.95) / 0.75)), side = neutral(); if (side.z < 0) side.negate()
  return side.multiplyScalar(1 - k).addScaledVector(palm, k).normalize()
}
function dumbbell(axis) {
  const g = group(at(cyl(0.016, 0.16, STEEL, 6), 0, 0, 0, 0, 0, Math.PI / 2))
  for (const s of [-1, 1]) g.add(at(cyl(0.062, 0.09, '#2b2e3a', 6), s * 0.115, 0, 0, 0, 0, Math.PI / 2), at(cyl(0.04, 0.012, '#59607a', 6), s * 0.165, 0, 0, 0, 0, Math.PI / 2))
  if (axis === 'z') g.rotation.y = Math.PI / 2
  if (axis === 'y') g.rotation.z = Math.PI / 2
  return group(g)
}
function plate() {
  const g = group(at(cyl(0.15, 0.035, PLATE, 12), 0, 0, 0, 0, 0, Math.PI / 2), at(cyl(0.05, 0.05, '#7c8588', 8), 0, 0, 0, 0, 0, Math.PI / 2))
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; g.add(at(box(0.04, 0.075, 0.04, '#3b4144'), 0, Math.cos(a) * 0.095, Math.sin(a) * 0.095, a)) }
  return g
}
function kettlebell() {
  return group(at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 1), mat('#3a8fd0')), 0, -0.16, 0), at(new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.017, 5, 8), mat('#aab2b8')), 0, -0.04, 0))
}
/** The wavy curl bar. */
function curlBar() {
  const pts = [[-0.42, 0], [-0.25, 0], [-0.19, 0.035], [-0.1, -0.02], [0, 0.03], [0.1, -0.02], [0.19, 0.035], [0.25, 0], [0.42, 0]], g = group()
  pts.slice(1).forEach(([x, y], i) => { const [a, b] = pts[i], m = cyl(0.016, Math.hypot(x - a, y - b) + 0.01, STEEL, 6); g.add(at(m, (x + a) / 2, (y + b) / 2, 0, 0, 0, Math.atan2(y - b, x - a) + Math.PI / 2)) })
  for (const s of [-1, 1]) g.add(at(cyl(0.028, 0.04, '#2b2e3a', 8), s * 0.42, 0, 0, 0, 0, Math.PI / 2))
  return g
}
export function bench(angle) {
  const g = new THREE.Group(), a = (angle * Math.PI) / 180; g.userData.bench = angle
  g.add(at(box(0.28, 0.08, 0.34, PAD), 0, 0.38, 0.2), at(box(0.2, 0.02, 0.26, '#343745'), 0, 0.428, 0.2))
  const back = group(at(box(0.3, 0.08, 0.82, PAD), 0, -0.04, -0.42), at(box(0.22, 0.02, 0.72, '#343745'), 0, 0.006, -0.42))
  back.position.set(0, 0.42, 0); back.rotation.x = a
  g.add(back, at(box(0.06, 0.05, 1.25, FRAME), 0, 0.2, -0.22, -0.1), at(box(0.42, 0.05, 0.06, FRAME), 0, 0.03, 0.42), at(box(0.05, 0.36, 0.05, FRAME), 0, 0.2, 0.36, -0.2), at(box(0.46, 0.05, 0.06, FRAME), 0, 0.03, -0.8), at(box(0.05, 0.3, 0.05, FRAME), 0, 0.15, -0.76, 0.1))
  for (const s of [-1, 1]) g.add(at(cyl(0.035, 0.06, '#59607a', 6), s * 0.22, 0.035, 0.42, 0, 0, Math.PI / 2))
  if (angle > 5) g.add(at(box(0.04, 0.4, 0.04, FRAME), 0, 0.42, -0.32 * Math.cos(a) - 0.08, 0.25))
  return g
}

export class Gear {
  constructor(ex, { inRoom = false } = {}) {
    const g = ex.gear
    this.ex = ex; this.inRoom = inRoom
    this.group = new THREE.Group()
    const add = (m) => { this.group.add(m); return m }
    if (g.bench) add(at(bench(g.bench.angle), 0, 0, g.bench.z))
    if (g.cross) add(at(bench(0), -0.25, 0, -0.02, 0, -Math.PI / 2))
    if (g.bar === 'ez') this.bar = add(curlBar())
    else if (g.bar) {
      const w = { smith: 1.42, wide: 1.05, short: 0.56 }[g.bar]
      this.bar = add(group(at(cyl(g.bar === 'smith' ? 0.026 : 0.018, w, g.bar === 'smith' ? RED : STEEL, 6), 0, 0, 0, 0, 0, Math.PI / 2)))
      if (g.bar === 'smith') for (const s of [-1, 1]) this.bar.add(at(box(0.07, 0.17, 0.09, '#2b2e3a'), s * 0.72, 0, 0), at(box(0.03, 0.14, 0.06, RED), s * 0.66, 0.02, 0.02))
      if (g.bar === 'smith' && !inRoom) for (const s of [-1, 1]) add(at(cyl(0.02, 2.1, STEEL, 6), s * 0.72, 1.05, 0))
      if (g.bar === 'short') for (const s of [-1, 1]) this.bar.add(at(cyl(0.026, 0.05, '#2b2e3a', 8), s * 0.27, 0, 0, 0, 0, Math.PI / 2))
    }
    if (g.db) this.held = (g.one || g.solo ? [0] : [0, 1]).map(() => add(dumbbell(g.one ? g.db : 'x')))
    if (g.handle) this.held = (g.cable.one || g.cable.alt ? [0] : [0, 1]).map(() => add(group(at(cyl(0.017, 0.13, STEEL, 6), 0, 0, 0))))
    if (g.kb) this.kb = add(kettlebell())
    if (g.plate) { this.held = (g.plate === 'one' ? [0] : [0, 1]).map(() => add(plate())); this.oneHeld = g.plate === 'one' }
    this.oneHeld ||= !!(g.db && g.one)
    if (g.wheel) this.wheel = add(group(at(cyl(0.11, 0.06, '#2b2e3a', 10), 0, 0, 0, 0, 0, Math.PI / 2), at(cyl(0.07, 0.07, RED, 8), 0, 0, 0, 0, 0, Math.PI / 2), at(cyl(0.017, 0.32, STEEL, 6), 0, 0, 0, 0, 0, Math.PI / 2)))
    if (g.cuff) this.cuff = add(cyl(0.078, 0.06, '#14151c', 8))
    if (g.cable) {
      const c = g.cable, single = c.mid || c.one || c.split || c.alt
      // hands: which hand each cable ends at; -1 is the middle of the bar.
      // alt: one cable for one limb at a time. mid: straight ahead or behind. near: in line with the working arm. side: beside you, reaching across.
      this.cables = (c.mid ? [-1] : c.one || c.alt ? [0] : [0, 1]).map((i) => {
        const line = add(cyl(0.007, 1, '#2b2e3a', 4)), anchor = V(c.alt === 'side' ? -c.x : single || !i ? c.x : -c.x, c.y, c.z)
        return { line, anchor, i }
      })
      // The column stands on its own, so it stays put while the lifter turns.
      this.post = add(new THREE.Group())
      for (const x of single ? [c.alt === 'side' ? -c.x : c.x] : [c.x, -c.x]) {
        this.post.add(at(cyl(0.05, 0.05, RED, 8), x, c.y, c.z, 0, 0, Math.PI / 2))
        if (!inRoom) this.post.add(c.alt === 'side' ? at(box(0.09, 2.15, 0.09, FRAME), x - 0.07, 1.07, c.z) : at(box(0.09, 2.15, 0.09, FRAME), x, 1.07, c.z + 0.07))
      }
    }
    if (g.rope) {
      const pts = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return V(Math.cos(a) * 0.38, -Math.sin(a) * 0.97, 0) })
      this.rope = add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.011, 4), mat(RED)))
    }
    if (g.rack) [0.6, 0.8, 1, 1.2].forEach((k, i) => { const d = add(dumbbell('z')); d.scale.setScalar(k); d.position.set(-0.45 + i * 0.3, 0.065 * k, 0.5) })
    if (g.wall && !inRoom) add(at(box(1.1, 1.75, 0.06, '#e6e9e6'), 0, 0.875, -0.02))
    if (g.hang && !inRoom) {
      add(at(cyl(0.024, 1.3, '#2b2e3a', 6), 0, 2.14, 0, 0, 0, Math.PI / 2))
      for (const s of [-1, 1]) add(at(box(0.05, 0.4, 0.05, '#f7f5ee'), s * 0.62, 2.32, 0))
    }
    if (g.step && !inRoom) { add(at(box(0.8, g.step, 0.6, '#e8a06a'), 0, g.step / 2, 0.23)); add(at(box(0.84, 0.03, 0.05, '#b96a35'), 0, g.step - 0.01, -0.06)) }
    if (g.stairs && !inRoom) for (let i = 1; i < 4; i++) add(at(box(0.8, 0.2 * (i + 1), 0.28, i % 2 ? '#d98d58' : '#e8a06a'), 0, 0.1 * (i + 1), 0.1 + i * 0.28))
    if (g.raiser) { const y = g.step; add(at(box(0.72, 0.07, 0.34, '#2f8f98'), 0, y + 0.125, 0.14)); for (const s of [-1, 1]) add(at(box(0.2, 0.09, 0.36, '#8b3fc4'), s * 0.26, y + 0.045, 0.14)) }
  }
  /** joints: the arms of the lifter, so what they hold can follow the forearm. */
  update(hands, t = 0, joints) {
    const side = this.ex.swap && t >= 0.5 ? 1 : 0, alt = this.ex.gear.cable?.alt
    const [L, R] = hands, mid = V().addVectors(L, R).multiplyScalar(0.5)
    if (this.bar) this.bar.position.copy(mid)
    const fore = joints.map((j) => V().subVectors(j.W, j.E).normalize())
    if (this.held) this.held.forEach((m, i) => {
      const n = alt ? side : i
      m.position.copy(this.oneHeld ? mid : hands[n])
      if (this.ex.gear.db && !this.oneHeld) { m.position.addScaledVector(fore[n], 0.035); m.quaternion.setFromUnitVectors(X, across(this.ex.gear.db, fore[n])) }
    })
    if (this.cuff) this.cuff.position.copy(hands[2 + side])
    // Overhead it stands on the palms, behind the neck it hangs from them.
    if (this.oneHeld && this.ex.gear.db) this.held[0].position.add(V(0, 0.03 + 0.1 * fore[0].y, 0.07 * fore[0].z))
    if (this.ex.gear.plate === 'two') this.held.forEach((m, i) => { m.position.y -= 0.13; m.position.x += i ? -0.03 : 0.03 })
    if (this.kb) { this.kb.position.copy(mid); if (this.ex.id === 'swing') this.kb.rotation.x = -Math.max(0, (mid.y - 0.6) * 2) }
    if (this.wheel) { this.wheel.position.copy(mid); this.wheel.rotation.x = mid.z * 9 }
    if (this.rope) { this.rope.position.copy(mid); this.rope.rotation.x = (t - 0.5) * Math.PI * 2 }
    // Up the ladder and back: the dumbbells in hand grow and shrink with each curl.
    if (this.ex.gear.rack) { const k = [0.75, 1, 1.25, 1][Math.min(3, Math.floor(t * 4))]; this.held.forEach((m) => m.scale.setScalar(k)) }
    if (alt) { const s = stance(this.ex, t); this.post.position.set(-s.x, 0, -s.z).applyAxisAngle(UP, -s.turn); this.post.rotation.y = -s.turn; this.post.updateMatrix() }
    this.cables?.forEach(({ line, anchor, i }) => {
      const end = i < 0 ? mid : hands[alt ? side + (this.cuff ? 2 : 0) : i].clone()
      if (this.ex.gear.bar === 'ez') end.copy(mid).x += i ? -0.4 : 0.4
      const from = alt ? anchor.clone().applyMatrix4(this.post.matrix) : anchor
      if (this.ex.gear.handle) {
        // The cable clips to the side of the handle that faces the pulley, clear of the forearm.
        const n = alt ? side : i, off = V().subVectors(from, end); off.addScaledVector(fore[n], -off.dot(fore[n])).normalize()
        end.addScaledVector(fore[n], 0.035).addScaledVector(off, 0.05); this.held[alt ? 0 : i].position.copy(end)
        this.held[alt ? 0 : i].quaternion.setFromUnitVectors(UP, V().crossVectors(fore[n], off).normalize())
      }
      const d = V().subVectors(from, end)
      line.position.copy(end).addScaledVector(d, 0.5)
      line.scale.y = d.length()
      line.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
    })
  }
  /** Whether the hands are closed around something. */
  get gripped() { return !!(this.bar || this.held || this.kb || this.wheel || this.rope || this.ex.gear.hang || this.ex.gear.grip) }
  dispose() { this.group.traverse((o) => o.geometry?.dispose()) }
}
