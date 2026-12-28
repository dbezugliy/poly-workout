// What can be changed about a lifter.
export const HAIR = ['Bald', 'Spiky', 'Buzz', 'Mohawk', 'Ponytail', 'Long', 'Big curls', 'Flow', 'Short curls', 'Wavy', 'Bob', 'Curtains', 'Side part', 'Undercut', 'Messy fringe', 'Mullet', 'Top bun', 'Space buns', 'Braids', 'Locs']
export const TOPS = ['Tee', 'Tank', 'Long sleeve'], BOTTOMS = ['Shorts', 'Pants']
export const SHAPES = ['Oval', 'Round', 'Square', 'Long', 'Heart', 'Chiseled']
export const EYES = ['None', 'Classic', 'Wide', 'Sleepy', 'Fierce', 'Dots', 'Happy']
export const MOUTHS = ['None', 'Smirk', 'Smile', 'Grin', 'Flat', 'Open']
export const GLASSES = ['None', 'Square', 'Round', 'Shades']
/** Name, largest value, and smallest when that is below -1. 0 is the plain figure. */
export const SIZES = { chest: ['Chest', 2.5], shoulders: ['Shoulders', 2.5], arms: ['Biceps', 1.8], waist: ['Waist', 4], thighs: ['Thighs', 1.5, -2], calves: ['Calves', 1.5, -2] }
export const SKIN = ['#fbe0cb', '#f0c49c', '#dda877', '#c98a5e', '#a56a43', '#7d5138', '#54362a', '#38231c']
export const GRAY = {
  skin: '#b9bec7', shape: 0, eyes: 0, eyeColor: '#5a4636', mouth: 0, blush: 0, glasses: 0, glassesColor: '#1b1e2e', hair: '#8b919d', style: 0,
  top: '#ffffff', topStyle: 0, bottom: '#7f8592', bottomStyle: 0, accent: '#969ca8',
  chest: 0, shoulders: 0, arms: 0, waist: 0, thighs: 0, calves: 0,
}
/** Characters saved before faces could be edited keep the face they had. */
export function updateLook(c) {
  if (c.shape == null) Object.assign(c, { style: [0, 1, 2, 3, 4, 6, 6, 5, 7][c.style ?? 0], shape: c.chin > 0.4 ? 2 : 0, eyes: 1, mouth: 1, blush: 1 })
  delete c.chin; delete c.shoe // shoes share the accent color
  if (c.top === '#a3a9b4') c.top = GRAY.top // the old gray starting shirt
  return { ...GRAY, ...c }
}

/** A character from another phone, with anything odd replaced. */
export function safeLook(c) {
  const out = { ...GRAY }, most = { shape: SHAPES, eyes: EYES, mouth: MOUTHS, blush: [0, 1], glasses: GLASSES, style: HAIR, topStyle: TOPS, bottomStyle: BOTTOMS }
  if (c && typeof c === 'object') for (const k in GRAY) {
    const v = c[k]
    if (typeof GRAY[k] === 'string') { if (/^#[0-9a-f]{6}$/i.test(v)) out[k] = v } else if (Number.isFinite(v)) out[k] = SIZES[k] ? Math.max(SIZES[k][2] ?? -1, Math.min(SIZES[k][1], v)) : Math.max(0, Math.min(most[k].length - 1, Math.round(v)))
  }
  return out
}

// ---- colors as hue, saturation, lightness (each 0 to 1)
export function toHsl(hex) {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255)
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2
  const h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]
}
export function fromHsl(h, s, l) {
  const f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0') }
  return `#${f(0)}${f(8)}${f(4)}`
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** A skin tone from light (0) to dark (1), and back. */
export function skinAt(t) {
  const x = t * (SKIN.length - 1), i = Math.min(SKIN.length - 2, Math.floor(x)), a = rgb(SKIN[i]), b = rgb(SKIN[i + 1])
  return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * (x - i)).toString(16).padStart(2, '0')).join('')
}
export function skinPos(hex) {
  const c = rgb(hex); let best = 0, near = Infinity
  for (let i = 0; i <= 100; i++) { const q = rgb(skinAt(i / 100)), d = q.reduce((a, v, k) => a + (v - c[k]) ** 2, 0); if (d < near) { near = d; best = i / 100 } }
  return best
}
