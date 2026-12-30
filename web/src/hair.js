// Hairstyles. Each one is a solid volume that fits the skull, with chunky tapered locks layered over it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { texture } from './psx.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI
/** Styles that hang over the ears. */
export const OVER_EARS = [5, 6, 8, 9, 10, 18, 19]
/** Even but irregular numbers from 0 to 1, so a style looks the same every time. */
const vary = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5; return x - Math.floor(x) }

/** on: a point on the skull at an angle round the head (0 is the front) and a height. Returns the meshes to put on the head. */
/** Strands for the textured look, and light that is half round, half faceted. */
function combed(g) {
  texture(g, 'hair', 128)
  const p = g.attributes.position, n = g.attributes.normal, v = V(), w = V()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize().add(w.fromBufferAttribute(n, i)).normalize(); n.setXYZ(i, v.x, v.y, v.z) }
  return g
}
export function hair(look, shape, on, patch) {
  const bits = []
  const piece = (g, m) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (m) g.applyMatrix4(m); bits.push(g) }
  /** A tapering strand from a to b. */
  const strand = (a, b, r0, r1 = 0.004, flatten = 0.6) => {
    const d = V().subVectors(b, a), len = d.length(), g = new THREE.CylinderGeometry(r1, r0, len, 5, 1); g.scale(1, 1, flatten); g.translate(0, len / 2, 0)
    const y = d.normalize(), mid = V().addVectors(a, b).normalize(), x = V().crossVectors(y, mid).normalize(), z = V().crossVectors(x, y)
    piece(g, new THREE.Matrix4().makeBasis(x, y, z).setPosition(a))
  }
  const lock = (t, p, len, rad, droop, out = 0.9) => {
    const a = on(t, p, out), d = on(t, p).normalize().add(V(0, droop, 0)).normalize()
    strand(a, V().copy(a).addScaledVector(d, len), rad, 0.001, 1)
  }
  const cap = (p0, r, side = 0.75, front = 0.42) => { piece(patch(side, 2 * PI - side, p0, PI / 2, 9, 4, r, shape)); piece(patch(-side - 0.05, side + 0.05, front, PI / 2, 6, 3, r, shape)) }
  const blob = (r, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0) => piece(new THREE.IcosahedronGeometry(r, 0), new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), V(sx, sy, sz)))
  /** Hair hanging from the crown, all the way round the back, with uneven ends. */
  const curtain = (t0, t1, n, len, flare, tuck = 0) => {
    const rows = 5, grid = []
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const t = t0 + ((t1 - t0) * i) / n, k = j / rows, fold = i % 2 ? 1.035 : 0.985
      if (!j) { grid.push(on(t, 0.45, 1.12)); continue }
      const q = V(Math.sin(t) * 0.148 * shape.w, 0, Math.cos(t) * 0.148).multiplyScalar(1.13 * fold * (1 + flare * Math.sin(k * PI * 0.62) - tuck * k * k))
      q.y = 0.045 - k * (len + (j === rows ? (i % 2 ? 0.035 : -0.012) + (i % 3) * 0.012 : 0))
      grid.push(q)
    }
    const pos = [], w = n + 1
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) pos.push(...grid[(j + b) * w + i + a].toArray())
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); piece(g)
  }

  /** Where hair lies: from the crown down the dome, then hanging. y is the height, g how far off the skull, flare how it widens below the ears. */
  const lie = (t, y, g, flare = 0) => {
    const top = 0.168 * g, r = y > 0 ? Math.sqrt(Math.max(0, 1 - (y / top) ** 2)) : 1 - flare * y * 4
    return V(Math.sin(t) * 0.15 * g * r * shape.w, y, Math.cos(t) * 0.15 * g * r)
  }
  /** The solid volume under the locks: open at the face for side radians either way, down to end, over the forehead to front. */
  const shell = ({ side = 1, end = 0, g = 1.12, front = 0.09, flare = 0, rows = 6, n = 14, jag = 0.015 }) => {
    const face = (a, b, end2, m, k) => {
      const top = 0.168 * g, grid = [], pos = [], w = m + 1
      for (let j = 0; j <= k; j++) for (let i = 0; i <= m; i++) {
        const e = end2 + (j === k ? (i % 2 ? jag : -jag) : 0), dome = Math.min(1, (j / k) * 1.6), t = a + ((b - a) * i) / m
        const y = end2 > 0 ? top * Math.cos((j / k) * Math.acos(Math.min(1, e / top))) : dome < 1 ? top * Math.cos((dome * PI) / 2) : e * ((j / k - 0.625) / 0.375)
        grid.push(lie(t, y, g * (1 + (i % 2) * 0.03), flare))
      }
      for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) pos.push(...grid[(j + q) * w + i + p].toArray())
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); piece(geo)
    }
    face(side, 2 * PI - side, end, n, rows + 2); face(-side, side, front, 6, 4)
  }
  /** One lock: a tapered tube of flat facets through pts. wide and thick are its half sizes, fat how it swells along the way. */
  const tube = (pts, wide, thick, fat = (k) => Math.sin(PI * (0.22 + k * 0.78)) ** 0.7, segs = pts.length > 5 ? 9 : 6) => {
    const c = new THREE.CatmullRomCurve3(pts), rings = [], pos = [], sides = 5
    for (let j = 0; j <= segs; j++) {
      const k = j / segs, p = c.getPoint(k), d = c.getTangent(k), out = V(p.x, p.y * 0.6, p.z); out.addScaledVector(d, -out.dot(d)).normalize()
      const x = V().crossVectors(d, out), f = Math.max(0.02, fat(k))
      rings.push(Array.from({ length: sides }, (_, i) => { const a = (i / sides) * 2 * PI + PI / 2; return p.clone().addScaledVector(x, Math.cos(a) * wide * f).addScaledVector(out, Math.sin(a) * thick * f) }))
    }
    for (let j = 0; j < segs; j++) for (let i = 0; i < sides; i++) { const n = (i + 1) % sides; for (const q of [rings[j][i], rings[j][n], rings[j + 1][n], rings[j][i], rings[j + 1][n], rings[j + 1][i]]) pos.push(...q.toArray()) }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); piece(geo)
  }
  /**
   * A lock combed from one place on the head to another and on down. from: [angle, height] of its root, t and end: where the tip
   * hangs. wave and turns make it curl; tip bends the end outward (or inward when negative).
   */
  const comb = ({ from, t, end, g = 1.16, wide = 0.034, thick = 0.022, wave = 0, turns = 1, phase = 0, flare = 0, tip = 0, fat }) => {
    const a = lie(from[0], from[1], g), b = lie(t, Math.max(end, 0), g), pts = [], n = wave ? 11 : 7
    const drop = Math.max(0, -end), arc = a.distanceTo(b) * 1.15, all = arc + drop
    for (let i = 0; i <= n; i++) {
      const k = i / n, s = k * all, q = V()
      if (s <= arc) { const m = s / arc, dir = V().lerpVectors(a.clone().normalize(), b.clone().normalize(), m).normalize(); q.copy(dir).multiplyScalar(a.length() * (1 - m) + b.length() * m) }
      else q.copy(lie(t, -(s - arc), g, flare))
      const out = V(q.x, 0, q.z).normalize(), side = V(out.z, 0, -out.x), w = wave * Math.min(1, k * 2.2), u = phase + k * turns * 2 * PI
      q.addScaledVector(side, Math.sin(u) * w).addScaledVector(out, Math.cos(u) * w * 0.8 + tip * Math.max(0, k - 0.65) ** 2 * 8)
      if (wave) q.y += Math.sin(u * 2) * w * 0.25
      pts.push(q)
    }
    tube(pts, wide, thick, fat)
  }
  const both = (fn) => { fn(1); fn(-1) }
  /** Fat almost to the end, for curls that end in a rounded hook. */
  const curl = (k) => (k < 0.12 ? 0.6 + k * 3.3 : k > 0.84 ? Math.max(0.45, 1 - (k - 0.84) * 3.4) : 1)
  /** A round bun: one big faceted ball with a lock wound around it. */
  const bun = (x, y, z, r) => {
    piece(new THREE.IcosahedronGeometry(r, 1), new THREE.Matrix4().makeTranslation(x, y, z))
    const up = V(x, y, z).normalize(), a = V(0, 0, 1).cross(up).normalize(), b = V().crossVectors(up, a)
    tube(Array.from({ length: 10 }, (_, i) => { const u = i * 0.8, k = i / 9; return V(x, y, z).addScaledVector(up, r * (-0.5 + k * 1.2)).addScaledVector(a, Math.cos(u) * r * (1.05 - k * k * 0.75)).addScaledVector(b, Math.sin(u) * r * (1.05 - k * k * 0.75)) }), 0.02, 0.016, (k) => (k > 0.9 ? 0.4 : 1), 16)
  }
  /** A braid: fat links, each tucked under the last. */
  const braid = (pts, n, r) => {
    const c = new THREE.CatmullRomCurve3(pts)
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, p = c.getPoint(k), d = c.getTangent(k), s = i % 2 ? 1 : -1, size = r * (1 - k * 0.35), q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 4, s * 0.5)))
      piece(new THREE.OctahedronGeometry(1, 0), new THREE.Matrix4().compose(p.addScaledVector(V(1), s * size * 0.22), q, V(size, (c.getLength() / n) * 1.15, size * 0.85)))
    }
    const e = c.getPoint(1); tube([e, e.clone().add(V(0, -0.025, 0)), e.clone().add(V(0, -0.055, 0.004))], r * 0.7, r * 0.6, (k) => 1 - k * 0.9)
  }
  const ties = []
  const tie = (x, y, z, r, rx = 0) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.42, 5, 8), new THREE.MeshLambertMaterial({ color: look.accent, flatShading: true })); m.position.set(x, y, z); m.rotation.x = rx; ties.push(m) }

  ;[() => {}, () => {
    cap(-0.45, 1.12)
    for (let i = 0; i < 9; i++) lock(1 + (i / 8) * (2 * PI - 2), 0.05 + (i % 2) * 0.25, 0.17, 0.065, -0.7)
    for (let i = 0; i < 7; i++) lock(i * 0.9, 0.95, 0.17, 0.07, 0.15)
    for (const t of [-0.75, -0.35, 0.1, 0.5]) lock(t, 0.62, 0.15, 0.05, -1.5, 1.05)
  }, () => cap(-0.1, 1.075), () => {
    for (let i = 0; i < 9; i++) { const a = -0.75 + i * 0.27; blob(0.05, 0, Math.cos(a) * 0.19, 0.02 - Math.sin(a) * 0.17, 0.55, 1.7, 1, -a) }
  }, () => {
    // Pulled back to a tie on the skull, with the tail falling from it.
    cap(-0.5, 1.09, 1.25, 0.5)
    for (const t of [-0.75, -0.4, 0, 0.4, 0.75]) strand(on(t, 0.5, 1.04), V(t * 0.05, 0.17, -0.08), 0.045, 0.02)
    for (const s of [-1, 1]) strand(on(s * 1.25, 0.05, 1.06), V(s * 0.02, 0.085, -0.17), 0.05, 0.02)
    ;[[0.075, -0.2, 0.05], [0.035, -0.245, 0.062], [-0.035, -0.265, 0.062], [-0.105, -0.262, 0.056], [-0.17, -0.245, 0.046], [-0.225, -0.225, 0.032]].forEach(([y, z, r], i) => blob(r, 0, y, z, 0.95, 1.25, 0.85, 0.15, i))
  }, () => {
    cap(-0.2, 1.1)
    curtain(1.02, 2 * PI - 1.02, 14, 0.33, 0.1)
    // a centre part, sweeping down each side of the face
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) strand(on(s * (0.06 + i * 0.12), 0.95 - i * 0.1, 1.1), on(s * (0.95 + i * 0.1), 0.02 - i * 0.12, 1.16), 0.045, 0.02, 0.5)
    for (const s of [-1, 1]) strand(on(s * 0.98, 0.1, 1.14), V(s * 0.128, -0.24, 0.07), 0.034, 0.006)
  }, () => {
    // Big curls: parted near the middle, full at the sides, down to the jaw. Three layers of fat curling locks over one solid mass.
    shell({ side: 0.98, end: -0.11, g: 1.24, front: 0.115, flare: 0.1, jag: 0.02 })
    both((s) => {
      const layer = (n, t0, t1, g, end, o) => { for (let i = 0; i < n; i++) { const v = vary(i * 3 + n + s), t = t0 + ((t1 - t0) * i) / (n - 1); comb({ from: [s * (0.25 + t * 0.8), 0.176 * g - 0.012 - v * 0.012], t: s * (t + (v - 0.5) * 0.12), end: end + (vary(i + n * 7 + s) - 0.5) * 0.04, g: g + v * 0.04, wave: 0.027, turns: 1.7 + v * 0.7, phase: v * 6, fat: curl, wide: 0.035, thick: 0.031, ...o }) } }
      layer(8, 1.0, 3.05, 1.22, -0.15, { tip: -0.03 })
      layer(8, 0.98, 3.1, 1.32, -0.08, { tip: -0.02 })
      layer(7, 0.9, 3.0, 1.35, -0.005, { tip: 0.01 })
      layer(5, 0.7, 2.9, 1.28, 0.07, { turns: 1.1 })
      comb({ from: [s * 0.3, 0.19], t: s * 0.62, end: 0.075, g: 1.22, wave: 0.014, turns: 1.2, phase: s, fat: curl, wide: 0.032, thick: 0.026 })
    })
    comb({ from: [0.2, 0.19], t: 0.72, end: 0.035, g: 1.2, wave: 0.016, turns: 1.4, fat: curl, wide: 0.026, thick: 0.022 })
  }, () => {
    // Medium length, pushed back off the forehead and down to the nape, with a few strands falling loose.
    cap(-0.4, 1.09, 1.3, 0.6)
    const back = [[-0.95, 0.34], [-0.7, 0.5], [-0.46, 0.58], [-0.22, 0.6], [0.04, 0.57], [0.3, 0.58], [0.56, 0.54], [0.8, 0.44], [1.0, 0.32]]
    back.forEach(([t, p], i) => {
      const up = (i % 2) * 0.012 - t * t * 0.045
      const path = [on(t, p, 1.03), V(t * 0.115, 0.183 + up, 0.075), V(t * 0.125, 0.2 + up, 0.0), V(t * 0.13, 0.165 + up, -0.07), V(t * 0.12, 0.07, -0.135)]
      path.slice(1).forEach((q, k) => strand(path[k], q, [0.026, 0.033, 0.035, 0.032][k], [0.033, 0.035, 0.032, 0.018][k], 0.7))
    })
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) strand(on(s * (1.12 + i * 0.1), 0.42 - i * 0.14, 1.07), on(s * (2.1 + i * 0.12), 0.0 - i * 0.12, 1.15), 0.036, 0.02)
    curtain(1.72, 2 * PI - 1.72, 9, 0.2, 0.08, 0.16)
    strand(on(-0.55, 0.52, 1.06), on(-0.74, -0.02, 1.13), 0.017, 0.003); strand(on(-0.66, 0.48, 1.06), on(-0.9, 0.02, 1.14), 0.02, 0.003); strand(on(-0.45, 0.54, 1.06), on(-0.62, 0.16, 1.12), 0.012, 0.002)
    }, () => {
    // Short curls: ear length, tight to the head at the back, with curls falling on the forehead.
    shell({ side: 1.12, end: -0.03, g: 1.16, front: 0.1, jag: 0.012 })
    const ring = (n, t0, t1, g, y0, end, o) => { for (let i = 0; i < n; i++) { const v = vary(i * 5 + n), t = t0 + ((t1 - t0) * i) / (n - 1); comb({ from: [t * 0.9, y0 + v * 0.01], t: t + (v - 0.5) * 0.2, end: end + (vary(i + n) - 0.5) * 0.025, g: g + v * 0.05, wave: 0.017, turns: 1.2 + v * 0.6, phase: v * 6, fat: curl, wide: 0.031, thick: 0.027, tip: 0.04, ...o }) } }
    ring(13, 1.2, 2 * PI - 1.2, 1.17, 0.13, -0.045)
    ring(13, 1.05, 2 * PI - 1.05, 1.24, 0.165, 0.025)
    ring(9, 0.4, 2 * PI - 0.4, 1.25, 0.19, 0.095)
    ring(6, -0.85, 0.85, 1.2, 0.17, 0.062, { tip: 0.03, wide: 0.029 })
  }, () => {
    // Wavy: a side part and long loose waves to the shoulders.
    shell({ side: 1.0, end: -0.2, g: 1.14, front: 0.112, flare: 0.12 })
    both((s) => { for (let i = 0; i < 8; i++) { const t = 0.98 + i * 0.3, v = vary(i + s * 9); comb({ from: [0.35 + s * (0.15 + i * 0.3), 0.183 - i * 0.004], t: s * t, end: -0.235 + v * 0.03, g: 1.19 + (i % 2) * 0.035, wave: 0.024, turns: 1.9, phase: s * 1.2 + i * 1.3 + v, flare: 0.12, wide: 0.046, thick: 0.026, tip: -0.02, fat: (k) => (k > 0.8 ? 1 - (k - 0.8) * 3.6 : 0.75 + k * 0.3) }) } })
    for (const [t, e, g] of [[-0.82, 0.03, 1.2], [-0.55, 0.075, 1.17], [0.78, 0.05, 1.2]]) comb({ from: [0.35, 0.182], t, end: e, g, wide: 0.04, thick: 0.022, wave: 0.016, turns: 1 })
  }, () => {
    // Bob: straight and blunt at the jaw, tucked in at the ends, with a full fringe.
    shell({ side: 0.98, end: -0.115, g: 1.14, front: 0.075, flare: 0.06, jag: 0.004 })
    for (let i = 0; i < 15; i++) { const t = 0.96 + (i * (2 * PI - 1.92)) / 14; comb({ from: [t, 0.17], t, end: -0.15, g: 1.18, flare: 0.13, wide: 0.044, thick: 0.017, tip: -0.03, fat: (k) => 0.72 + 0.28 * Math.sin(PI * k) }) }
    for (let i = 0; i < 7; i++) { const t = -0.84 + i * 0.28; comb({ from: [t * 0.8, 0.178], t, end: 0.052 + Math.abs(t) * 0.008, g: 1.17, wide: 0.03, thick: 0.015, fat: (k) => 0.7 + 0.3 * k }) }
  }, () => {
    // Curtains: middle part, two swoops that frame the face, short at the back.
    shell({ side: 1.15, end: -0.05, g: 1.13, front: 0.122 })
    both((s) => {
      ;[[0.92, -0.03, 0.05], [0.72, 0.03, 0.04], [1.16, -0.035, 0.03]].forEach(([t, end, tip], i) => comb({ from: [s * 0.12, 0.186 - i * 0.004], t: s * t, end, g: 1.2 - i * 0.015, wide: 0.042, thick: 0.022, tip }))
      for (let i = 0; i < 6; i++) comb({ from: [s * (0.5 + i * 0.4), 0.18], t: s * (1.4 + i * 0.32), end: -0.055 - (i % 2) * 0.02, g: 1.16 + (i % 2) * 0.02, wide: 0.044, thick: 0.018 })
    })
  }, () => {
    // Side part: neat, short sides, the top combed over.
    shell({ side: 1.2, end: -0.015, g: 1.07, front: 0.112, jag: 0.006 })
    for (let i = 0; i < 7; i++) { const z = 0.45 + i * 0.36; comb({ from: [z, 0.158 - Math.abs(i - 3) * 0.004], t: -0.75 - i * 0.33, end: 0.085 - i * 0.006, g: 1.2 - i * 0.012, wide: 0.044, thick: 0.03, tip: 0.02 }) }
    for (let i = 0; i < 4; i++) comb({ from: [0.6 + i * 0.4, 0.155], t: 1.1 + i * 0.4, end: 0.045, g: 1.1, wide: 0.036, thick: 0.014 })
  }, () => {
    // Undercut: buzzed sides, the top long and pushed up and back.
    cap(-0.1, 1.06, 1.2, 0.62)
    shell({ side: 0.8, end: 0.085, g: 1.1, front: 0.11, jag: 0.004 })
    for (let i = 0; i < 7; i++) { const x = (i - 3) / 3, h = 0.238 - x * x * 0.03 - (i % 2) * 0.012; tube([V(x * 0.082, 0.115 - x * x * 0.012, 0.128 - x * x * 0.02), V(x * 0.092, h - 0.045, 0.142), V(x * 0.098, h, 0.085), V(x * 0.1, h - 0.022, 0.01), V(x * 0.1, 0.172 - x * x * 0.03, -0.06), V(x * 0.085, 0.115, -0.108)], 0.03, 0.036, (k) => 0.55 + 0.6 * Math.sin(PI * Math.min(1, k * 1.05)) ** 0.6 * (1 - k * 0.45)) }
  }, () => {
    // Messy fringe: heavy pointed locks swept over the forehead to one side, choppy all round.
    shell({ side: 1.05, end: -0.05, g: 1.12, front: 0.085, jag: 0.02 })
    for (let i = 0; i < 7; i++) comb({ from: [0.9 - i * 0.12, 0.18], t: 0.72 - i * 0.25, end: 0.035 + (i % 2) * 0.02 - (i > 5 ? 0.03 : 0), g: 1.2 + (i % 3) * 0.02, wide: 0.04, thick: 0.022, fat: (k) => (1 - k * k) * 0.95 + 0.05 })
    for (let i = 0; i < 13; i++) { const t = 1.05 + (i * (2 * PI - 2.1)) / 12; comb({ from: [t * 0.95, 0.165], t, end: -0.06 - (i % 3) * 0.02, g: 1.17 + (i % 2) * 0.05, wide: 0.042, thick: 0.022, tip: 0.07, fat: (k) => (1 - k * k) * 0.95 + 0.05 }) }
    for (let i = 0; i < 7; i++) { const t = i * 0.9 + 0.3; comb({ from: [t, 0.19], t: t + 0.25, end: 0.1, g: 1.24, wide: 0.036, thick: 0.02, tip: 0.05, fat: (k) => (1 - k * k) * 0.95 + 0.05 }) }
  }, () => {
    // Mullet: short and spiky in front, long down the neck.
    shell({ side: 1.25, end: 0.0, g: 1.09, front: 0.105 })
    for (let i = 0; i < 6; i++) { const t = -0.75 + i * 0.3; comb({ from: [t, 0.175], t: t * 1.1, end: 0.074 + (i % 2) * 0.014, g: 1.15, wide: 0.034, thick: 0.02, tip: 0.015, fat: (k) => 1 - k * 0.85 }) }
    for (let i = 0; i < 8; i++) { const t = i * 0.8; comb({ from: [t, 0.19], t: t + 0.2, end: 0.1, g: 1.17, wide: 0.036, thick: 0.02, tip: 0.05, fat: (k) => 1 - k * 0.85 }) }
    for (let i = 0; i < 9; i++) { const t = 1.95 + i * ((2 * PI - 3.9) / 8); comb({ from: [t, 0.16], t, end: -0.2 - (i % 2) * 0.03 - (4 - Math.abs(i - 4)) * 0.008, g: 1.13 + (i % 2) * 0.03, flare: 0.05, wide: 0.036, thick: 0.02, tip: 0.05 }) }
  }, () => {
    // Top bun: everything combed up into a knot on the crown.
    cap(-0.38, 1.06, 1.35, 0.72)
    for (let i = 0; i < 14; i++) { const t = (i / 14) * 2 * PI + 0.22, low = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 1.3 ? 0.112 : 0.015; comb({ from: [t, 0.172], t, end: low, g: 1.075, wide: 0.036, thick: 0.011, fat: (k) => 0.95 - k * 0.75 }) }
    bun(0, 0.222, -0.045, 0.066); tie(0, 0.183, -0.036, 0.04, PI / 2 - 0.2)
  }, () => {
    // Space buns: middle part and two knots, with a loose lock either side.
    cap(-0.4, 1.09, 1.02, 0.68)
    both((s) => {
      for (let i = 0; i < 6; i++) comb({ from: [s * 0.95, 0.158], t: s * (0.3 + i * 0.5), end: i ? 0.02 : 0.115, g: 1.1, wide: 0.04, thick: 0.012, fat: (k) => 0.95 - k * 0.75 })
      bun(s * 0.115, 0.175, -0.02, 0.062); comb({ from: [s * 0.5, 0.15], t: s * 0.98, end: -0.1, g: 1.13, wide: 0.02, thick: 0.013, tip: 0.04 })
    })
  }, () => {
    // Two braids over the shoulders, middle part.
    cap(-0.5, 1.1, 1.04, 0.7)
    both((s) => {
      for (let i = 0; i < 6; i++) comb({ from: [s * 0.1 + (i > 2 ? PI - s * PI + s * (i - 2) * 0.12 : 0), 0.18 - (i > 2) * 0.02], t: s * (1.0 + i * 0.36), end: i ? 0.0 : -0.03, g: i ? 1.09 : 1.12, wide: 0.044, thick: 0.013, fat: i ? (k) => 0.95 - k * 0.75 : undefined })
      braid([V(s * 0.15 * shape.w, -0.06, -0.015), V(s * 0.172 * shape.w, -0.13, 0.01), V(s * 0.17, -0.2, 0.06), V(s * 0.155, -0.29, 0.105)], 8, 0.036); tie(s * 0.155, -0.3, 0.107, 0.02, PI / 2)
    })
  }, () => {
    // Locs: round ropes falling from the crown to the jaw, a few in front.
    shell({ side: 1.05, end: -0.02, g: 1.1, front: 0.115 })
    const rope = (k) => (k > 0.93 ? 0.7 : 0.9 + 0.12 * Math.sin(k * 26))
    for (let i = 0; i < 15; i++) { const t = 1.0 + (i * (2 * PI - 2)) / 14; comb({ from: [t * 0.95, 0.17], t, end: -0.15 - (i % 3) * 0.022, g: 1.17 + (i % 2) * 0.05, wide: 0.024, thick: 0.024, flare: 0.1, wave: 0.005, turns: 1, phase: i, fat: rope }) }
    for (let i = 0; i < 11; i++) { const t = 0.75 + (i * (2 * PI - 1.5)) / 10; comb({ from: [t * 0.95 + 0.1, 0.19], t, end: -0.06 - (i % 2) * 0.03, g: 1.27, wide: 0.024, thick: 0.024, wave: 0.005, phase: i, fat: rope }) }
    for (const [t, e] of [[-0.62, 0.02], [-0.32, 0.05], [0.45, 0.035]]) comb({ from: [t * 0.6, 0.19], t, end: e, g: 1.24, wide: 0.022, thick: 0.022, fat: rope })
  }][look.style ?? 0]?.()
  if (look.style === 4) tie(0, 0.08, -0.178, 0.032, -0.5)
  if (!bits.length) return ties
  const mesh = new THREE.Mesh(combed(mergeGeometries(bits.map((g) => { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); c.computeVertexNormals(); return c }))), new THREE.MeshLambertMaterial({ color: look.hair, flatShading: true, side: THREE.DoubleSide }))
  return [mesh, ...ties]
}
