// Every exercise: what it is, where it happens, and how the lifter moves.
// Poses are in metres with the lifter facing +z. Hands on a bar and feet on the floor are given as points (hand, foot);
// limbs that swing are given bone by bone (up + fore, thigh + shin), so a straight arm stays straight all the way. Left side values are mirrored unless an ...R value is given.
// weighted: 1 when the move uses a weight, 0 for bodyweight.
// muscles: what it trains, main ones first, helpers after the bar.

import { dir, STAND } from './pose.js'

const rep = (a, b, down = 0.42, hold = 0.08) => [[0, a], [down, b], [down + hold, b], [0.94, a], [1, a]]
const hold = (a, b) => [[0, a], [0.5, b], [1, a]]
const R = Math.PI / 180

/** Lying or sitting on the bench with the backrest at an angle. Shoulders end up at z = sz. */
function onBench(angle, sz) {
  const s = Math.sin(angle * R), c = Math.cos(angle * R)
  const hz = sz - 0.11 * s + 0.54 * c
  return {
    sy: 0.42 + 0.11 * c + 0.54 * s,
    gear: { bench: { angle, z: hz } },
    pose: { hip: [0, 0.42 + 0.11 * c + 0.08 * s, hz + 0.11 * s - 0.08 * c], pitch: -(90 - angle), foot: [0.24, 0.09, hz + 0.36], knee: [0.35, 1, 0.5], elbow: [0.76, -1, 0.33] },
  }
}
const flatB = onBench(0, -0.08), incB = onBench(40, -0.1), upB = onBench(78, -0.17)

/** One dead straight line from shoulders to ankles, sy high at the shoulders and ay at the ankles. */
function board(sy, az = -1.2, ay = 0.15) {
  const s = (sy - ay) / 1.283, c = Math.sqrt(1 - s * s)
  return { hip: [0, ay + 0.853 * s, az + 0.853 * c], pitch: Math.acos(s) / R, foot: [0.08, ay, az], toe: 72, knee: [0, -1, 0.2] }
}
const plankTop = { ...board(0.565), head: -20, hand: [0.24, 0.06, 0.02], elbow: [1, 0.3, -0.7] }
const plankLow = { ...plankTop, ...board(0.215) }
const onWeights = { ...board(0.58), foot: [0.21, 0.15, -1.2], head: -20, hand: [0.24, 0.075, 0.02], elbow: [1, 0.3, -0.7] }
const rowL = { hand: [0.27, 0.5, -0.1], elbow: [0.3, 1, -0.7], handR: [-0.24, 0.075, 0.02], elbowR: [-1, 0.3, -0.7] }, rowR = { handR: [-0.27, 0.5, -0.1], elbowR: [-0.3, 1, -0.7] }
const forearm = { ...board(0.33, -1.24), head: -20, hand: [0.13, 0.06, 0.28], elbow: [0.3, -1, -0.3] }

// Lying on your back. Arms rest by the hips with the palms down.
const supine = { hip: [0, 0.13, 0], pitch: -89, hand: [0.27, 0.06, 0.06], elbow: [1, 0, 0], foot: [0.09, 0.1, 0.82], toe: -70, knee: [0.1, 1, 0.1], ankle: 45 }
const legs = (a, o = 0) => ({ thigh: dir(a, o), shin: dir(a, o) })
const legBack = { hip: [-0.03, 0.955, 0.88], pitch: 4, thigh: dir(-9, 1), shin: dir(-97, 1), ankle: -30 }
const arms = (a, o = 0) => ({ up: dir(a, o), fore: dir(a, o) })
const situpA = { hip: [0, 0.13, 0], pitch: -88, clasp: 1, foot: [0.13, 0.09, 0.5], knee: [0.1, 1, 0] }
const situpB = { ...situpA, pitch: -12, bend: 26 }
const vA = { ...supine, ...arms(262, 4), ...legs(96) }
const vB = { ...vA, pitch: -42, bend: 24, ...arms(122, -4), ...legs(136) }
// Sitting back in a V with the hands held out by the knees, never on the floor.
const kneeA = { ...supine, pitch: -56, bend: 6, ...arms(96, 8), ...legs(97), ankle: 40 }
const kneeB = { ...kneeA, pitch: -30, bend: 24, ...arms(84, 14), thigh: dir(152), shin: dir(62) }
const twist = (k, more) => ({ ...supine, pitch: -46, bend: 8, thigh: dir(126), shin: dir(74), ankle: 10, twist: 48 * k, hand: [k > 0 ? 0.42 : -0.24, 0.3, k > 0 ? -0.06 : 0.02], handR: [k > 0 ? 0.24 : -0.42, 0.3, k > 0 ? 0.02 : -0.06], ...more })
const twistMid = twist(0, { hand: [0.09, 0.56, 0.06], handR: [-0.09, 0.56, 0.06] })

const hang = { hip: [0, 1.2, -0.06], pitch: -10, hand: [0.3, 2.14, 0], elbow: [1, -0.3, 0], thigh: dir(6), shin: dir(-20), ankle: 35 }
// The whole body travels up behind the bar, until the chin is over it.
const pulled = { ...hang, hip: [0, 1.63, -0.12], pitch: -14, head: 2 }

// Standing tall, soft knees.
const TALL = { hip: [0, 0.93, 0], hand: [0.24, 0.86, 0.04] }
const stagger = { hip: [0, 0.89, 0.5], pitch: 10, foot: [0.13, 0.09, 0.68], footR: [-0.13, 0.13, 0.22], toeR: 28 }
const elbowIn = { up: dir(2, 2), upR: dir(2, -2) }
// With dumbbells the arms hang a little wider, so the weights pass the thighs.
const wide = { up: dir(3, 9), upR: dir(3, -9) }, wideCurl = (a) => dir(a, 17 - a * 0.09)

// A full step up and a full step down, one foot at a time. h is the height of the step.
const steps = (h) => {
  const f = h + 0.09, lo = -0.36, hi = 0.1
  return [
    [0, {}],
    [0.1, { hip: [-0.05, 0.93, -0.33], foot: [0.11, f + 0.13, -0.08], toe: 8, footR: [-0.11, 0.09, lo], toeR: 0 }],
    [0.2, { hip: [0, 0.92, -0.26], pitch: 12, foot: [0.11, f, hi], footR: [-0.11, 0.1, lo - 0.01], toeR: 12 }],
    [0.38, { hip: [0.05, h + 0.86, 0.04], pitch: 7, foot: [0.11, f, hi], footR: [-0.11, f + 0.1, -0.12], toeR: 25 }],
    [0.46, { hip: [0, h + 0.93, 0.08], foot: [0.11, f, hi], footR: [-0.11, f, hi] }],
    [0.54, { hip: [0, h + 0.93, 0.08], foot: [0.11, f, hi], footR: [-0.11, f, hi] }],
    [0.62, { hip: [-0.05, h + 0.86, 0.04], pitch: 7, foot: [0.11, f + 0.08, -0.14], toe: 25, footR: [-0.11, f, hi], toeR: 0 }],
    [0.78, { hip: [-0.01, 0.92, -0.26], pitch: 12, foot: [0.11, 0.1, lo], toe: 12, footR: [-0.11, f, hi], toeR: 0 }],
    [0.88, { hip: [0.05, 0.93, -0.33], foot: [0.11, 0.09, lo], footR: [-0.11, f + 0.13, -0.08], toeR: 8 }],
    [0.96, {}], [1, {}],
  ]
}
const climb = (() => {
  const a = { hip: [0, 0.92, 0.02], pitch: 14, foot: [0.1, 0.52, 0.22], footR: [-0.1, 0.09, -0.12], toeR: 25, hand: [0.24, 1.0, -0.22], handR: [-0.2, 1.2, 0.3], elbow: [0.4, 0, -1] }
  const b = { ...a, foot: [0.1, 0.09, -0.12], footR: [-0.1, 0.52, 0.22], toe: 25, toeR: 0, hand: [0.2, 1.2, 0.3], handR: [-0.24, 1.0, -0.22] }
  const mid = { ...a, hip: [0, 0.97, 0.02], foot: [0.1, 0.27, 0.05], footR: [-0.1, 0.27, 0.05], toe: 5, toeR: 5, hand: [0.24, 1.05, 0.05], handR: [-0.24, 1.05, 0.05] }
  return [[0, a], [0.25, mid], [0.5, b], [0.75, mid], [1, a]]
})()
// Palms out flat at waist height, and every knee comes up to hit one.
const kneesUp = (() => {
  const leg = (s, t, k) => ({ ['thigh' + s]: dir(t, s ? -4 : 4), ['shin' + s]: dir(k) })
  const a = { hip: [0, 0.94, 0], ...leg('', 101, 4), ...leg('R', 3, -4) }, b = { hip: [0, 0.94, 0], ...leg('', 3, -4), ...leg('R', 101, 4) }
  const up = { hip: [0, 0.97, 0], ...leg('', 40, 2), ...leg('R', 42, -46) }, dn = { hip: [0, 0.97, 0], ...leg('', 42, -46), ...leg('R', 40, 2) }
  return [[0, a], [0.08, a], [0.27, up], [0.5, b], [0.58, b], [0.77, dn], [1, a]]
})()

/**
 * A side plank on the left forearm, head to the lifter's left. The feet stay stacked and the elbow stays down; h is how high the hips are.
 * All points are in the room; lean tips the body over to match.
 */
const sidePlank = (h = 0.37, more = {}) => {
  const ax = -0.7, ay = 0.14, sy = 0.475, x = ax + Math.sqrt(0.86 ** 2 - (h - ay) ** 2), sx = x + Math.sqrt(0.43 ** 2 - (sy - h) ** 2)
  return { hip: [x, h, 0], lean: Math.atan2(sx - x, sy - h) / R, hand: [0.57, 0.05, 0.25], elbow: [0.1, -1, -0.15], foot: [ax, 0.075, 0.015], footR: [ax + 0.01, 0.205, -0.015], knee: [0, 0, 1], kneeR: [0, 0, 1], toe: 0, thigh: null, shin: null, thighR: null, shinR: null, up: null, fore: null, upR: null, foreR: null, handR: [x + 0.03, h + 0.17, 0.06], elbowR: [0.1, 1, -0.5], ...more }
}
const E = (id, name, group, cats, weighted, station, gear, base, keys, extra = {}) => ({ id, name, group, cats, weighted, station, gear, base: { ...TALL, ...base }, keys, secs: 2.2, az: 40, el: 12, ...extra })
/** Down to b and back to a, for moves given bone by bone. */
const curlKeys = (a = 34, b = 146) => rep({ fore: dir(a, 3) }, { fore: dir(b, -3) }, 0.4)

export const EXERCISES = [
  // ---- Smith machine. The bar runs straight up and down, so the body is placed around it.
  E('bench', 'Bench Press', 'chest', 'mse', 1, 'smith', { ...flatB.gear, bar: 'smith' }, flatB.pose, rep({ hand: [0.3, 1.02, 0] }, { hand: [0.34, 0.69, 0] }), { az: 62, el: 20 }),
  E('incline', 'Incline Bench', 'chest', 'mse', 1, 'smith', { ...incB.gear, bar: 'smith' }, { ...incB.pose, elbow: [0.76, -1, 0.1] }, rep({ hand: [0.28, 1.34, 0.02] }, { hand: [0.35, 0.99, 0.02] }), { az: 62, el: 12 }),
  E('shoulder', 'Shoulder Press', 'shoulders', 'mse', 1, 'smith', { ...upB.gear, bar: 'smith' }, upB.pose, rep({ hand: [0.33, 1.06, 0.02], elbow: [0.8, -1, 0.3] }, { hand: [0.27, 1.42, 0.02], elbow: [1, 0, 0.3] }), { az: 48 }),
  E('squat', 'Front Squat', 'legs', 'me', 1, 'smith', { bar: 'smith' }, { foot: [0.18, 0.09, -0.09], knee: [0.4, 0, 1], elbow: [0.25, 0.1, 1] }, rep({ hip: [0, 0.93, -0.1], pitch: 2, hand: [0.2, 1.39, 0.035] }, { hip: [0, 0.48, -0.28], pitch: 24, head: -14, hand: [0.2, 0.93, 0.035] }), { az: 58 }),
  E('backsquat', 'Back Squat', 'legs', 'me', 1, 'smith', { bar: 'smith' }, { foot: [0.19, 0.09, 0.09], knee: [0.4, 0, 1], elbow: [0.35, -1, -0.25] }, rep({ hip: [0, 0.93, 0.1], pitch: 3, hand: [0.34, 1.39, 0] }, { hip: [0, 0.48, -0.11], pitch: 32, head: -18, hand: [0.34, 0.92, 0] }), { az: 58 }),
  E('deadlift', 'Deadlift', 'back', 'me', 1, 'smith', { bar: 'smith' }, { foot: [0.12, 0.09, -0.18], elbow: [0.4, 0, -1], drop: 1 }, rep({ hip: [0, 0.935, -0.17], hand: [0.23, 0.86, 0.04] }, { hip: [0, 0.68, -0.46], pitch: 62, head: -30, hand: [0.23, 0.34, 0.04] }), { az: 62 }),
  E('row', 'Barbell Row', 'back', 'mse', 1, 'smith', { bar: 'smith' }, { hip: [0, 0.84, -0.28], pitch: 62, head: -30, foot: [0.14, 0.09, -0.08], elbow: [0.45, 1, -0.9] }, rep({ hand: [0.24, 0.54, 0.04] }, { hand: [0.26, 0.82, 0.04] }), { az: 58 }),
  E('rdl', 'Romanian Deadlift, Close Stance', 'legs', 'mse', 1, 'smith', { bar: 'smith' }, { foot: [0.09, 0.09, -0.12], elbow: [0.4, 0, -1], drop: 1 }, rep({ hip: [0, 0.935, -0.11], hand: [0.24, 0.86, 0.04] }, { hip: [0, 0.86, -0.42], pitch: 74, head: -34, hand: [0.24, 0.46, 0.04] }), { az: 70 }),
  E('rdlwide', 'Romanian Deadlift, Wide Stance', 'legs', 'mse', 1, 'smith', { bar: 'smith' }, { foot: [0.36, 0.09, -0.12], knee: [1, 0, 0.6], elbow: [0.4, 0, -1], drop: 1 }, rep({ hip: [0, 0.87, -0.11], hand: [0.12, 0.8, 0.04] }, { hip: [0, 0.79, -0.41], pitch: 72, head: -34, hand: [0.12, 0.42, 0.04] }), { az: 32 }),
  // ---- Cables
  E('latpull', 'Lat Pulldown', 'back', 'mse', 1, 'cable', { bench: { angle: 0, z: 0.3 }, bar: 'wide', cable: { x: 0.72, y: 2.0, z: 0.5 } }, { hip: [0, 0.53, 0], pitch: -10, head: -8, foot: [0.2, 0.09, 0.36], knee: [0.3, 1, 0.5], elbow: [0.6, -1, -0.3] }, rep({ hand: [0.38, 1.39, 0.08] }, { hand: [0.38, 1.0, 0.12] }), { az: 140 }),
  E('triceppd', 'Tricep Pulldown', 'triceps', 'sf', 1, 'cable', { bar: 'short', cable: { x: 0, y: 2.0, z: 0.72, mid: true } }, { pitch: 12, up: dir(-4, 2) }, rep({ fore: dir(118, -8) }, { fore: dir(20, -6) }), { az: 65 }),
  E('cabletri', 'Cable Overhead Triceps', 'triceps', 'sf', 1, 'smith', { bar: 'short', cable: { x: 0, y: 0.25, z: -0.02, mid: true } }, { ...stagger, pitch: 14, head: 26, up: dir(178, -2) }, rep({ fore: dir(292, -8) }, { fore: dir(180, -8) }), { az: 72 }),
  E('uprow', 'Upright Cable Row', 'shoulders', 'sf', 1, 'cable', { bar: 'short', cable: { x: 0, y: 0.22, z: 0.72, mid: true } }, { elbow: [1, 0.7, 0] }, rep({ hand: [0.13, 0.86, 0.15] }, { hand: [0.13, 1.28, 0.18] }), { az: 35 }),
  E('cablerow', 'Single Cable Row', 'back', 'sf', 1, 'cable', { cable: { x: 0.12, y: 1.05, z: 1.15, one: true }, handle: true }, { hip: [0, 0.87, 0], pitch: 14, foot: [0.13, 0.12, -0.27], toe: 22, footR: [-0.13, 0.09, 0.24], toeR: 0, handR: [-0.2, 0.95, 0.16], elbow: [0.3, -0.5, -1] }, rep({ hand: [0.15, 1.14, 0.62], twist: -10 }, { hand: [0.21, 1.08, 0.06], twist: 14 }), { az: 55 }),
  // Flies: a soft elbow that never changes, the arms sweep like a big hug.
  E('cablefly', 'Cable Fly, Chest Level', 'chest', 'sf', 1, 'smith', { cable: { x: 0.72, y: 1.25, z: -0.02 }, handle: true }, stagger, rep({ up: [0.96, -0.12, -0.08], fore: [0.88, -0.06, 0.42] }, { up: [0.06, -0.12, 1], fore: [-0.47, -0.04, 0.88] }), { az: 32 }),
  E('flylow', 'Cable Fly, Low to High', 'chest', 'sf', 1, 'smith', { cable: { x: 0.72, y: 0.25, z: -0.02 }, handle: true }, stagger, rep({ up: [0.48, -0.87, -0.12], fore: [0.46, -0.84, 0.28] }, { up: [0, 0.1, 1], fore: [-0.44, 0.38, 0.82] }), { az: 32 }),
  E('flyhigh', 'Cable Fly, High to Low', 'chest', 'sf', 1, 'smith', { cable: { x: 0.72, y: 2.0, z: -0.02 }, handle: true }, stagger, rep({ up: [0.88, 0.4, 0], fore: [0.78, 0.45, 0.42] }, { up: [0.04, -0.74, 0.66], fore: [-0.42, -0.74, 0.55] }), { az: 32 }),
  E('facepull', 'Face Pull', 'back', 'sf', 1, 'cable', { cable: { x: 0, y: 1.6, z: 1.05, split: true }, handle: true }, { pitch: -4, foot: [0.16, 0.09, 0], elbow: [1, 0.35, 0] }, rep({ hand: [0.1, 1.47, 0.48] }, { hand: [0.25, 1.6, 0.12] }), { az: 60 }),
  E('cablecurl', 'Cable Curl', 'biceps', 'sf', 1, 'cable', { bar: 'short', cable: { x: 0, y: 0.22, z: 0.72, mid: true } }, elbowIn, curlKeys(), { az: 55 }),
  E('curl21', 'Cable Curl 21s', 'biceps', 'sf', 1, 'cable', { bar: 'ez', cable: { x: 0.72, y: 0.22, z: 0.72 } }, elbowIn, [[0, 34], [0.12, 146], [0.15, 146], [0.27, 34], [0.39, 146], [0.42, 146], [0.54, 34], [0.61, 84], [0.68, 34], [0.75, 84], [0.81, 146], [0.87, 84], [0.92, 146], [1, 34]].map(([t, a]) => [t, { fore: dir(a, 3 - a / 24) }]), { az: 20, secs: 7 }),
  // swap: the clip plays on one side, then on the other.
  E('curlone', 'Single Arm Cable Curl', 'biceps', 'sf', 1, 'cable', { cable: { x: 0, y: 0.22, z: 0.72, alt: 'mid' }, handle: true }, { ...elbowIn, foreR: dir(8, -4) }, curlKeys(36), { az: 55, secs: 4.4, swap: true }),
  E('cablefront', 'Cable Front Raise', 'shoulders', 'sf', 1, 'smith', { cable: { x: 0.24, y: 0.22, z: -0.02, alt: 'near' }, handle: true }, { hip: [0, 0.93, 0.5], pitch: 3, foot: [0.16, 0.09, 0.5], upR: dir(2, -4), foreR: dir(10, -4) }, rep({ up: dir(2, 12), fore: dir(10, 14) }, { up: dir(92, 4), fore: dir(98, 2) }), { az: 62, secs: 4.8, swap: true }),
  E('cablelat', 'Cable Side Raise', 'shoulders', 'sf', 1, 'cable', { cable: { x: 0.62, y: 0.22, z: 0.32, alt: 'side' }, handle: true }, { foot: [0.13, 0.09, 0], upR: dir(2, -6), foreR: dir(10, -4) }, rep({ up: [-0.16, -0.9, 0.42], fore: [-0.24, -0.86, 0.45] }, { up: [0.97, 0, 0.24], fore: [0.93, 0, 0.38] }), { az: 14, secs: 4.8, swap: true }),
  E('punch', 'Cable Punch-outs', 'chest', 'sfe', 1, 'smith', { cable: { x: 0.72, y: 1.3, z: -0.02 }, handle: true }, { ...stagger, pitch: 8, up: dir(8, 14), fore: dir(140, -14), upR: dir(8, -14), foreR: dir(140, 14) }, [[0, {}], [0.18, { twist: -28, up: dir(90, -4), fore: dir(93, -16) }], [0.27, { twist: -28, up: dir(90, -4), fore: dir(93, -16) }], [0.48, {}], [0.68, { twist: 28, upR: dir(90, 4), foreR: dir(93, 16) }], [0.77, { twist: 28, upR: dir(90, 4), foreR: dir(93, 16) }], [0.98, {}], [1, {}]], { az: 38, secs: 2.6 }),
  E('cablekick', 'Cable Side Kicks', 'legs', 'sf', 1, 'cable', { cable: { x: 0.66, y: 0.16, z: 0.36, alt: 'side' }, cuff: true }, { hip: [0, 0.94, 0], foot: [0.1, 0.09, -0.03], hand: [0.2, 1.0, 0.04], elbow: [1, 0, -0.4], thighR: null, shinR: null, ankle: 0 }, rep({ ...legs(9, 1) }, { hip: [-0.05, 0.93, 0], ...legs(12, 40) }), { az: 12, secs: 4.4, swap: true }),
  // The pulley is behind you. The knee folds the shin up behind, then straightens until you stand tall again; the thigh hangs down all along and the foot never passes in front.
  E('cableext', 'Standing Cable Leg Extension', 'legs', 'sf', 1, 'smith', { cable: { x: 0, y: 0.95, z: -0.02, alt: 'mid' }, cuff: true }, { hip: [0, 0.955, 0.86], foot: [0.1, 0.09, 0.86], hand: [0.2, 1.05, 0.9], elbow: [1, 0, -0.4], thighR: null, shinR: null, ankle: -5, ...legs(0, 1) }, [[0, {}], [0.06, {}], [0.38, legBack], [0.45, legBack], [0.8, {}], [1, {}]], { az: 78, secs: 5.6, swap: true }),
  // ---- Bench area
  E('dbbench', 'Dumbbell Bench', 'chest', 'mse', 1, 'smith', { ...flatB.gear, db: 'x' }, flatB.pose, rep({ hand: [0.2, 1.03, -0.04] }, { hand: [0.4, 0.67, 0.02] }), { az: 58, el: 22 }),
  E('dbfly', 'Dumbbell Fly', 'chest', 'sf', 1, 'smith', { ...flatB.gear, db: 'z' }, flatB.pose, rep({ up: [0.16, 0.98, 0.05], fore: [-0.3, 0.95, 0] }, { up: [0.97, -0.12, 0.12], fore: [0.9, 0.36, 0.06] }), { az: 35, el: 24 }),
  E('arnold', 'Arnold Press', 'shoulders', 'se', 1, 'smith', { ...upB.gear, db: 'x' }, upB.pose, [[0, 0], [0.24, 1], [0.48, 2], [0.56, 2], [0.78, 1], [1, 0]].map(([t, i]) => [t, [{ up: dir(48, 0), fore: dir(172, -6) }, { up: [0.86, -0.42, 0.12], fore: [0.08, 1, 0.08] }, { up: [0.22, 0.96, 0.1], fore: [-0.12, 0.99, 0.02] }][i]]), { az: 38, secs: 2.8 }),
  // Behind the raised bench: one knee down, the other foot forward, armpit over the top edge and the back of the upper arm flat on the pad.
  E('preacher', 'Preacher Curl', 'biceps', 'sf', 1, 'smith', { bench: { angle: 34, z: 0.62 }, db: 'x', solo: true }, {
    hip: [-0.165, 0.517, -0.154], pitch: 20, head: 6, up: dir(56), upR: null, foreR: null, handR: [-0.32, 0.56, 0.2], elbowR: [-1, 0, -0.6],
    thigh: dir(-18), shin: dir(-89), ankle: 78, thighR: null, shinR: null, footR: [-0.34, 0.09, 0.27], kneeR: [-0.3, 1, 1],
  }, rep({ fore: dir(76) }, { fore: dir(156, 5) }), { az: 55, el: 14 }),
  E('dips', 'Dips', 'triceps', 'sfe', 0, 'dips', { cross: true }, { foot: [0.1, 0.09, 0.88], toe: -18, knee: [0.1, 1, 0.3], elbow: [0.1, 0.2, -1] }, rep({ hip: [0, 0.55, 0.19], hand: [0.23, 0.5, 0] }, { hip: [0, 0.31, 0.23], hand: [0.23, 0.5, 0] }), { az: 58, reps: 15 }),
  E('benchcrunch', 'Bench Reverse Crunch', 'core', 'sf', 0, 'smith', { bench: { angle: 0, z: -0.15 } }, { sh: [0, 0.53, -0.13], pitch: -90, hand: [0.15, 0.5, -0.56], elbow: [0.5, 1, 0], ankle: 35 }, [
    [0, { thigh: dir(84), shin: dir(33) }], [0.3, { pitch: -112, bend: 14, thigh: dir(172), shin: dir(76) }], [0.46, { pitch: -166, bend: 62, ...legs(180) }], [0.56, { pitch: -166, bend: 62, ...legs(180) }],
    [0.72, { pitch: -112, bend: 14, thigh: dir(172), shin: dir(76) }], [0.96, { thigh: dir(84), shin: dir(33) }], [1, { thigh: dir(84), shin: dir(33) }]], { az: 66, el: 10, secs: 3.4, reps: 12 }),
  E('benchsquat', 'Single Leg Bench Squat', 'legs', 'sfe', 0, 'dips', { cross: true }, { hip: [0, 0.93, 0.3], foot: [0.1, 0.09, 0.32], thighR: null, shinR: null, knee: [0.1, 0, 1], ankle: 5, ...legs(2, 2), ...arms(6, 4) }, [[0, {}], [0.16, { hip: [-0.05, 0.92, 0.27], pitch: 6, ...legs(28), ...arms(60) }], [0.44, { hip: [-0.03, 0.54, 0.0], pitch: 32, head: -16, ...legs(74), ...arms(86) }], [0.54, { hip: [-0.03, 0.54, 0.0], pitch: 32, head: -16, ...legs(74), ...arms(86) }], [0.84, { hip: [-0.05, 0.92, 0.27], pitch: 6, ...legs(28), ...arms(60) }], [0.96, {}], [1, {}]], { az: 62, secs: 5.6, reps: 10, swap: true }),
  // Rear foot laces down on the bench, front shin close to upright.
  E('splitsquat', 'Bench Split Squat', 'legs', 'sfe', 0, 'dips', { cross: true }, { hip: [0, 0.93, 0.74], foot: [0.11, 0.09, 0.76], hand: [0.19, 1.0, 0.76], elbow: [1, 0, -0.5] }, (() => {
    const at = (y, z, pitch) => ({ hip: [0, y, z], pitch, hand: [0.19, y + 0.08, z + 0.05], footR: [-0.11, 0.49, 0.12], toeR: 165, kneeR: [-0.1, -1, 0.35] }), top = at(0.86, 0.5, 8), low = at(0.52, 0.42, 16)
    return [[0, {}], [0.09, { hip: [0.03, 0.92, 0.7], hand: [0.22, 1.0, 0.75], handR: [-0.16, 1.0, 0.75], footR: [-0.11, 0.42, 0.36], toeR: 80, kneeR: [-0.1, -0.5, 1] }], [0.2, top], [0.45, low], [0.53, low], [0.78, top], [0.9, { hip: [0.03, 0.92, 0.7], hand: [0.22, 1.0, 0.75], handR: [-0.16, 1.0, 0.75], footR: [-0.11, 0.42, 0.36], toeR: 80, kneeR: [-0.1, -0.5, 1] }], [1, {}]]
  })(), { az: 66, secs: 6, reps: 10, swap: true }),
  // ---- Dumbbells on the mats
  E('lateral', 'Lateral Raise', 'shoulders', 'sf', 1, 'mats', { db: 'z' }, { pitch: 4 }, rep({ up: [0.2, -1, 0.04], fore: [0.24, -1, 0.12] }, { up: [0.97, 0, 0.2], fore: [0.93, -0.02, 0.36] }), { az: 22 }),
  E('front', 'Front Raise', 'shoulders', 'sf', 1, 'mats', { db: 'x' }, {}, rep({ up: dir(18, 4), fore: dir(30, 3) }, { up: dir(90, 2), fore: dir(96, 2) }), { az: 62 }),
  E('tricepext', 'Overhead Tricep Press', 'triceps', 'sf', 1, 'mats', { db: 'y', one: true }, { pitch: 3, head: 24, up: dir(183, 0) }, rep({ fore: dir(182, -26) }, { fore: dir(294, -26) }), { az: 72 }),
  E('curl', 'Bicep Full + Half Curl', 'biceps', 'sf', 1, 'mats', { db: 'c' }, wide, [[0, 8], [0.24, 142], [0.3, 142], [0.52, 8], [0.68, 88], [0.74, 88], [0.95, 8], [1, 8]].map(([t, a]) => [t, { fore: wideCurl(a) }]), { az: 42, secs: 3.4 }),
  E('hammer', 'Hammer Curl', 'biceps', 'sf', 1, 'mats', { db: 'n' }, wide, [[0, { fore: dir(8, 16), foreR: dir(138, -4) }], [0.5, { fore: dir(138, 4), foreR: dir(8, -16) }], [1, { fore: dir(8, 16), foreR: dir(138, -4) }]], { az: 42 }),
  E('goblet', 'Goblet Squat', 'legs', 'sf', 1, 'mats', { kb: true }, { foot: [0.2, 0.09, 0], knee: [0.45, 0, 1], elbow: [0.4, -1, 0.1] }, rep({ hand: [0.07, 1.2, 0.2] }, { hip: [0, 0.46, -0.2], pitch: 22, head: -12, hand: [0.07, 0.73, 0.2] }), { az: 40 }),
  E('swing', 'Kettlebell Swing', 'legs', 'fse', 1, 'mats', { kb: true }, { foot: [0.22, 0.09, 0] }, (() => { const low = { hip: [0, 0.8, -0.31], pitch: 64, head: -32, ...arms(-24, -14) }, top = { hip: [0, 0.94, 0.03], pitch: -3, ...arms(88, -14) }; return [[0, low], [0.45, top], [0.52, top], [1, low]] })(), { az: 66, secs: 1.8 }),
  // Step out, back knee to the floor, push back to standing, other leg.
  E('lunge', 'Dumbbell Lunge', 'legs', 'sfe', 1, 'mats', { db: 'z' }, { hip: [0, 0.93, -0.24], foot: [0.11, 0.09, -0.24], hand: [0.3, 0.86, -0.22], drop: 1 }, (() => {
    const at = (y, z, foot, more) => ({ hip: [0, y, z], hand: [0.3, y, z + 0.02], foot, ...more })
    const out = at(0.86, 0.02, [0.11, 0.2, 0.36], { toe: -10, toeR: 12, footR: [-0.11, 0.11, -0.25] }), low = at(0.53, 0.13, [0.11, 0.09, 0.54], { pitch: 4, footR: [-0.11, 0.17, -0.29], toeR: 58 })
    return [[0, {}], [0.18, out], [0.46, low], [0.54, low], [0.8, out], [0.96, {}], [1, {}]]
  })(), { az: 68, secs: 5, swap: true }),
  // Step back and curl on the way down, stand up and lower the weights, other leg.
  E('lungecurl', 'Reverse Lunge Curl', 'legs', 'sfe', 1, 'mats', { db: 'c' }, { hip: [0, 0.93, 0.2], foot: [0.11, 0.09, 0.2], ...wide, fore: wideCurl(8) }, (() => {
    const back = { hip: [0, 0.84, 0.05], foot: [0.11, 0.17, -0.28], toe: 30, footR: [-0.11, 0.09, 0.2], toeR: 0, fore: wideCurl(62) }, low = { hip: [0, 0.53, -0.2], pitch: 4, foot: [0.11, 0.17, -0.62], toe: 58, footR: [-0.11, 0.09, 0.2], toeR: 0, fore: wideCurl(142) }
    return [[0, {}], [0.18, back], [0.44, low], [0.54, low], [0.8, back], [0.96, {}], [1, {}]]
  })(), { az: 62, secs: 5, reps: 10, swap: true }),
  E('airsquat', 'Squats', 'legs', 'sfe', 0, 'mats', {}, { foot: [0.18, 0.09, 0], knee: [0.4, 0, 1], ...arms(8, 6) }, rep({}, { hip: [0, 0.47, -0.22], pitch: 28, head: -16, ...arms(88, 2) }), { az: 56, reps: 20 }),
  E('jumpsquat', 'Jump Squats', 'legs', 'sfe', 0, 'mats', {}, { foot: [0.17, 0.09, 0], knee: [0.35, 0, 1], ...arms(4, 6) }, [
    [0, {}], [0.3, { hip: [0, 0.5, -0.22], pitch: 32, head: -16, up: dir(-46, 6), fore: dir(-28, 4) }], [0.38, { hip: [0, 0.5, -0.22], pitch: 32, head: -16, up: dir(-46, 6), fore: dir(-28, 4) }],
    [0.56, { hip: [0, 1.24, 0], foot: [0.12, 0.41, -0.04], toe: 55, ...arms(150, 8) }], [0.74, { hip: [0, 0.7, -0.14], pitch: 22, head: -10, ...arms(40, 6) }], [0.96, {}], [1, {}]], { az: 56, secs: 2.2, reps: 15 }),
  // Up off a short dip, knees to the chest at the top, and a soft landing.
  E('tuckjump', 'Tuck Jumps', 'legs', 'sfe', 0, 'mats', {}, { foot: [0.12, 0.09, 0], hand: [0.27, 0.95, 0.14], elbow: [0.5, 0, -1] }, (() => {
    const dip = { hip: [0, 0.66, -0.17], pitch: 30, head: -14, hand: [0.3, 0.84, -0.3], elbow: [0.4, 0.6, -0.6] }
    return [[0, {}], [0.2, dip], [0.26, dip], [0.4, { hip: [0, 1.14, 0], foot: [0.11, 0.3, -0.03], toe: 58, hand: [0.24, 1.52, 0.38] }], [0.53, { hip: [0, 1.34, -0.04], pitch: 14, foot: [0.1, 1.16, 0.2], toe: 30, knee: [0.1, 1, 1], hand: [0.2, 1.43, 0.4], elbow: [1, 0, -0.3] }],
      [0.67, { hip: [0, 1.06, 0], foot: [0.12, 0.22, 0], toe: 45, hand: [0.3, 1.1, 0.24] }], [0.78, { hip: [0, 0.68, -0.16], pitch: 26, head: -12, hand: [0.27, 0.86, 0.2] }], [0.96, {}], [1, {}]]
  })(), { az: 62, secs: 2.2, reps: 10 }),
  E('lungejump', 'Jumping Lunge Switches', 'legs', 'sfe', 0, 'mats', {}, {}, (() => {
    const low = (s) => { const f = [0.1, 0.09, 0.4], b = [0.1, 0.17, -0.42], m = (p) => [-p[0], p[1], p[2]], go = { up: dir(38, 6), fore: dir(132, 0) }, no = { up: dir(-42, 6), fore: dir(42, 4) }, [l, r] = s > 0 ? [no, go] : [go, no]
      return { hip: [0, 0.54, 0], pitch: 6, foot: s > 0 ? f : b, footR: m(s > 0 ? b : f), toe: s > 0 ? 0 : 55, toeR: s > 0 ? 55 : 0, up: l.up, fore: l.fore, upR: m(r.up), foreR: m(r.fore) } }
    const air = { hip: [0, 1.14, 0], foot: [0.1, 0.33, 0], footR: [-0.1, 0.33, 0], toe: 50, toeR: 50, up: dir(10, 14), fore: dir(96, 0), upR: dir(10, -14), foreR: dir(96, 0) }
    return [[0, low(1)], [0.1, low(1)], [0.27, air], [0.44, low(-1)], [0.6, low(-1)], [0.77, air], [0.94, low(1)], [1, low(1)]]
  })(), { az: 66, secs: 2.4, reps: 20 }),
  E('floorrow', 'Bent Dumbbell Row', 'back', 'sf', 1, 'mats', { db: 'z' }, { hip: [0, 0.85, -0.27], pitch: 68, head: -32, foot: [0.11, 0.09, -0.09], elbow: [0.3, 1, -0.9] }, rep({ hand: [0.27, 0.51, 0.14] }, { hand: [0.29, 0.84, -0.04] }), { az: 58 }),
  // ---- Floor
  // A plank on two dumbbells, feet wide so the hips stay level while one weight comes up beside the chest.
  E('renegade', 'Renegade Rows', 'back', 'sf', 1, 'mats', { db: 'z' }, onWeights, [[0, {}], [0.18, rowL], [0.27, rowL], [0.46, {}], [0.52, {}], [0.7, rowR], [0.79, rowR], [0.98, {}], [1, {}]], { az: 52, el: 18, secs: 3.6, reps: 10 }),
  E('renegadepush', 'Renegade Row + Pushup', 'back', 'sf', 1, 'mats', { db: 'z' }, onWeights, [[0, {}], [0.13, rowL], [0.19, rowL], [0.32, {}], [0.45, rowR], [0.51, rowR], [0.64, {}], [0.68, {}], [0.81, { ...board(0.24), foot: onWeights.foot }], [0.86, { ...board(0.24), foot: onWeights.foot }], [0.98, {}], [1, {}]], { az: 52, el: 18, secs: 5, reps: 10 }),
  E('pushups', 'Pushups', 'chest', 'sfe', 0, 'mats', {}, plankTop, rep({}, plankLow), { az: 66, el: 16, reps: 20, secs: 1.8, type: 'Normal' }),
  E('incpush', 'Incline Pushups', 'chest', 'sf', 0, 'dips', { cross: true }, { head: -15, elbow: [1, 0.3, -0.7], hand: [0.24, 0.5, 0.03] }, rep(board(0.985, -0.97), board(0.68, -0.97)), { az: 68, reps: 15 , of: 'pushups', type: 'Incline' }),
  E('pushclose', 'Close Pushups', 'triceps', 'sfe', 0, 'mats', {}, { ...plankTop, hand: [0.13, 0.06, 0.02], elbow: [0.15, 0.3, -1] }, rep({}, { ...plankLow, hand: [0.13, 0.06, 0.02], elbow: [0.15, 0.3, -1] }), { az: 40, el: 20, reps: 15, secs: 1.8, of: 'pushups', type: 'Close' }),
  E('pushdiamond', 'Diamond Pushups', 'triceps', 'sfe', 0, 'mats', {}, { ...plankTop, hand: [0.045, 0.06, 0.02], elbow: [0.8, 0.3, -0.8] }, rep({}, { ...plankLow, hand: [0.045, 0.06, 0.04], elbow: [0.8, 0.3, -0.8] }), { az: 40, el: 20, reps: 15, secs: 1.8, of: 'pushups', type: 'Diamond' }),
  E('pushcommando', 'Commando Pushups', 'triceps', 'sfe', 0, 'mats', {}, forearm, (() => { const half = board(0.46, -1.24), top = { ...board(0.565, -1.24), elbow: [0.5, 0.2, -0.9] }, h = [0.2, 0.06, 0.05]
    return [[0, {}], [0.2, { ...half, hand: h, elbow: [0.5, 0.2, -0.9] }], [0.4, { ...top, hand: h }], [0.55, { ...top, hand: h }], [0.75, { ...half, handR: [-0.2, 0.06, 0.05], elbowR: [-0.5, 0.2, -0.9] }], [0.95, {}], [1, {}]] })(), { az: 50, el: 18, reps: 12, secs: 2.8, of: 'pushups', type: 'Commando' }),
  E('pushwide', 'Wide Pushups', 'chest', 'sfe', 0, 'mats', {}, { ...plankTop, ...board(0.52), hand: [0.42, 0.06, 0.02], elbow: [1, 0.4, -0.2] }, rep({}, { ...plankLow, hand: [0.42, 0.06, 0.02], elbow: [1, 0.4, -0.2] }), { az: 40, el: 20, reps: 15, secs: 1.8, of: 'pushups', type: 'Wide' }),
  E('vups', 'V-Ups', 'core', 'sf', 0, 'mats', {}, vA, rep({}, vB), { az: 72, reps: 15 }),
  E('hollow', 'Hollow Hold + Superman', 'core', 'sf', 0, 'mats', {}, supine, (() => {
    const up = (k) => ({ pitch: -78 + k, bend: 14, ...arms(258 - k, 3), ...legs(102 + k) }), over = (k) => ({ roll: 180, pitch: -100 - k, bend: -14, ...arms(284 + k, 3), ...legs(80 - k), head: -10 })
    return [[0, up(0)], [0.32, up(2)], [0.48, over(0)], [0.82, over(2)], [1, { ...up(0), roll: 360 }]] })(), { az: 68, el: 18, secs: 5, reps: 30, timed: true }),
  E('wiper', 'Windshield Wiper', 'core', 'sf', 0, 'mats', {}, { ...supine, hand: [0.66, 0.07, -0.42] }, (() => {
    const both = (a, b = a) => ({ thigh: a, shin: a, thighR: b, shinR: b }), l = both([0.88, 0.36, 0.12], [0.8, 0.56, 0.12]), r = both([-0.8, 0.56, 0.12], [-0.88, 0.36, 0.12]), mid = both([0, 1, 0.08])
    return [[0, l], [0.25, mid], [0.5, r], [0.75, mid], [1, l]] })(), { az: 28, el: 26, secs: 3, reps: 16 }),
  E('situps', 'Sit-ups', 'core', 'sf', 0, 'mats', {}, situpA, rep({}, situpB), { az: 72, reps: 20 }),
  E('butterfly', 'Butterfly Sit-ups', 'core', 'sf', 0, 'mats', {}, { ...supine, foot: [0.05, 0.08, 0.5], knee: [1, 0.12, 0], toe: 0, sole: 62 }, (() => { const down = arms(264, 6), over = { pitch: -44, bend: 18, ...arms(170, 4) }, touch = { pitch: 6, bend: 34, ...arms(62, -8) }; return [[0, down], [0.24, over], [0.44, touch], [0.54, touch], [0.74, over], [0.96, down], [1, down]] })(), { az: 48, el: 18, secs: 2.8, reps: 20 }),
  E('kneein', 'Knee-in Crunch', 'core', 'sf', 0, 'mats', {}, kneeA, rep({}, kneeB), { az: 70, reps: 20, secs: 1.8 }),
  E('twist', 'Russian Twist', 'core', 'sf', 1, 'mats', { plate: 'one' }, supine, [[0, twist(1)], [0.25, twistMid], [0.5, twist(-1)], [0.75, twistMid], [1, twist(1)]], { az: 34, el: 16, reps: 20 }),
  E('legraise', 'Leg Raises', 'core', 'sf', 0, 'mats', {}, supine, rep(legs(95), legs(176)), { az: 72, reps: 15 }),
  // Legs straight up and still; only the shoulders and upper back come off the floor.
  E('toetouch', 'Toe Touches', 'core', 'sf', 0, 'mats', {}, { ...supine, ...legs(179), ankle: 8 }, rep(arms(188, 2), { pitch: -80, bend: 52, head: 4, ...arms(153, -6) }), { az: 72, reps: 20, secs: 2 }),
  E('flutter', 'Flutter Kicks', 'core', 'sf', 0, 'mats', {}, { ...supine, pitch: -86, bend: 12 }, [[0, { ...legs(98), thighR: dir(120), shinR: dir(120) }], [0.5, { ...legs(120), thighR: dir(98), shinR: dir(98) }], [1, { ...legs(98), thighR: dir(120), shinR: dir(120) }]], { az: 66, el: 14, secs: 0.8, reps: 40 }),
  E('scissor', 'Scissor Kicks', 'core', 'sf', 0, 'mats', {}, { ...supine, pitch: -86, bend: 12 }, (() => {
    const wide = { ...legs(118, 24) }, over = (s) => { const a = dir(s > 0 ? 125 : 114, -16), b = dir(s > 0 ? 114 : 125, 16); return { thigh: a, shin: a, thighR: b, shinR: b } }
    return [[0, wide], [0.25, over(1)], [0.5, wide], [0.75, over(-1)], [1, wide]] })(), { az: 38, el: 26, secs: 1.6, reps: 30 }),
  E('candlestick', 'Candlesticks', 'core', 'sf', 0, 'mats', {}, { ...supine, sh: [0, 0.135, -0.43], hand: [0.27, 0.06, 0.06] }, [[0, legs(95)], [0.26, { pitch: -92, ...legs(170) }], [0.44, { pitch: -168, bend: 66, ...legs(181) }], [0.56, { pitch: -168, bend: 66, ...legs(181) }], [0.74, { pitch: -92, ...legs(170) }], [0.96, legs(95)], [1, legs(95)]], { az: 72, el: 10, secs: 3.4, reps: 12 }),
  E('plank', 'Plank', 'core', 'sf', 0, 'mats', {}, forearm, hold({}, board(0.342, -1.24)), { az: 66, el: 16, reps: 60, timed: true }),
  E('sideplank', 'Side Plank', 'core', 'sf', 0, 'mats', {}, sidePlank(), hold({}, sidePlank(0.385)), { az: 14, el: 14, reps: 30, timed: true, swap: true, secs: 5 }),
  E('sidehip', 'Side Plank Hip Raises', 'core', 'sf', 0, 'mats', {}, sidePlank(), rep(sidePlank(0.42), sidePlank(0.18)), { az: 14, el: 14, reps: 12, swap: true, secs: 4.8 }),
  // The top arm reaches for the ceiling, then threads through under the chest while the hips stay up.
  E('siderotate', 'Side Plank Rotation', 'core', 'sf', 0, 'mats', {}, sidePlank(), (() => {
    const up = sidePlank(0.39, { handR: [0.5, 1.14, -0.04], elbowR: [1, 0, -0.3], twist: -6 }), out = sidePlank(0.4, { handR: [0.42, 0.55, 0.58], elbowR: [0.4, 0.6, 0.5], twist: 30, head: 6 }), under = sidePlank(0.41, { handR: [0.3, 0.17, -0.12], elbowR: [0.3, 0.3, 1], twist: 66, head: 14 })
    return [[0, up], [0.26, out], [0.44, under], [0.54, under], [0.72, out], [0.95, up], [1, up]]
  })(), { az: 20, el: 14, reps: 10, swap: true, secs: 6 }),
  E('sideleg', 'Side Plank Leg Raises', 'core', 'sf', 0, 'mats', {}, sidePlank(), (() => {
    const leg = (a) => { const p = [-Math.cos(a * R), Math.sin(a * R), 0]; return sidePlank(0.39, { thighR: p, shinR: p, ankle: 0 }) }
    return rep(leg(-13), leg(27))
  })(), { az: 14, el: 14, reps: 12, swap: true, secs: 4.4 }),
  // Top elbow and top knee meet over the waist.
  E('sidecrunch', 'Side Plank Crunch', 'core', 'sf', 0, 'mats', {}, sidePlank(), rep(
    sidePlank(0.39, { upR: [0.25, 0.96, 0.05], foreR: [0.8, -0.58, -0.05], thighR: [-0.97, -0.22, 0], shinR: [-0.97, -0.22, 0], ankle: 5 }),
    sidePlank(0.4, { upR: [-0.8, 0.12, 0.58], foreR: [0.78, 0.45, 0.42], thighR: [0.36, 0.42, 0.83], shinR: [-0.72, -0.52, 0.45], ankle: 15, twist: 10, head: 12 })), { az: 20, el: 14, reps: 12, swap: true, secs: 4.4 }),
  E('abwheel', 'Ab Wheel', 'core', 'sf', 0, 'mats', { wheel: true }, { foot: [0.1, 0.1, -0.66], toe: 85, knee: [0, -1, 0.6], elbow: [0.5, 0.2, -0.4], reach: 1 }, rep({ hip: [0, 0.5, -0.28], pitch: 74, head: 5, hand: [0.1, 0.12, 0.2] }, { hip: [0, 0.34, 0.06], pitch: 87, head: -10, hand: [0.1, 0.12, 0.93] }), { az: 72, reps: 12 }),
  E('bridge', 'Glute Bridge', 'legs', 'sf', 0, 'mats', {}, { ...supine, sh: [0, 0.135, -0.43], hand: [0.27, 0.06, 0.05], foot: [0.13, 0.09, 0.4], toe: 0 }, rep({}, { pitch: -131, bend: 22, head: 20 }), { az: 72, reps: 15 }),
  E('climbers', 'Mountain Climbers', 'cardio', 'sf', 0, 'mats', {}, plankTop, (() => { const back = plankTop.foot, a = { footR: [-0.09, 0.19, -0.5], toeR: 50, kneeR: [0, -0.4, 1] }, b = { foot: [0.09, 0.19, -0.5], toe: 50, knee: [0, -0.4, 1], footR: [-back[0], back[1], back[2]], toeR: 72, kneeR: [0, -1, 0.2] }; return [[0, a], [0.5, b], [1, a]] })(), { az: 62, el: 16, secs: 1, reps: 30 }),
  E('burpees', 'Burpees', 'cardio', 'f', 0, 'mats', {}, {}, (() => {
    const hands = { hand: [0.23, 0.06, 0.24], elbow: [1, 0, -0.5] }, crouch = { hip: [0, 0.47, -0.26], pitch: 80, head: -34, ...hands, knee: [0.4, 0, 1] }, top = { ...plankTop, ...board(0.565, -0.98), ...hands }, low = { ...top, ...board(0.2, -0.98) }
    return [[0, {}], [0.18, crouch], [0.32, top], [0.43, low], [0.54, top], [0.68, crouch], [0.84, { hip: [0, 1.18, 0], hand: [0.22, 2.09, 0.05], elbow: [1, 0, 0], foot: [0.11, 0.35, -0.04], toe: 50 }], [1, {}]] })(), { az: 58, secs: 3, reps: 12 }),
  E('jumprope', 'Jump Rope', 'cardio', 'f', 0, 'mats', { rope: true }, { hand: [0.34, 0.98, 0.12], elbow: [0.1, -0.4, -1] }, [[0, { hip: [0, 0.91, 0], toe: 8, foot: [0.09, 0.1, 0] }], [0.5, { hip: [0, 1.0, 0], hand: [0.34, 1.03, 0.12], foot: [0.09, 0.19, -0.02], toe: 32 }], [1, { hip: [0, 0.91, 0], toe: 8, foot: [0.09, 0.1, 0] }]], { az: 38, secs: 0.75, reps: 60, timed: true }),
  E('jacks', 'Jumping Jacks', 'cardio', 'f', 0, 'mats', {}, {}, (() => { const a = { up: [0.16, -1, 0.02], fore: [0.1, -1, 0.06], foot: [0.08, 0.09, 0] }, m = { hip: [0, 1.0, 0], up: [1, 0, 0.05], fore: [1, 0.1, 0.05], foot: [0.24, 0.2, 0], toe: 30 }, b = { hip: [0, 0.88, 0], up: [0.3, 1, 0.03], fore: [-0.02, 1, 0.03], foot: [0.36, 0.09, 0] }; return [[0, a], [0.25, m], [0.5, b], [0.75, m], [1, a]] })(), { az: 20, secs: 1.1, reps: 40 }),
  E('highknees', 'High Knees', 'cardio', 'f', 0, 'mats', {}, { up: dir(16, 3), fore: dir(82, -4), ankle: 25 }, kneesUp, { az: 58, secs: 0.9, reps: 40, timed: true }),
  E('situpladder', 'Sit-up Ladder', 'core', 'sf', 0, 'mats', {}, supine, 'situps,vups,situps,kneein,situps,twist', { az: 68, el: 16, secs: 9, reps: 40 }),
  // ---- Ceiling bar
  E('pullups', 'Pull-ups', 'back', 'mse', 0, 'pullbar', { hang: true }, hang, rep({}, pulled), { az: 28, el: 4, reps: 10 }),
  E('chinups', 'Chin-ups', 'back', 'sfe', 0, 'pullbar', { hang: true }, { ...hang, hand: [0.17, 2.14, 0], elbow: [0.15, -0.5, 1] }, rep({}, { ...pulled, hand: [0.17, 2.14, 0], elbow: [0.15, -0.5, 1] }), { az: 40, el: 4, reps: 10 }),
  E('hangknee', 'Hanging Knee Raise', 'core', 'sf', 0, 'pullbar', { hang: true }, { ...hang, hip: [0, 1.21, 0], pitch: 0, shin: dir(-8) }, rep({}, { hip: [0, 1.24, 0.1], pitch: -22, bend: 16, thigh: dir(112), shin: dir(8), ankle: 15 }), { az: 58, el: 4, reps: 12 }),
  // ---- Stairs
  E('calf', 'Calf Raise', 'legs', 'sf', 1, 'stairs', { step: 0.2, plate: 'two' }, arms(3, 11), rep({ hip: [0, 1.11, -0.03], foot: [0.1, 0.265, -0.08], toe: -16 }, { hip: [0, 1.23, 0.01], foot: [0.1, 0.385, -0.02], toe: 42 }), { az: 66, secs: 1.8 }),
  E('stepup', 'Plate Step-ups', 'legs', 'sf', 1, 'stairs', { step: 0.2, raiser: 0.16, plate: 'two' }, { hip: [0, 0.93, -0.35], foot: [0.11, 0.09, -0.36], ...arms(3, 11) }, steps(0.36), { az: 62, secs: 3.6 }),
  E('stairrun', 'Stair Sprints', 'cardio', 'f', 0, 'stairs', { step: 0.2, stairs: true }, {}, climb, { az: 60, secs: 1, reps: 10 }),
  // Curl up the rack and back down again: a little heavier each set, then lighter.
  E('stairway', 'Stairway to Hell', 'biceps', 'sf', 1, 'mats', { db: 'c', rack: true }, wide, 'curl1,curl1,curl1,curl1', { az: 40, secs: 6.4, ladder: 7 }),
  E('wallsit', 'Wall Sit', 'legs', 'sf', 0, 'wall', { wall: true }, { hip: [0, 0.5, 0.15], foot: [0.13, 0.09, 0.57], hand: [0.17, 0.62, 0.42], elbow: [0.6, -0.3, -0.6] }, hold({}, { hip: [0, 0.485, 0.15], head: 6 }), { az: 58, reps: 45, timed: true }),
]

const CURL = { base: { ...TALL, ...wide }, keys: rep({ fore: dir(8, 22) }, { fore: dir(140, 8) }) }
export const BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]))
export const GROUPS = {
  chest: { name: 'Chest', color: '#f4431f' }, back: { name: 'Back', color: '#18a0ff' }, shoulders: { name: 'Shoulders', color: '#ff8a1f' }, biceps: { name: 'Biceps', color: '#8b5cf0' },
  triceps: { name: 'Triceps', color: '#ec4b8f' }, legs: { name: 'Legs', color: '#ffb81f' }, core: { name: 'Core', color: '#1fb8a6' }, cardio: { name: 'Cardio', color: '#3f9b3a' },
}
/** The kinds of a move you can choose between, such as normal or diamond pushups. */
export const typesOf = (id) => { const root = BY_ID[id].of ?? id, all = EXERCISES.filter((e) => e.id === root || e.of === root); return all.length > 1 ? all : [] }

export const MUSCLES = { chest: 'chest', shoulders: 'shoulders', rear: 'rear delts', biceps: 'biceps', triceps: 'triceps', forearms: 'forearms', abs: 'abs', obliques: 'obliques', lats: 'lats', traps: 'traps', lower: 'lower back', glutes: 'glutes', quads: 'quads', hams: 'hamstrings', calves: 'calves' }
const TRAINS = {
  '~full-body': 'quads,abs,chest,glutes|shoulders,triceps,hams,calves,obliques', '~upper-body': 'chest,shoulders,triceps|biceps,lats,abs,traps', '~lower-body': 'quads,glutes,hams,calves|abs', '~abs': 'abs,obliques|lower,quads',
  bench: 'chest|triceps,shoulders', incline: 'chest,shoulders|triceps', shoulder: 'shoulders|triceps,traps', squat: 'quads,glutes|abs,lower,hams', backsquat: 'quads,glutes|hams,lower', deadlift: 'glutes,hams,lower|quads,traps,lats,forearms', row: 'lats,traps|rear,biceps,lower', rdl: 'hams,glutes|lower,forearms', rdlwide: 'glutes,hams|lower,quads',
  latpull: 'lats|biceps,rear', triceppd: 'triceps|forearms', cabletri: 'triceps|abs', uprow: 'shoulders,traps|biceps', cablerow: 'lats,traps|biceps,rear', cablefly: 'chest|shoulders', flylow: 'chest,shoulders|biceps', flyhigh: 'chest|shoulders,triceps', facepull: 'rear,traps|shoulders,biceps', cablecurl: 'biceps|forearms',
  dbbench: 'chest|triceps,shoulders', dbfly: 'chest|shoulders', arnold: 'shoulders|triceps', preacher: 'biceps|forearms', dips: 'triceps|chest,shoulders', incpush: 'chest|triceps,shoulders',
  lateral: 'shoulders|traps', front: 'shoulders|chest', tricepext: 'triceps|', curl: 'biceps|forearms', hammer: 'biceps,forearms|', goblet: 'quads,glutes|abs', swing: 'glutes,hams|lower,shoulders,abs', lunge: 'quads,glutes|hams,calves', floorrow: 'lats,traps|rear,biceps',
  pushups: 'chest|triceps,shoulders,abs', pushclose: 'triceps,chest|shoulders', pushdiamond: 'triceps|chest,shoulders', pushcommando: 'triceps,abs|chest,shoulders', pushwide: 'chest|shoulders,triceps', vups: 'abs|quads', hollow: 'abs,lower|glutes,quads', wiper: 'obliques,abs|', situps: 'abs|obliques,quads', kneein: 'abs|quads', twist: 'obliques,abs|quads', legraise: 'abs|quads,obliques', plank: 'abs|shoulders,obliques', abwheel: 'abs|lats,shoulders', bridge: 'glutes|hams,lower',
  curl21: 'biceps|forearms', curlone: 'biceps|forearms', cablefront: 'shoulders|chest', cablelat: 'shoulders|traps', punch: 'chest,shoulders|triceps,obliques,abs', cablekick: 'glutes|obliques', cableext: 'quads|abs',
  airsquat: 'quads,glutes|hams,abs', lungecurl: 'quads,glutes,biceps|hams,calves,forearms', tuckjump: 'quads,glutes,calves|hams,abs', renegade: 'lats,obliques,abs|traps,rear,biceps,shoulders', renegadepush: 'chest,lats,abs|triceps,shoulders,obliques,traps,biceps', toetouch: 'abs|obliques',
  sideplank: 'obliques|abs,glutes,shoulders', sidehip: 'obliques|glutes,abs,shoulders', siderotate: 'obliques|shoulders,lats,abs,glutes', sideleg: 'obliques,glutes|abs,shoulders', sidecrunch: 'obliques,abs|glutes,shoulders,quads',
  benchcrunch: 'abs|obliques,lats', benchsquat: 'quads,glutes|hams,abs', splitsquat: 'quads,glutes|hams,calves', jumpsquat: 'quads,glutes|hams,calves', lungejump: 'quads,glutes|hams,calves', butterfly: 'abs|obliques', flutter: 'abs|quads,obliques', scissor: 'abs|obliques,quads', candlestick: 'abs|obliques,quads',
  climbers: 'abs,quads|shoulders,obliques', burpees: 'quads,chest|shoulders,abs,calves', jumprope: 'calves|quads,shoulders,forearms', jacks: 'calves,shoulders|quads,glutes', highknees: 'quads,abs|calves,hams', situpladder: 'abs,obliques|quads', pullups: 'lats|biceps,rear,traps', chinups: 'lats,biceps|rear,traps', hangknee: 'abs|obliques,quads,forearms',
  calf: 'calves|', stepup: 'quads,glutes|hams,calves', stairrun: 'quads,calves|glutes', stairway: 'biceps|forearms', wallsit: 'quads|glutes,calves',
}
/** [main muscles, helping muscles] */
export const muscles = (id) => (TRAINS[id] ?? TRAINS[BY_ID[id].back]).split('|').map((x) => x.split(',').filter(Boolean))

// straight: with several picks, all sets of one come before the next. Otherwise they alternate.
export const SECTIONS = [
  { id: 'main', name: 'Main Set', key: 'm', straight: true, sets: 4 },
  { id: 'second', name: 'Second Set', key: 'e', straight: true, sets: 4 },
  { id: 'super', name: 'Superset', key: 's', sets: 4 },
  { id: 'finisher', name: 'Finisher', key: 'f', sets: 3 },
]
/** Any section by id. Added ones are called extra1, extra2 and so on. */
export const sectionOf = (id) => SECTIONS.find((s) => s.id === id) ?? (/^extra[1-9]$/.test(id) ? { id, name: `Extra ${id.slice(5)}`, key: 'x', straight: true, sets: 4 } : undefined)

const flipped = new WeakMap()
/** The same move with left and right traded. */
function otherSide(ex) {
  if (!flipped.has(ex)) {
    const m = (p) => p && [-p[0], p[1], p[2]]
    const flip = (k) => {
      const p = { ...STAND, ...ex.base, ...k }, o = { ...p, twist: -(p.twist ?? 0) }
      for (const f of ['hand', 'elbow', 'foot', 'knee', 'up', 'fore', 'thigh', 'shin']) if (p[f] !== undefined || p[f + 'R'] !== undefined) { o[f] = p[f + 'R'] === undefined ? p[f] : m(p[f + 'R']); o[f + 'R'] = m(p[f]) }
      o.toe = p.toeR ?? p.toe ?? 0; o.toeR = p.toe ?? 0
      if (p.hip) o.hip = m(p.hip)
      if (p.lean) o.lean = -p.lean
      return o
    }
    flipped.set(ex, { base: {}, keys: ex.keys.map(([t, k]) => [t, flip(k)]) })
  }
  return flipped.get(ex)
}

/**
 * One cable never moves, so the lifter does. Where they stand at time t, measured from where they start: { x, z, turn }.
 * near: a small step across, so the other arm lines up. side: a turn on the spot, past the column, so the other side faces out.
 */
export function stance(ex, t) {
  const c = ex.gear.cable
  if (!ex.swap || !['near', 'side'].includes(c?.alt)) return { x: 0, z: 0, turn: 0 }
  const s = (t + 0.04) % 1, k = s < 0.08 ? 1 - s / 0.08 : s < 0.5 ? 0 : s < 0.58 ? (s - 0.5) / 0.08 : 1
  return c.alt === 'near' ? { x: 2 * c.x * k, z: 0, turn: 0 } : { x: 0, z: 2 * c.z * k, turn: -Math.PI * k }
}
/** Puts a lifter, with whatever they hold, where they stand at time t. at is where the exercise is done. */
export function settle(group, at, ex, t) {
  const s = stance(ex, t), sin = Math.sin(at.turn), cos = Math.cos(at.turn)
  group.position.set(at.x + s.x * cos + s.z * sin, 0, at.z - s.x * sin + s.z * cos); group.rotation.y = at.turn + s.turn
}

/** What to show at time t (0 to 1): the exercise whose keys apply, and its own time. */
export function clipAt(ex, t) {
  if (ex.swap) return t < 0.5 ? [ex, t * 2] : [otherSide(ex), t * 2 - 1]
  if (typeof ex.keys !== 'string') return [ex, t]
  const list = ex.keys.split(','), i = Math.min(list.length - 1, Math.floor(t * list.length))
  return [list[i] === 'curl1' ? CURL : BY_ID[list[i]], t * list.length - i]
}
