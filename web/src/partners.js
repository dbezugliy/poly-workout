// Buddies in the gym: who stands where, and what they do while you lift.
import * as THREE from 'three'
import { Rig, liveliness } from './rig.js'
import { Gear } from './gear.js'
import { BY_ID, clipAt, settle } from './exercises.js'
import { FINISHES } from './finish.js'
import { STATIONS } from './room.js'

const PI = Math.PI, COLUMN = 0.72   // how far each cable column is from the middle of the machine

// ---------------------------------------------------------------- finding room for everyone
/** What part of the Smith machine an exercise needs: the rack, one cable, both cables, or just a bench. */
function needs(ex) {
  if (!['smith', 'cable'].includes(ex.station)) return ex.station
  const c = ex.gear.cable
  return ex.gear.bar === 'smith' ? 'rack' : c ? (c.mid || c.one || c.split || c.alt ? 'cable' : 'cables') : 'bench'
}
/** The places an exercise can be done, best first. Each is a list of what it takes up. Bench moves without the bar stay on the open floor, so the rack is free. */
const places = (ex, guest) => ({
  rack: [['middle']], cables: [['middle', 'right', 'left']], cable: [['right'], ['left']], bench: [['floor'], ['middle']],
  mats: guest ? [['mat2'], ['mat3']] : [['mat1']], wall: [['wall'], ['wall2']],
})[needs(ex)] ?? [[ex.station]]

const AT = { mat1: STATIONS.mats, mat2: { x: 8.1, z: 3.45, turn: 0 }, mat3: { x: 6.0, z: 3.45, turn: 0 }, wall2: { ...STATIONS.wall, z: STATIONS.wall.z + 1.15 }, floor: { x: 3.0, z: 5.25, turn: PI / 2 } }
function spot(ex, [at], busy) {
  const s = AT[at] ?? STATIONS[ex.station], c = ex.gear.cable
  if (AT[at] || !c) return { ...s, at, ex }
  const x = s.x + (s.facing ? c.z + 0.02 : 0)
  if (at === 'middle') return { ...s, x, at, ex }
  // A single cable runs from one side column, so stand there and leave the other one free.
  // When the rack is in use, stand further out: away from the machine, or to the side when facing it.
  const k = at === 'right' ? 1 : -1, col = s.z + k * COLUMN, out = busy.has('middle') ? 0.5 : 0, moved = (more) => (out ? { ...ex, gear: { ...ex.gear, cable: { ...c, ...more } } } : ex)
  // Side on, with the column beside you and the working arm out in the open.
  if (c.alt === 'side') return { x: s.x + 0.02 + c.x + out, z: col - c.z, turn: 0, arc: s.arc, at, ex: moved({ x: c.x + out }) }
  if (s.facing) return { ...s, x, z: col + k * out * 0.76 - c.x, at, ex: moved({ x: c.x - k * out * 0.76 }) }
  return { ...s, x: x + out, z: col + c.x, at, ex: moved({ z: c.z - out }) }
}
/** Places you and up to n guests. Guests take the other exercises where there is room; null means stand by and support. */
export function arrange(id, others, n) {
  const me = BY_ID[id]; let first = null
  for (const mine of places(me, false)) {
    const busy = new Set(mine), pool = others.filter((o) => o !== id && BY_ID[o]).map((o) => BY_ID[o]), seats = []
    for (let g = 0; g < n; g++) {
      let seat = null
      for (const ex of pool) { const free = places(ex, true).find((p) => p.every((x) => !busy.has(x))); if (free) { seat = { ex, free }; break } }
      if (seat) { pool.splice(pool.indexOf(seat.ex), 1); seat.free.forEach((x) => busy.add(x)) }
      seats.push(seat)
    }
    const plan = { me: spot(me, mine, busy), guests: seats.map((s) => s && spot(s.ex, s.free, busy)) }
    first ??= plan
    if (seats.some(Boolean)) return plan
  }
  return first
}

// ---------------------------------------------------------------- standing by
const STAND_BY = {
  middle: [[2.05, 3.5], [2.05, 0.95]], right: [[1.95, 1.4], [2.5, 4.2]], left: [[1.95, 3.0], [2.5, 0.8]], mat1: [[8.1, 3.3], [6.0, 3.3]], pullbar: [[4.5, 3.0], [4.5, 1.4]],
  dips: [[4.0, 5.1], [4.2, 3.0]], stairs: [[2.95, 8.3], [4.6, 8.3]], wall: [[0.8, 5.75], [0.8, 3.45]], floor: [[4.1, 6.2], [4.1, 4.2]],
}
const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z)
const STANDING = { elbow: [0.6, 0, -0.8] }
const CHEER = { secs: 1.1, face: 'happy', base: STANDING, keys: [
  [0, { hip: [0, 0.84, 0], pitch: 7, handR: [-0.3, 1.5, 0.22], elbowR: [-1, -0.6, 0.1], hand: [0.27, 1.05, 0.26] }], [0.28, { hip: [0, 0.94, 0], pitch: -3, head: -8, handR: [-0.3, 1.95, 0.08], elbowR: [-1, 0, 0.2], hand: [0.3, 1.2, 0.3] }],
  [0.5, { hip: [0, 0.84, 0], pitch: 7, handR: [-0.3, 1.5, 0.22], elbowR: [-1, -0.6, 0.1], hand: [0.27, 1.05, 0.26] }], [0.78, { hip: [0, 0.94, 0], pitch: -3, head: -8, handR: [-0.3, 1.95, 0.08], elbowR: [-1, 0, 0.2], hand: [0.3, 1.2, 0.3] }],
  [1, { hip: [0, 0.84, 0], pitch: 7, handR: [-0.3, 1.5, 0.22], elbowR: [-1, -0.6, 0.1], hand: [0.27, 1.05, 0.26] }]] }
const low = { handR: [-0.24, 1.0, 0.24], hand: [0.25, 0.92, 0.05], elbowR: [-0.7, -0.6, -0.4] }, sip = { handR: [-0.05, 1.53, 0.23], hand: [0.27, 0.9, 0.03], elbowR: [-1, -0.7, 0.2], head: -20, pitch: -4 }
const DRINK = { secs: 5, bottle: true, base: STANDING, keys: [[0, low], [0.18, low], [0.32, sip], [0.66, { ...sip, head: -26 }], [0.8, low], [1, low]] }
/** How far behind you a spotter stands. */
const SPOT = { bench: 0.74, incline: 0.78, dbbench: 0.74, dbfly: 0.74, shoulder: 0.86 }
let last
/** A friend with nothing to lift: cheers, drinks some water, or spots you when you are on the bench. */
export function support(me, i) {
  const back = i === 0 && SPOT[me.ex.id], all = ['cheer', 'drink', ...(back ? ['spot'] : [])].filter((x) => x !== last)
  const kind = all[Math.floor(Math.random() * all.length)]; if (i === 0) last = kind
  if (kind === 'spot') return { at: { x: me.x - Math.sin(me.turn) * back, z: me.z - Math.cos(me.turn) * back, turn: me.turn }, act: { spot: back, secs: 1 } }
  const [x, z] = STAND_BY[me.at]?.[i] ?? [me.x + 1.1, me.z + 1.1]
  return { at: { x, z, turn: facing({ x, z }, me) }, act: kind === 'cheer' ? CHEER : DRINK }
}
/** Next to you on their own mats, a step behind so they never cross in front of the camera. */
export const beside = (i, idle) => ({ at: { x: STATIONS.mats.x + (i ? -0.84 : 0.84), z: STATIONS.mats.z - 0.5, turn: i ? 0.2 : -0.2 }, act: { ...idle, secs: 2.9, late: 0.4 + i * 0.3 } })
/** Clear of the show while you celebrate. Whoever watches a quiet one stands on the far side, out of the camera's way. */
export const audience = (i, calm) => (i = calm ? 1 : i, { at: { x: STATIONS.mats.x + (i ? -1.35 : 1.35), z: STATIONS.mats.z - 1.05, turn: i ? 0.7 : -0.7 }, act: calm ? DRINK : FINISHES.cheer })

// ---------------------------------------------------------------- one friend
function bottle() {
  const g = new THREE.Group(), part = (r, h, c, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 7), new THREE.MeshLambertMaterial({ color: c, flatShading: true })); m.position.y = y; m.castShadow = true; g.add(m) }
  part(0.036, 0.15, '#35c4ff', 0.02); part(0.024, 0.04, '#ffffff', 0.115); return g
}
export class Guest {
  constructor(id, look) { this.id = id; this.rig = new Rig(look); this.key = JSON.stringify(look); this.see = 1 }
  /** at: x, z and turn. act: { ex } for an exercise, or a clip. */
  put(scene, at, act) {
    this.leave()
    const g = this.rig.group
    g.position.set(at.x, 0, at.z); g.rotation.y = at.turn; scene.add(g)
    this.at = at; this.act = act; this.secs = act.ex?.secs ?? act.secs; this.t = (act.late ?? Math.random()) * this.secs; this.frame = null
    if (act.ex) { this.gear = new Gear(act.ex, { inRoom: true }); g.add(this.gear.group) }
    if (act.bottle) { this.bottle = bottle(); g.add(this.bottle) }
    this.rig.gloom(false); this.rig.dizzy(false); this.rig.express(act.face ?? null)
    // Their own materials, so they can turn see-through when they stand in the way.
    this.mats = []
    g.traverse((o) => { if (!o.isMesh && !o.isSprite) return; if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; o.userData.solid = o.material.opacity; if (o.castShadow && !o.material.transparent) o.material.side = THREE.FrontSide; o.material.transparent = true } this.mats.push(o) })
    this.fade(1)
    const box = new THREE.Box3()
    for (let i = 0; i < 8; i++) { this.pose(i / 8, [new THREE.Vector3(0.3, 1, 0), new THREE.Vector3(-0.3, 1, 0)]); g.updateMatrixWorld(true); this.rig.points().forEach((p) => box.expandByPoint(g.localToWorld(p))) }
    const size = box.getSize(new THREE.Vector3()); this.middle = box.getCenter(new THREE.Vector3()); this.wide = Math.max(0.3, Math.hypot(size.x, size.z) / 2)
  }
  leave() {
    if (this.gear) { this.rig.group.remove(this.gear.group); this.gear.dispose(); this.gear = null }
    if (this.bottle) { this.rig.group.remove(this.bottle); this.bottle = null }
    this.rig.group.removeFromParent()
  }
  fade(k) { if (Math.abs(k - this.see) < 0.01 && this.shown) return; this.shown = true; this.see = k; this.rig.group.visible = k > 0.03; for (const o of this.mats) o.material.opacity = o.userData.solid * k }
  pose(t, hands) {
    const { act } = this
    let p
    if (act.spot) {
      const [a, b] = hands, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2 + act.spot
      p = liveliness({ foot: [0.17, 0.09, -0.02], elbow: [0.7, -0.5, -0.4] }, [[0, {}], [1, {}]], 0)
      Object.assign(p, { hip: [0, 0.84, -0.03], pitch: Math.max(8, 34 - y * 18), head: 12, hand: [0.13, y - 0.05, z - 0.02], handR: [-0.13, y - 0.05, z - 0.02] })
    } else {
      const [src, k] = act.ex ? clipAt(act.ex, t) : [act, t]
      p = liveliness(src.base, src.keys, k)
    }
    this.rig.apply(p, t); this.gear?.update(this.rig.hands, t, this.rig.joints)
    if (act.ex) settle(this.rig.group, this.at, act.ex, t)
    if (this.bottle) { const h = this.rig.hands[1], up = Math.max(0, Math.min(1, (h.y - 1.05) / 0.42)); this.bottle.position.set(h.x, h.y + 0.02, h.z); this.bottle.rotation.x = -up * 1.95 }
  }
  update(dt, fps, hands, cam, focus) {
    this.t += dt
    const f = Math.floor(this.t * fps)
    if (f !== this.frame) { this.frame = f; this.pose((f / fps / this.secs) % 1, hands) }
    // The camera is always on you. Anyone between it and you turns to glass.
    const ax = focus.x - cam.x, az = focus.z - cam.z, len = Math.hypot(ax, az), bx = this.middle.x - cam.x, bz = this.middle.z - cam.z
    const along = (bx * ax + bz * az) / len, off = Math.abs(bx * az - bz * ax) / len, near = Math.hypot(bx, bz)
    const want = this.act.spot ? 1 : near < 0.7 + this.wide * 0.5 ? 0 : along > 0 && along < len - 0.25 && off < this.wide + 0.3 ? 0.08 : 1
    this.fade(Math.abs(want - this.see) < 0.02 ? want : this.see + (want - this.see) * Math.min(1, dt * 6))
  }
}
