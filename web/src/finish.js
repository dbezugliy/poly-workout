// What the lifter does once the workout is over. One of these is drawn when a workout starts.
// A clip has either base + keys like an exercise, or fn(t) for moves where the whole body tips over.
import * as THREE from 'three'
import { STAND } from './rig.js'

const V = (...a) => new THREE.Vector3(...a), TAU = Math.PI * 2, RAD = Math.PI / 180
/** Builds a pose with the spine pointing along up. Hands and feet are given in room space and stay where they are. */
function tipped(up, hip, limbs, rest = {}) {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up.normalize()), back = q.clone().invert(), out = { ...STAND, ...rest, hip: [0, 0, 0], tip: { q, at: hip } }
  for (const k of ['hand', 'handR', 'foot', 'footR']) out[k] = limbs[k].sub(hip).applyQuaternion(back).toArray()
  for (const k of ['elbow', 'elbowR', 'knee', 'kneeR']) out[k] = limbs[k].applyQuaternion(back).toArray()
  return out
}

/**
 * A flare. The chest keeps facing the same way while the hips circle the hands: legs in front with the belly up, over one
 * side, behind with the belly down, over the other side. The legs stay long and wide and swing from the hips. On each
 * side the upper leg kicks high while the lower one whips through underneath, and the hand on that side lets them pass.
 */
function flare(t) {
  const a = t * TAU, s = Math.sin(a), c = Math.cos(a), side = s * s
  // Sat low with the legs in front, stretched out level behind, highest over the one straight arm at the sides.
  const droop = (12 + 17 * c - 4 * side) * RAD
  const out = V(s * Math.cos(droop), -Math.sin(droop), c * Math.cos(droop)), up = out.clone().negate()
  const top = V(-s * 0.15, 0.53 + 0.13 * side, -0.02 - c * 0.1), hip = top.clone().addScaledVector(out, 0.43)
  const foot = (k) => {
    const high = k * Math.sin(a + 0.22)   // the kick leads the hips a little
    const az = a + k * 60 * RAD * c, el = (high > 0 ? 62 * high ** 1.4 : 24 * high) * RAD + (c > 0 ? 17 : 2) * RAD * c * c
    const from = hip.clone().add(V(0, k * s * 0.08, 0)), len = 0.832
    return from.add(V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(len))
  }
  const hand = (k) => { const x = Math.max(0, (k * Math.sin(a - 0.08) - 0.3) / 0.7), lift = x * x * (3 - 2 * x); return V(k * (0.2 + lift * 0.16), 0.06 + lift * 0.98, -0.04 - lift * 0.3) }
  const pose = tipped(up, hip, { hand: hand(1), handR: hand(-1), foot: foot(1), footR: foot(-1), elbow: V(1, 0.2, -0.8), elbowR: V(-1, 0.2, -0.8), knee: V(), kneeR: V() }, { head: -14 - 14 * c, bend: 8 * c, twist: -10 * s, point: true })
  return { ...pose, knee: [0.35, 0, 1], kneeR: [-0.35, 0, 1] }
}

/** Dizzy: the feet stay planted while hips, chest and head sway round, each a little later than the one below. */
function wobble(t) {
  const a = t * TAU, x = Math.sin(a), z = Math.cos(a)
  const hip = V(x * 0.075, 0.845, z * 0.035 - 0.01), up = V(Math.sin(a - 0.5) * 0.24, 1, 0.1 + Math.cos(a - 0.5) * 0.17)
  const sh = hip.clone().addScaledVector(up.clone().normalize(), 0.43), late = Math.sin(a - 1.2) * 0.1, swing = Math.cos(a - 1.2) * 0.09
  return tipped(up, hip, {
    hand: V(sh.x + 0.25 + late, sh.y - 0.46, sh.z + 0.05 + swing), handR: V(sh.x - 0.25 + late, sh.y - 0.46, sh.z + 0.05 - swing),
    foot: V(0.15, 0.09, 0.02), footR: V(-0.15, 0.09, 0.0), elbow: V(0.4, 0, -1), elbowR: V(-0.4, 0, -1), knee: V(0.2, 0, 1), kneeR: V(-0.2, 0, 1),
  }, { head: 10 + Math.sin(a - 1) * 20, level: true })
}

const crouch = { hip: [0, 0.78, -0.05], pitch: 14, hand: [0.4, 1.2, 0.2], foot: [0.17, 0.09, 0] }
const flat = { hip: [0, 0.12, -0.02], pitch: -89, head: 14, hand: [0.5, 0.06, -0.62], handR: [-0.47, 0.06, -0.2], elbow: [0.4, 0, -1], elbowR: [-1, 0, -0.3], foot: [0.3, 0.1, 0.76], footR: [-0.38, 0.1, 0.62], toe: -58, toeR: -50, knee: [0.6, 1, 0], kneeR: [-0.9, 0.6, 0] }

// The bump: walk in, meet in the middle, walk back.
const GAP = 1.86
const wait = { hip: [0, 0.89, 0], hand: [0.23, 0.9, 0.08], handR: [-0.23, 0.9, 0.08], foot: [0.12, 0.09, 0], footR: [-0.12, 0.09, 0] }
const mid = { ...wait, hip: [0, 0.87, 0.2], pitch: 5, hand: [0.24, 0.92, 0.1], handR: [-0.26, 1.0, 0.1], foot: [0.12, 0.09, 0.42], footR: [-0.12, 0.12, -0.02], toeR: 25 }
const wind = { ...mid, hip: [0, 0.87, 0.34], pitch: 2, handR: [-0.3, 1.12, 0.2], footR: [-0.12, 0.09, 0.3], toeR: 0 }
const bump = { ...wind, hip: [0, 0.87, 0.4], pitch: 7, twist: 14, hand: [0.25, 0.95, 0.3], handR: [0, 1.24, GAP / 2 - 0.075] }

const BUMP = { face: 'happy', base: { elbow: [0.5, -0.3, -1] }, keys: [[0, wait], [0.12, wait], [0.26, mid], [0.38, wind], [0.47, bump], [0.6, bump], [0.72, mid], [0.86, wait], [1, wait]] }

/** Sat on the floor leaning back on someone, legs out, arms hanging, breathing hard. */
function sat(head, late) {
  const base = { hip: [0, 0.12, 0], pitch: -13, head, hand: [0.31, 0.06, 0.1], handR: [-0.33, 0.06, 0.02], elbow: [1, 0, -0.5], foot: [0.2, 0.1, 0.8], footR: [-0.16, 0.1, late ? 0.8 : 0.56], toe: -60, toeR: late ? -52 : -8, knee: [0.2, 1, 0.1] }
  const out = { bend: 5, head: head + 5 }, full = { bend: -4, head: head - 5 }
  return { base, keys: late ? [[0, full], [0.5, out], [1, full]] : [[0, out], [0.5, full], [1, out]] }
}

// CPR, done badly and in a panic: eight fast pushes, up with both hands on the head, and back down to it.
const limp = { ...flat, handR: [-0.27, 0.06, 0.1], elbowR: [-1, 0, 0], hand: [0.62, 0.06, -0.55] }
const kneel = { hip: [0, 0.5, -0.02], foot: [0.13, 0.1, -0.42], toe: 85, knee: [0, -1, 0.6], elbow: [1, 0, -0.2] }
const PUSH = Array.from({ length: 17 }, (_, i) => [i * 0.0385, i % 2])
const down = { pitch: 60, bend: 8, head: -6, hip: [0, 0.48, 0.02], hand: [0.035, 0.25, 0.52] }, up = { pitch: 50, bend: 4, head: -14, hip: [0, 0.53, 0], hand: [0.035, 0.35, 0.5] }
const panic = (k) => ({ hip: [k * 0.03, 0.53, -0.04], pitch: -3, twist: k * 22, head: -8, hand: [0.17, 1.3, 0.04], elbow: [1, 0.2, 0.3] })
const PUMPS = [...PUSH.map(([t, k]) => [t, k ? down : up]), [0.7, panic(1)], [0.75, panic(-1)], [0.8, panic(1)], [0.85, panic(-1)], [0.9, panic(0.6)], [0.97, up], [1, up]]
const JOLTS = [...PUSH.map(([t, k]) => [t, k ? { bend: 13, head: 26, foot: [0.3, 0.17, 0.74], footR: [-0.38, 0.16, 0.6], hand: [0.6, 0.13, -0.53] } : {}]), [1, {}]]

// The sunset: bowed to the floor and shaking, and stood over them, still.
const bowed = { hip: [0, 0.27, -0.24], pitch: 56, bend: 24, head: 6, hand: [0.17, 0.06, 0.3], elbow: [1, 0.2, -0.5], foot: [0.12, 0.09, -0.36], toe: 85, knee: [0.1, -0.35, 1] }
const SOBS = Array.from({ length: 41 }, (_, i) => [i / 40, i % 2 ? { bend: 26.5, head: 9, hip: [0, 0.275, -0.24] } : { bend: i % 8 ? 24 : 21 }])
const tall = { hip: [0, 0.9, 0], pitch: 0, head: 21, hand: [0.24, 0.86, 0.02], elbow: [0.4, 0, -1], foot: [0.12, 0.09, 0.02], footR: [-0.13, 0.09, -0.03] }

export const FINISHES = {
  cheer: { mood: 'party', face: 'happy', secs: 0.9, y: 1.05, span: [0.62, 1.15], base: { elbow: [1, 0, 0.2] }, keys: [[0, crouch], [0.45, { hip: [0, 1.1, 0], pitch: -6, head: -12, hand: [0.36, 1.98, 0], foot: [0.2, 0.36, -0.1], toe: 40 }], [1, crouch]] },
  puff: { mood: 'strain', face: 'tired', secs: 1.15, y: 0.72, span: [0.6, 0.86], base: { foot: [0.2, 0.09, 0], hand: [0.21, 0.56, 0.12], elbow: [1, 0.1, -0.3], knee: [0.3, 0, 1] }, keys: [[0, { hip: [0, 0.76, -0.22], pitch: 60, bend: 12, head: -18 }], [0.45, { hip: [0, 0.78, -0.2], pitch: 47, bend: 4, head: -34 }], [1, { hip: [0, 0.76, -0.22], pitch: 60, bend: 12, head: -18 }]] },
  out: { mood: 'dazed', gloom: true, face: 'open', secs: 2.6, y: 0.2, span: [0.92, 0.6], polar: 27, arc: [0.25, 0.45], dizzy: true, base: flat, keys: [[0, {}], [1, {}]] },
  wobble: { mood: 'dazed', gloom: true, face: 'worried', secs: 2.6, y: 0.92, span: [0.66, 1.0], fn: wobble },
  flare: { mood: 'party', face: 'happy', secs: 1.3, fps: 24, y: 0.58, span: [1.2, 0.85], polar: 68, fn: flare },
  // ---- for two. Each role has its place next to the mat's middle (x, z, turn); swap means either of you can be either one.
  bump: { duo: [{ at: [0, 0, 0], ...BUMP }, { at: [0, GAP, Math.PI], ...BUMP }], hit: 0.48, secs: 2.8, y: 0.92, z: GAP / 2, span: [1.28, 1.0], arc: [Math.PI / 2 - 0.2, 0.55] },
  rest: { duo: [{ at: [0.23, 0, Math.PI / 2], face: 'tired', mood: 'strain', ...sat(-14, 0) }, { at: [-0.23, 0, -Math.PI / 2], face: 'open', mood: 'strain', ...sat(16, 0.5) }], swap: true, watch: true, secs: 2.6, y: 0.42, span: [1.32, 0.62], polar: 72, arc: [0, 0.45] },
  cpr: { duo: [{ at: [0, 0.3, 0], face: 'open', mood: 'dazed', gloom: true, dizzy: true, base: limp, keys: JOLTS }, { at: [-0.53, -0.12, Math.PI / 2], face: 'shock', mood: 'strain', base: kneel, keys: PUMPS }], swap: true, watch: true, secs: 4.4, fps: 24, y: 0.5, span: [1.0, 0.8], polar: 62, arc: [0.75, 0.5] },
  // After the scene in My Hero Academia: one on their knees with a school bag, the other looking down at them, and the low sun tearing past both.
  sunset: { duo: [{ at: [0, -0.72, 0], face: 'broken', bag: true, base: bowed, keys: SOBS }, { at: [0, 0.78, Math.PI], base: tall, keys: [[0, {}], [0.5, { pitch: 1.5, head: 25 }], [1, {}]] }], swap: true, burn: true, secs: 10, y: 0.8, span: [1.4, 0.95], polar: 84, arc: [-Math.PI / 2, 0.16], close: [0.6, 0.86] },
}
/** Names for the gallery. */
export const FINISH_NAMES = { cheer: 'Victory Jump', puff: 'Out of Breath', out: 'Wiped Out', wobble: 'Dizzy', flare: 'Breakdance', bump: 'Fist Bump', rest: 'Back to Back', cpr: 'CPR', sunset: 'Sunset' }
/** The celebration for a workout. luck (0 to 1) is drawn when the workout starts, so looking again gives the same one.
 * Never the one from the workout before. With a friend around it is something the two of you do together. */
export function pickFinish(luck, before, friend = false) {
  const list = Object.keys(FINISHES).filter((k) => k !== before && !!FINISHES[k].duo === !!friend)
  return list[Math.floor(luck * list.length)]
}
