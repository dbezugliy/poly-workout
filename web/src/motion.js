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
const root = document.documentElement.style
if (CSS.supports('transition-timing-function', 'linear(0, 1)')) {
  root.setProperty('--spring', springCss(330, 15))
  root.setProperty('--spring-soft', springCss(200, 17))
}

const canvas = document.getElementById('wipe'), g = canvas.getContext('2d')
let busy = null, flat = false
/** Shards for the low poly theme, slammed-down manga panels for the 2D one. */
export const setMotionStyle = (on) => { flat = on }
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
  if (calm) { swap(); return }
  if (flat) return panels(color, swap)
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

const SOUNDS = ['\u30c9\u30f3', '\u30d0\u30f3', '\u30ac\u30c3', '\u30ba\u30d0'], cel = 1000 / 24
/** Three drawn panels slam over the screen one after another, sit for a moment, and are pulled away. */
function panels(color, swap) {
  const k = Math.min(1.5, devicePixelRatio || 1), w = (canvas.width = Math.round(innerWidth * k)), h = (canvas.height = Math.round(innerHeight * k)), u = Math.min(w, h) / 100
  const a = 0.3 + Math.random() * 0.08, b = 0.66 + Math.random() * 0.06, tilt = 0.05, word = SOUNDS[Math.floor(Math.random() * SOUNDS.length)], m = 1.6 * u
  const cut = (y, s) => [h * (y - tilt * s), h * (y + tilt * s)], c1 = cut(a, 1), c2 = cut(b, -1), out = 6 * u
  const shapes = [[[-out, -out], [w + out, -out], [w + out, c1[1] - m], [-out, c1[0] - m]], [[-out, c1[0] + m], [w + out, c1[1] + m], [w + out, c2[1] - m], [-out, c2[0] - m]], [[-out, c2[0] + m], [w + out, c2[1] + m], [w + out, h + out], [-out, h + out]]]
  const dirs = [[1, -0.1], [-1, 0.06], [1, 0.12]], IN = 5, GAP = 2, HOLD = 3, OUT = 6, full = IN + GAP * 2, end = full + HOLD + OUT
  const path = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath() }
  const draw = (i, n) => {
    const pts = shapes[i], mid = [w / 2, (pts[0][1] + pts[2][1]) / 2]
    path(pts); g.lineWidth = m * 2.4; g.strokeStyle = '#f8efda'; g.stroke(); g.save(); g.clip()
    g.fillStyle = [color, '#f8efda', '#e6b34c'][i]; g.fillRect(-w, -h, w * 3, h * 3)
    if (i === 1) {
      g.fillStyle = '#241c20'; for (let j = 0; j < 40; j++) { const t = j * 2.39996 + (n % 3) * 0.05, r = w * (0.4 + ((j * 7) % 5) * 0.05), z = 0.012 + (j % 4) * 0.006; g.beginPath(); g.moveTo(mid[0] + Math.cos(t) * r, mid[1] + Math.sin(t) * r * 0.55); g.lineTo(mid[0] + Math.cos(t - z) * w * 2, mid[1] + Math.sin(t - z) * w * 2); g.lineTo(mid[0] + Math.cos(t + z) * w * 2, mid[1] + Math.sin(t + z) * w * 2); g.fill() }
      g.translate(mid[0], mid[1]); g.rotate(-0.12); g.font = `${27 * u}px Dela`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5 * u; g.strokeStyle = '#241c20'; g.strokeText(word, 0, 0); g.fillStyle = '#c9432f'; g.fillText(word, 0, 0)
    } else {
      // screentone, thinning out across the panel
      g.fillStyle = 'rgba(36,28,32,.32)'; const d = 3.4 * u; for (let y = pts[0][1] - d, r = 0; y < pts[2][1] + d * 3; y += d, r++) for (let x = r % 2 ? d / 2 : 0; x < w; x += d) { const q = i ? x / w : 1 - x / w; if (q > 0.35) { g.beginPath(); g.arc(x, y, d * 0.5 * (q - 0.35) * 1.3, 0, 7); g.fill() } }
    }
    g.restore(); path(pts); g.lineWidth = 1.1 * u; g.strokeStyle = '#241c20'; g.stroke()
  }
  let start = null, n = -1, swapped = false, stop = false
  const doSwap = () => { if (!swapped) { swapped = true; swap() } }, done = () => { stop = true; canvas.style.display = 'none'; busy = null }
  busy = () => { doSwap(); stop = true }; canvas.style.display = 'block'
  const frame = (now) => {
    if (stop) return
    start ??= now
    const f = Math.floor((now - start) / cel)
    if (f !== n) {
      n = f; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h)
      if (n >= full && !swapped) { [0, 1, 2].forEach((i) => draw(i, n)); doSwap(); start = performance.now() - full * cel; requestAnimationFrame(frame); return }
      if (n >= end) return done()
      for (const i of [0, 1, 2]) {
        const p = Math.min(1, (n - i * GAP + 1) / IN), q = Math.max(0, (n - full - HOLD - i) / (OUT - 2)); if (p <= 0) continue
        // in with a small overshoot, out with a run-up
        const off = p < 1 ? (1 - backOut(p)) * 1.15 : q > 0 ? -(q * q * 1.3 - q * 0.12) : 0
        g.save(); g.translate(dirs[i][0] * off * w, dirs[i][1] * off * h); draw(i, n); g.restore()
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  setTimeout(() => { if (!swapped) { doSwap(); done() } }, 900)
}

/** Little triangles flying out of something. */
export function burst(el, colors = ['#f4431f', '#ffc62b', '#18a0ff', '#ffffff'], n = 16) {
  if (calm || !el) return
  if (flat) colors = ['#c9432f', '#e6b34c', '#f8efda', '#2c6a72']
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
  if (calm || !el) return
  el.animate([{ transform: 'scale(1,1)' }, { transform: `scale(${1 + 0.16 * k},${1 - 0.2 * k})`, offset: 0.16 }, { transform: `scale(${1 - 0.1 * k},${1 + 0.14 * k})`, offset: 0.38 }, { transform: `scale(${1 + 0.05 * k},${1 - 0.05 * k})`, offset: 0.62 }, { transform: 'scale(1,1)' }], { duration: 460, easing: 'ease-out' })
}
export const buzz = (ms = 12) => (globalThis.Native ? Native.buzz(ms) : navigator.vibrate?.(ms))
