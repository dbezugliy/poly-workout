// Springs, the full-screen shard wipe and small pops. Timing follows the reference video:
// a big shape rushes the lens in a few frames, overshoots, then settles.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** A real spring as a CSS easing, so every element can overshoot and settle the same way. */
function springCss(stiff, damp) {
  const pts = [], wd = Math.sqrt(stiff - (damp * damp) / 4)
  for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push((1 - Math.exp((-damp * t) / 2) * (Math.cos(wd * t) + (damp / (2 * wd)) * Math.sin(wd * t))).toFixed(3)) }
  pts[40] = '1'
  return `linear(${pts.join(',')})`
}
let style = 'poly'
/** 'poly' bounces, 'psx' fades through black in checkered steps, 'plain' does not move at all. */
export function setMotionStyle(next) { style = next }
export const quiet = () => calm || style === 'plain'
const root = document.documentElement.style
if (CSS.supports('transition-timing-function', 'linear(0, 1)')) {
  root.setProperty('--spring', springCss(330, 15))
  root.setProperty('--spring-soft', springCss(200, 17))
}

const canvas = document.getElementById('wipe'), g = canvas.getContext('2d')
let busy = null
const backOut = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})` }

function shard(x, y, r, spin, seed, sides) {
  return Array.from({ length: sides }, (_, i) => { const a = spin + (i / sides) * Math.PI * 2, k = 1 + 0.2 * Math.sin(seed + i * 2.4); return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k] })
}
function facets(pts, x, y, color) {
  // A faceted fan, lit from the upper left like the models.
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], a = Math.atan2((p[1] + q[1]) / 2 - y, (p[0] + q[0]) / 2 - x)
    g.fillStyle = shade(color, 0.94 + 0.13 * Math.cos(a + 2.2)); g.strokeStyle = g.fillStyle; g.lineWidth = 1
    g.beginPath(); g.moveTo(x, y); g.lineTo(...p); g.lineTo(...q); g.closePath(); g.fill(); g.stroke()
  })
}

/** Covers the screen from a point, runs swap() while hidden, then bursts open. */
export function wipe(color, swap, from) {
  if (busy) { busy(); busy = null }
  if (quiet()) { swap(); return }
  if (style === 'psx') return fade(swap)
  const w = (canvas.width = Math.round(innerWidth * 0.7)), h = (canvas.height = Math.round(innerHeight * 0.7))
  const x = (from?.x ?? innerWidth / 2) * 0.7, y = (from?.y ?? innerHeight * 0.6) * 0.7
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.35, end = Math.hypot(w, h) * 0.72
  const IN = 250, OUT = 430, seed = Math.random() * 9
  let start = null, swapped = false, stop = false
  const doSwap = () => { if (!swapped) { swapped = true; swap() } }
  busy = () => { doSwap(); stop = true }
  canvas.style.display = 'block'
  const frame = (now) => {
    if (stop) return
    start ??= now
    let t = now - start
    g.clearRect(0, 0, w, h)
    if (t < IN) {
      const k = t / IN
      ;[['#ffffff', 0], ['#ffc62b', 0.16], [color, 0.3]].forEach(([c, d], i) => { const p = Math.max(0, (k - d) / (1 - d)); if (p) facets(shard(x, y, far * p ** 1.9, p * 1.5 + i, seed + i, 9), x, y, c) })
    } else {
      if (!swapped) { g.fillStyle = color; g.fillRect(0, 0, w, h); doSwap(); start = now - IN; t = IN }
      const k = Math.min(1, (t - IN) / OUT), cx = w / 2, cy = h * 0.46
      facets([[0, 0], [w, 0], [w, h], [0, h]], cx, cy, color)
      // speed lines
      g.fillStyle = 'rgba(255,255,255,.75)'
      for (let i = 0; i < 26; i++) { const a = i * 2.399 + seed, r0 = end * (0.25 + k * 0.9 + (i % 4) * 0.08), b = 0.006 + (i % 3) * 0.006; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a - b) * end * 2, cy + Math.sin(a - b) * end * 2); g.lineTo(cx + Math.cos(a + b) * end * 2, cy + Math.sin(a + b) * end * 2); g.fill() }
      const hole = (c, d) => { const p = Math.max(0, (k - d) / (1 - d)); if (!p) return; const pts = shard(cx, cy, end * 1.35 * Math.max(0, backOut(p)), 1 - p * 1.4, seed, 8); if (c) facets(pts, cx, cy, c); else { g.globalCompositeOperation = 'destination-out'; g.beginPath(); pts.forEach((p2, i) => (i ? g.lineTo(...p2) : g.moveTo(...p2))); g.fill(); g.globalCompositeOperation = 'source-over' } }
      hole('#ffffff', 0); hole(null, 0.1)
      if (k >= 1) { canvas.style.display = 'none'; busy = null; return }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  // If frames stop (screen off, app in background), still get to the next screen.
  setTimeout(() => { if (!swapped) { doSwap(); stop = true; canvas.style.display = 'none'; busy = null } }, 900)
}

// The order pixels go dark in: the usual 4 x 4 pattern.
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** Every screen goes to black and comes back, a sixteenth of its pixels at a time. */
function fade(swap) {
  const w = (canvas.width = 120), h = (canvas.height = Math.round((120 * innerHeight) / innerWidth)), pic = g.createImageData(w, h), px = new Uint32Array(pic.data.buffer), STEP = 1000 / 30, IN = 6, HOLD = 2, OUT = 8
  let start = null, swapped = false, stop = false, was = -1
  const doSwap = () => { if (!swapped) { swapped = true; swap() } }
  busy = () => { doSwap(); stop = true }
  g.clearRect(0, 0, w, h); canvas.style.display = 'block'
  const frame = (now) => {
    if (stop) return
    start ??= now
    let f = Math.floor((now - start) / STEP)
    if (f >= IN && !swapped) { px.fill(0xff000000); g.putImageData(pic, 0, 0); doSwap(); start = now - IN * STEP; f = IN }
    if (f !== was) {
      was = f
      const k = f < IN ? (f + 1) / IN : f < IN + HOLD ? 1 : 1 - (f - IN - HOLD + 1) / OUT
      if (f >= IN + HOLD + OUT) { canvas.style.display = 'none'; busy = null; return }
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) px[i] = ORDER[(y & 3) * 4 + (x & 3)] < k * 16 ? 0xff000000 : 0
      g.putImageData(pic, 0, 0)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  setTimeout(() => { if (!swapped) { doSwap(); stop = true; canvas.style.display = 'none'; busy = null } }, 900)
}

/** Little triangles flying out of something. */
export function burst(el, colors = ['#f4431f', '#ffc62b', '#18a0ff', '#ffffff'], n = 16) {
  if (quiet() || !el) return
  const r = el.getBoundingClientRect(), box = document.createElement('div')
  box.className = 'burst'; box.style.left = r.left + r.width / 2 + 'px'; box.style.top = r.top + r.height / 2 + 'px'
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'), a = (i / n) * Math.PI * 2 + Math.random() * 0.4, d = 70 + Math.random() * 110, z = 9 + Math.random() * 17
    s.style.cssText = `width:${z}px;height:${z}px;background:${colors[i % colors.length]}`
    s.animate([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(${Math.random() * 500 - 250}deg) scale(1.1)`, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * d * 1.15}px,${Math.sin(a) * d + 150}px) rotate(${Math.random() * 900 - 450}deg) scale(0)` }], { duration: 800, easing: 'cubic-bezier(.1,.9,.3,1)', fill: 'both' })
    box.append(s)
  }
  document.body.append(box)
  setTimeout(() => box.remove(), 850)
}
/** Squash then spring back, keeping volume. */
export function thump(el, k = 1) {
  if (quiet() || !el) return
  el.animate([{ transform: 'scale(1,1)' }, { transform: `scale(${1 + 0.16 * k},${1 - 0.2 * k})`, offset: 0.16 }, { transform: `scale(${1 - 0.1 * k},${1 + 0.14 * k})`, offset: 0.38 }, { transform: `scale(${1 + 0.05 * k},${1 - 0.05 * k})`, offset: 0.62 }, { transform: 'scale(1,1)' }], { duration: 460, easing: 'ease-out' })
}
export const buzz = (ms = 12) => (globalThis.Native ? Native.buzz(ms) : navigator.vibrate?.(ms))
