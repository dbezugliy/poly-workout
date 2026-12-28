/** Standing still. Every pose starts from this. */
export const STAND = { hip: [0, 0.9, 0], pitch: 0, bend: 0, twist: 0, head: 0, hand: [0.24, 0.88, 0.04], elbow: [0.25, 0, -1], foot: [0.13, 0.09, 0], knee: [0.12, 0, 1], toe: 0, roll: 0 }
/** A bone's direction in degrees: a swings from straight down (0) through the front (90) to straight up (180); o leans it outwards. */
export const dir = (a, o = 0) => { const p = Math.PI / 180, c = Math.cos(o * p); return [Math.sin(o * p), -Math.cos(a * p) * c, Math.sin(a * p) * c] }
