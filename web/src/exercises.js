// Every exercise: what it is, where it happens, and how the lifter moves.
// Poses are in metres with the lifter facing +z. Left side values are mirrored unless an ...R value is given.
// seed: a starting 12-rep weight in lb for someone who benches 145 for 12. 0 means bodyweight.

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
    pose: { hip: [0, 0.42 + 0.11 * c + 0.08 * s, hz + 0.11 * s - 0.08 * c], pitch: -(90 - angle), foot: [0.24, 0.09, hz + 0.36], knee: [0.35, 1, 0.5], elbow: [1, -0.5, 0.25] },
  }
}
const flatB = onBench(0, -0.03), incB = onBench(40, -0.1), upB = onBench(78, -0.17)
const plankTop = { hip: [0, 0.42, -0.435], pitch: 71, head: -20, hand: [0.24, 0.06, 0.02], elbow: [1, 0.3, -0.6], foot: [0.08, 0.15, -1.21], toe: 72, knee: [0, -1, 0.2] }
const plankLow = { ...plankTop, hip: [0, 0.23, -0.43], pitch: 83, foot: [0.08, 0.14, -1.24] }
const supine = { hip: [0, 0.13, 0], pitch: -89, hand: [0.24, 0.07, -0.1], elbow: [1, 0, 0], foot: [0.09, 0.1, 0.82], toe: -70, knee: [0.1, 1, 0.1] }
const situpA = { hip: [0, 0.13, 0], pitch: -87, hand: [0.13, 0.27, -0.6], elbow: [1, 0.2, 0.1], foot: [0.13, 0.09, 0.5], knee: [0.1, 1, 0] }
const situpB = { ...situpA, pitch: -18, bend: 28, hand: [0.13, 0.76, 0.07], elbow: [1, 0, 0.5] }
const hang = { hip: [0, 1.19, 0], hand: [0.3, 2.14, 0], elbow: [1, 0, -0.1], foot: [0.09, 0.42, -0.14], toe: 40 }
const pulled = { ...hang, hip: [0, 1.56, -0.13], pitch: -6, head: -12, foot: [0.09, 0.84, -0.32] }
const vA = { ...supine, hand: [0.1, 0.16, -0.95], foot: [0.06, 0.16, 0.82] }
const vB = { ...supine, pitch: -34, bend: 22, hand: [0.1, 0.78, 0.2], foot: [0.06, 0.78, 0.48], toe: -110 }
const kneeA = { ...supine, pitch: -52, hand: [0.27, 0.06, -0.36], elbow: [0.4, 0, -1], foot: [0.07, 0.24, 0.8] }
const kneeB = { ...kneeA, pitch: -34, bend: 15, foot: [0.07, 0.36, 0.34], toe: -30 }
const twist = (k) => ({ ...supine, pitch: -40, bend: 14, twist: 42 * k, hand: [k > 0 ? 0.42 : -0.24, 0.36, k > 0 ? 0.06 : 0.12], handR: [k > 0 ? 0.24 : -0.42, 0.36, k > 0 ? 0.12 : 0.06], foot: [0.06, 0.26, 0.55], toe: -35 })
const wall = { hip: [0, 0.9, 0] }
const steps = (h) => [
  [0, {}],
  [0.16, { hip: [0.04, 0.92, -0.26], foot: [0.12, h + 0.17, -0.08], toe: 5 }],
  [0.26, { hip: [0.06, 0.92, -0.2], pitch: 10, foot: [0.12, h + 0.09, 0.14] }],
  [0.46, { hip: [0.02, h + 0.88, 0.1], pitch: 4, foot: [0.12, h + 0.09, 0.14], footR: [-0.12, h + 0.13, 0.12] }],
  [0.54, { hip: [0, h + 0.9, 0.12], foot: [0.12, h + 0.09, 0.14], footR: [-0.12, h + 0.09, 0.14] }],
  [0.76, { hip: [0.06, 0.94, -0.18], pitch: 10, foot: [0.12, h + 0.09, 0.14], footR: [-0.12, 0.1, -0.34] }],
  [0.88, { hip: [0, 0.91, -0.26], foot: [0.12, h + 0.12, -0.12] }],
  [1, {}],
]
const climb = (() => {
  const a = { hip: [0, 0.92, 0.02], pitch: 14, foot: [0.1, 0.52, 0.22], footR: [-0.1, 0.09, -0.12], toeR: 25, hand: [0.24, 1.0, -0.22], handR: [-0.2, 1.2, 0.3], elbow: [0.4, 0, -1] }
  const b = { ...a, foot: [0.1, 0.09, -0.12], footR: [-0.1, 0.52, 0.22], toe: 25, toeR: 0, hand: [0.2, 1.2, 0.3], handR: [-0.24, 1.0, -0.22] }
  const mid = { ...a, hip: [0, 0.97, 0.02], foot: [0.1, 0.27, 0.05], footR: [-0.1, 0.27, 0.05], toe: 5, toeR: 5, hand: [0.24, 1.05, 0.05], handR: [-0.24, 1.05, 0.05] }
  return [[0, a], [0.25, mid], [0.5, b], [0.75, mid], [1, a]]
})()

const E = (id, name, group, cats, seed, station, gear, base, keys, extra = {}) => ({ id, name, group, cats, seed, station, gear, base, keys, secs: 2.2, az: 40, el: 12, ...extra })
const sm = (hands) => ({ bar: 'smith', ...hands })

export const EXERCISES = [
  // ---- Smith machine
  E('bench', 'Bench Press', 'push', 'mse', 145, 'smith', { ...flatB.gear, bar: 'smith' }, flatB.pose, rep({ hand: [0.3, 1.02, 0] }, { hand: [0.36, 0.71, 0] }), { az: 62, el: 20 }),
  E('incline', 'Incline Bench', 'push', 'mse', 120, 'smith', { ...incB.gear, bar: 'smith' }, incB.pose, rep({ hand: [0.28, 1.3, 0.02] }, { hand: [0.36, 0.99, 0.02] }), { az: 62, el: 12 }),
  E('shoulder', 'Shoulder Press', 'push', 'mse', 95, 'smith', { ...upB.gear, bar: 'smith' }, upB.pose, rep({ hand: [0.33, 1.06, 0.02], elbow: [0.8, -1, 0.3] }, { hand: [0.27, 1.42, 0.02], elbow: [1, 0, 0.3] }), { az: 48 }),
  E('squat', 'Front Squat', 'legs', 'me', 135, 'smith', { bar: 'smith' }, { foot: [0.18, 0.09, -0.06], knee: [0.35, 0, 1], elbow: [0.25, -0.35, 1] }, rep({ hip: [0, 0.89, -0.12], hand: [0.17, 1.37, 0.03] }, { hip: [0, 0.47, -0.32], pitch: 24, head: -14, hand: [0.17, 0.92, 0.03] }), { az: 58 }),
  E('deadlift', 'Deadlift', 'pull', 'me', 185, 'smith', { bar: 'smith' }, { foot: [0.12, 0.09, -0.1], elbow: [0.4, 0, -1] }, rep({ hip: [0, 0.89, -0.1], hand: [0.21, 0.87, 0.04] }, { hip: [0, 0.56, -0.38], pitch: 52, bend: 6, head: -30, hand: [0.21, 0.36, 0.04] }), { az: 62 }),
  E('row', 'Barbell Row', 'pull', 'mse', 115, 'smith', { bar: 'smith' }, { hip: [0, 0.8, -0.3], pitch: 60, head: -30, foot: [0.14, 0.09, -0.12], elbow: [0.5, 0.6, -1] }, rep({ hand: [0.24, 0.53, 0.05] }, { hand: [0.26, 0.84, 0.02] }), { az: 58 }),
  E('rdl', 'Romanian Deadlift', 'legs', 'mse', 135, 'smith', { bar: 'smith' }, { foot: [0.12, 0.09, -0.08], elbow: [0.4, 0, -1] }, rep({ hip: [0, 0.89, -0.1], hand: [0.21, 0.87, 0.04] }, { hip: [0, 0.8, -0.38], pitch: 66, head: -30, hand: [0.21, 0.5, 0.04] }), { az: 70 }),
  // ---- Cables
  E('latpull', 'Lat Pulldown', 'pull', 'mse', 120, 'cable', { bench: { angle: 0, z: 0.3 }, bar: 'wide', cable: { x: 0.62, y: 2.0, z: 0.5 } }, { hip: [0, 0.53, 0], pitch: -10, head: -8, foot: [0.2, 0.09, 0.36], knee: [0.3, 1, 0.5], elbow: [0.8, -1, -0.2] }, rep({ hand: [0.4, 1.42, 0.12] }, { hand: [0.4, 1.02, 0.14] }), { az: 140 }),
  E('triceppd', 'Tricep Pulldown', 'push', 'sf', 50, 'cable', { bar: 'short', cable: { x: 0.1, y: 2.0, z: 0.6 } }, { pitch: 12, elbow: [0.3, -0.2, -1] }, rep({ hand: [0.1, 1.18, 0.33] }, { hand: [0.12, 0.84, 0.24] }), { az: 65 }),
  E('uprow', 'Upright Cable Row', 'pull', 'sf', 60, 'cable', { bar: 'short', cable: { x: 0.1, y: 0.2, z: 0.6 } }, { elbow: [1, 0.6, 0] }, rep({ hand: [0.12, 0.86, 0.17] }, { hand: [0.12, 1.26, 0.18] }), { az: 35 }),
  E('cablerow', 'Single Cable Row', 'pull', 'sf', 50, 'cable', { cable: { x: 0.12, y: 1.05, z: 1.1, one: true }, handle: true }, { hip: [0, 0.84, 0], pitch: 14, foot: [0.13, 0.1, -0.24], toe: 12, footR: [-0.13, 0.09, 0.24], toeR: 0, handR: [-0.2, 0.92, 0.16], elbow: [0.4, -0.3, -1] }, rep({ hand: [0.14, 1.12, 0.56], twist: -8 }, { hand: [0.22, 1.04, 0.1], twist: 14 }), { az: 55 }),
  E('cablefly', 'Cable Fly', 'push', 'sf', 30, 'smith', { cable: { x: 0.7, y: 1.5, z: -0.02 }, handle: true }, { hip: [0, 0.87, 0.5], pitch: 12, foot: [0.13, 0.09, 0.62], footR: [-0.13, 0.1, 0.3], toeR: 10, elbow: [0.8, 0.2, -0.6] }, rep({ hand: [0.6, 1.25, 0.56] }, { hand: [0.06, 1.18, 1.0] }), { az: 32 }),
  E('facepull', 'Face Pull', 'pull', 'sf', 40, 'cable', { cable: { x: 0.06, y: 1.6, z: 1.0 }, handle: true }, { pitch: -4, elbow: [1, 0.35, 0], foot: [0.16, 0.09, 0] }, rep({ hand: [0.1, 1.44, 0.48] }, { hand: [0.24, 1.55, 0.14] }), { az: 60 }),
  E('cablecurl', 'Cable Curl', 'pull', 'sf', 50, 'cable', { bar: 'short', cable: { x: 0.1, y: 0.2, z: 0.6 } }, { elbow: [0.1, -0.3, -1] }, rep({ hand: [0.18, 0.88, 0.16] }, { hand: [0.17, 1.32, 0.25] }), { az: 60 }),
  // ---- Bench area
  E('dbbench', 'Dumbbell Bench', 'push', 'mse', 40, 'smith', { ...flatB.gear, db: 'x' }, flatB.pose, rep({ hand: [0.2, 1.02, 0] }, { hand: [0.38, 0.68, 0.03] }), { az: 58, el: 22 }),
  E('dbfly', 'Dumbbell Fly', 'push', 'sf', 20, 'smith', { ...flatB.gear, db: 'z' }, flatB.pose, rep({ hand: [0.1, 1.02, 0] }, { hand: [0.62, 0.62, 0.0] }), { az: 35, el: 24 }),
  E('arnold', 'Arnold Press', 'push', 'se', 30, 'smith', { ...upB.gear, db: 'x' }, upB.pose, [[0, { hand: [0.12, 1.12, 0.1], elbow: [0.2, -1, 0.5] }], [0.25, { hand: [0.42, 1.1, -0.05], elbow: [0.8, -1, 0] }], [0.48, { hand: [0.2, 1.46, -0.12] }], [0.56, { hand: [0.2, 1.46, -0.12] }], [0.78, { hand: [0.42, 1.1, -0.05], elbow: [0.8, -1, 0] }], [1, { hand: [0.12, 1.12, 0.1], elbow: [0.2, -1, 0.5] }]], { az: 38, secs: 2.8 }),
  E('preacher', 'Preacher Curl', 'pull', 'sf', 45, 'smith', { pad: true, bar: 'short' }, { hip: [0, 0.88, -0.12], pitch: 14, foot: [0.16, 0.09, -0.12], elbow: [0, -1, 0.6] }, rep({ hand: [0.15, 1.02, 0.42] }, { hand: [0.14, 1.4, 0.24] }), { az: 62 }),
  E('dips', 'Dips', 'push', 'sfe', 0, 'dips', { cross: true }, { foot: [0.1, 0.09, 0.98], toe: -20, knee: [0.1, 1, 0.3], elbow: [0.2, 0.2, -1] }, rep({ hip: [0, 0.55, 0.19], hand: [0.23, 0.5, 0] }, { hip: [0, 0.29, 0.25], hand: [0.23, 0.5, 0] }), { az: 58, reps: 15 }),
  E('incpush', 'Incline Pushups', 'push', 'sf', 0, 'dips', { cross: true }, { head: -15, elbow: [1, 0.3, -0.6], foot: [0.08, 0.14, -1.1], toe: 50 }, rep({ hip: [0, 0.68, -0.48], pitch: 50, hand: [0.24, 0.5, 0] }, { hip: [0, 0.47, -0.39], pitch: 64, hand: [0.24, 0.5, 0] }), { az: 68, reps: 15 }),
  // ---- Dumbbells on the mats
  E('lateral', 'Lateral Raise', 'push', 'sf', 15, 'mats', { db: 'z' }, { elbow: [0, 0.2, -1] }, rep({ hand: [0.25, 0.87, 0.06] }, { hand: [0.66, 1.36, 0.08] }), { az: 22 }),
  E('front', 'Front Raise', 'push', 'sf', 15, 'mats', { db: 'x' }, { elbow: [0.6, 0, -0.6] }, rep({ hand: [0.18, 0.88, 0.16] }, { hand: [0.17, 1.4, 0.5] }), { az: 62 }),
  E('tricepext', 'Overhead Tricep Press', 'push', 'sf', 30, 'mats', { db: 'y', one: true }, { elbow: [0.7, 0.4, 1] }, rep({ hand: [0.05, 1.86, -0.02] }, { hand: [0.05, 1.58, -0.27] }), { az: 72 }),
  E('curl', 'Bicep Full + Half Curl', 'pull', 'sf', 25, 'mats', { db: 'x' }, { elbow: [0.1, -0.3, -1] }, [[0, { hand: [0.22, 0.87, 0.08] }], [0.24, { hand: [0.2, 1.33, 0.2] }], [0.3, { hand: [0.2, 1.33, 0.2] }], [0.52, { hand: [0.22, 0.87, 0.08] }], [0.68, { hand: [0.21, 1.1, 0.3] }], [0.74, { hand: [0.21, 1.1, 0.3] }], [0.95, { hand: [0.22, 0.87, 0.08] }], [1, { hand: [0.22, 0.87, 0.08] }]], { az: 42, secs: 3.4 }),
  E('hammer', 'Hammer Curl', 'pull', 'sf', 25, 'mats', { db: 'z' }, { elbow: [0.1, -0.3, -1] }, [[0, { hand: [0.25, 0.87, 0.06], handR: [-0.23, 1.32, 0.2] }], [0.5, { hand: [0.23, 1.32, 0.2], handR: [-0.25, 0.87, 0.06] }], [1, { hand: [0.25, 0.87, 0.06], handR: [-0.23, 1.32, 0.2] }]], { az: 42 }),
  E('goblet', 'Goblet Squat', 'legs', 'sf', 35, 'mats', { kb: true }, { foot: [0.2, 0.09, 0], knee: [0.45, 0, 1], elbow: [0.4, -1, 0.1] }, rep({ hand: [0.07, 1.16, 0.22] }, { hip: [0, 0.42, -0.2], pitch: 22, head: -12, hand: [0.07, 0.73, 0.22] }), { az: 40 }),
  E('swing', 'Kettlebell Swing', 'legs', 'fse', 35, 'mats', { kb: true }, { foot: [0.2, 0.09, 0], elbow: [0.6, 0, -0.6] }, [[0, { hip: [0, 0.76, -0.24], pitch: 56, head: -30, hand: [0.05, 0.6, -0.08] }], [0.45, { hip: [0, 0.89, 0.04], pitch: -4, hand: [0.05, 1.32, 0.5] }], [0.52, { hip: [0, 0.89, 0.04], pitch: -4, hand: [0.05, 1.32, 0.5] }], [1, { hip: [0, 0.76, -0.24], pitch: 56, head: -30, hand: [0.05, 0.6, -0.08] }]], { az: 66, secs: 1.8 }),
  E('lunge', 'Dumbbell Lunge', 'legs', 'sfe', 25, 'mats', { db: 'z' }, { foot: [0.11, 0.09, 0.38], footR: [-0.11, 0.16, -0.42], toeR: 45, toe: 0 }, rep({ hip: [0, 0.82, 0], hand: [0.27, 0.8, 0] }, { hip: [0, 0.5, 0], hand: [0.27, 0.48, 0] }), { az: 68 }),
  E('floorrow', 'Bent Dumbbell Row', 'pull', 'sf', 35, 'mats', { db: 'z' }, { hip: [0, 0.8, -0.24], pitch: 62, head: -30, foot: [0.15, 0.09, -0.05], elbow: [0.35, 0.8, -1] }, rep({ hand: [0.2, 0.55, 0.16] }, { hand: [0.23, 0.86, -0.02] }), { az: 58 }),
  // ---- Floor
  E('pushups', 'Pushups', 'push', 'sfe', 0, 'mats', {}, plankTop, rep({}, plankLow), { az: 66, el: 16, reps: 20, secs: 1.8 }),
  E('vups', 'V-Ups', 'core', 'sf', 0, 'mats', {}, vA, rep({}, vB), { az: 72, reps: 15 }),
  E('hollow', 'Hollow Hold + Superman', 'core', 'sf', 0, 'mats', {}, supine, [
    [0, { pitch: -78, bend: 14, hand: [0.11, 0.36, -0.93], foot: [0.06, 0.34, 0.8], elbow: [1, 0, 0] }], [0.32, { pitch: -76, bend: 14, hand: [0.11, 0.38, -0.92], foot: [0.06, 0.36, 0.8] }],
    [0.48, { roll: 180, pitch: -100, bend: -14, hand: [0.13, -0.08, -0.92], foot: [0.08, -0.03, 0.82], head: -10 }], [0.82, { roll: 180, pitch: -102, bend: -14, hand: [0.13, -0.1, -0.92], foot: [0.08, -0.05, 0.82], head: -10 }],
    [1, { roll: 360, pitch: -78, bend: 14, hand: [0.11, 0.36, -0.93], foot: [0.06, 0.34, 0.8] }]], { az: 68, el: 18, secs: 5, reps: 30, timed: true }),
  E('wiper', 'Windshield Wiper', 'core', 'sf', 0, 'mats', {}, { ...supine, hand: [0.66, 0.07, -0.42] }, [[0, { foot: [0.72, 0.5, 0.12], footR: [0.62, 0.4, 0.14] }], [0.25, { foot: [0.06, 0.95, 0.12], toe: -100 }], [0.5, { foot: [-0.62, 0.4, 0.14], footR: [-0.72, 0.5, 0.12] }], [0.75, { foot: [0.06, 0.95, 0.12], toe: -100 }], [1, { foot: [0.72, 0.5, 0.12], footR: [0.62, 0.4, 0.14] }]], { az: 28, el: 26, secs: 3, reps: 16 }),
  E('situps', 'Sit-ups', 'core', 'sf', 0, 'mats', {}, situpA, rep({}, situpB), { az: 72, reps: 20 }),
  E('kneein', 'Knee-in Crunch', 'core', 'sf', 0, 'mats', {}, kneeA, rep({}, kneeB), { az: 70, reps: 20, secs: 1.8 }),
  E('twist', 'Russian Twist', 'core', 'sf', 25, 'mats', { plate: 'one' }, supine, [[0, twist(1)], [0.5, twist(-1)], [1, twist(1)]], { az: 34, el: 16, reps: 20 }),
  E('legraise', 'Leg Raises', 'core', 'sf', 0, 'mats', {}, supine, rep({ foot: [0.05, 0.2, 0.82] }, { foot: [0.05, 0.95, 0.12], toe: -100 }), { az: 72, reps: 15 }),
  E('plank', 'Plank', 'core', 'sf', 0, 'mats', {}, { hip: [0, 0.27, -0.43], pitch: 83, head: -20, hand: [0.12, 0.06, 0.24], elbow: [0.2, -1, -0.2], foot: [0.08, 0.14, -1.24], toe: 72, knee: [0, -1, 0.2] }, hold({}, { hip: [0, 0.295, -0.43], pitch: 85 }), { az: 66, el: 16, reps: 60, timed: true }),
  E('abwheel', 'Ab Wheel', 'core', 'sf', 0, 'mats', { wheel: true }, { foot: [0.1, 0.1, -0.66], toe: 85, knee: [0, -1, 0.6], elbow: [0.5, 0.2, -0.4] }, rep({ hip: [0, 0.5, -0.3], pitch: 68, head: 5, hand: [0.1, 0.12, 0.2] }, { hip: [0, 0.35, 0.05], pitch: 86, head: -10, hand: [0.1, 0.12, 0.98] }), { az: 72, reps: 12 }),
  E('bridge', 'Glute Bridge', 'legs', 'sf', 0, 'mats', {}, { ...supine, foot: [0.13, 0.09, 0.42], toe: 0 }, rep({}, { hip: [0, 0.4, -0.08], pitch: -126, head: 28 }), { az: 72, reps: 15 }),
  E('climbers', 'Mountain Climbers', 'core', 'sf', 0, 'mats', {}, plankTop, [[0, { footR: [-0.08, 0.2, -0.5], toeR: 50, kneeR: [0, -1, 1] }], [0.5, { foot: [0.08, 0.2, -0.5], toe: 50, knee: [0, -1, 1], footR: [-0.08, 0.15, -1.21], toeR: 72, kneeR: [0, -1, 0.2] }], [1, { footR: [-0.08, 0.2, -0.5], toeR: 50, kneeR: [0, -1, 1] }]], { az: 62, el: 16, secs: 1, reps: 30 }),
  E('burpees', 'Burpees', 'legs', 'f', 0, 'mats', {}, {}, [
    [0, {}], [0.18, { hip: [0, 0.42, -0.3], pitch: 55, hand: [0.22, 0.07, 0.24], elbow: [1, 0, -0.5], knee: [0.4, 0, 1] }],
    [0.34, { ...plankTop, hand: [0.24, 0.07, 0.24], hip: [0, 0.4, -0.2], foot: [0.08, 0.15, -0.98] }], [0.44, { ...plankTop, hand: [0.24, 0.07, 0.24], hip: [0, 0.24, -0.2], pitch: 82, foot: [0.08, 0.14, -1.0] }], [0.54, { ...plankTop, hand: [0.24, 0.07, 0.24], hip: [0, 0.4, -0.2], foot: [0.08, 0.15, -0.98] }],
    [0.68, { hip: [0, 0.45, -0.25], pitch: 45, hand: [0.22, 0.1, 0.24], elbow: [1, 0, -0.5], knee: [0.4, 0, 1] }],
    [0.84, { hip: [0, 1.16, 0], hand: [0.2, 1.98, 0.05], elbow: [1, 0, 0], foot: [0.11, 0.34, -0.04], toe: 50 }], [1, {}]], { az: 58, secs: 3, reps: 12 }),
  E('situpladder', 'Sit-up Ladder', 'core', 'sf', 0, 'mats', {}, supine, 'situps,vups,situps,kneein,situps,twist', { az: 68, el: 16, secs: 9, reps: 40 }),
  // ---- Ceiling bar
  E('pullups', 'Pull-ups', 'pull', 'mse', 0, 'pullbar', { hang: true }, hang, rep({}, pulled), { az: 28, el: 4, reps: 10 }),
  E('chinups', 'Chin-ups', 'pull', 'sfe', 0, 'pullbar', { hang: true }, { ...hang, hand: [0.14, 2.14, 0], elbow: [0.3, 0, 1] }, rep({}, { ...pulled, hand: [0.14, 2.14, 0], elbow: [0.3, -0.3, 1] }), { az: 40, el: 4, reps: 10 }),
  E('hangknee', 'Hanging Knee Raise', 'core', 'sf', 0, 'pullbar', { hang: true }, hang, rep({}, { hip: [0, 1.21, 0.08], pitch: -14, bend: 14, foot: [0.08, 1.02, 0.4], toe: 10 }), { az: 58, el: 4, reps: 12 }),
  // ---- Stairs
  E('calf', 'Calf Raise', 'legs', 'sf', 50, 'stairs', { step: 0.2, plate: 'two' }, { hand: [0.27, 1.0, 0.02] }, rep({ hip: [0, 1.07, 0], foot: [0.1, 0.27, -0.08], toe: -14 }, { hip: [0, 1.18, 0.02], foot: [0.1, 0.38, -0.02], toe: 42, hand: [0.27, 1.11, 0.02] }), { az: 66, secs: 1.8 }),
  E('stepup', 'Plate Step-ups', 'legs', 'sf', 50, 'stairs', { step: 0.2, raiser: 0.16, plate: 'two' }, { hip: [0, 0.9, -0.3], foot: [0.12, 0.09, -0.32], hand: null }, steps(0.36), { az: 62, secs: 3 }),
  E('stairway', 'Stairway to Hell', 'legs', 'f', 0, 'stairs', { step: 0.2, stairs: true }, wall, climb, { az: 60, secs: 1, reps: 10 }),
]

export const BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e]))
export const GROUPS = { push: { name: 'PUSH', color: '#f4431f' }, pull: { name: 'PULL', color: '#18a0ff' }, legs: { name: 'LEGS', color: '#ffb81f' }, core: { name: 'CORE', color: '#1fb8a6' } }

export const SECTIONS = [
  { id: 'main', name: 'Main Set', key: 'm', max: 1, sets: 4, hint: 'Pick your big lift' },
  { id: 'second', name: 'Second Set', key: 'e', max: 1, sets: 4, hint: 'Pick your second lift' },
  { id: 'super', name: 'Superset', key: 's', max: 3, sets: 4, hint: 'Pick up to 3, back to back' },
  { id: 'finisher', name: 'Finisher', key: 'f', max: 3, sets: 3, hint: 'Pick up to 3 and empty the tank' },
]

// Hands that just hang at the sides while the hips move: keep them level with the shoulders.
const stepup = BY_ID.stepup
stepup.base = { ...stepup.base, hand: [0.27, 0.86, -0.28] }
stepup.keys = stepup.keys.map(([t, k]) => [t, k.hip ? { ...k, hand: [0.27, k.hip[1] - 0.04, k.hip[2] + 0.04] } : k])

/** What to show at time t (0 to 1): the exercise whose keys apply, and its own time. */
export function clipAt(ex, t) {
  if (typeof ex.keys !== 'string') return [ex, t]
  const list = ex.keys.split(','), i = Math.min(list.length - 1, Math.floor(t * list.length))
  return [BY_ID[list[i]], t * list.length - i]
}
