// The basement gym, modelled from photos. x runs along the notes/projector wall, z away from it, in metres.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { flat } from './rig.js'
import { bench } from './gear.js'
import { texture, guess, isPsx, psxFlag } from './psx.js'

const W = 13, D = 9.5, H = 2.72, TOP = 3.0
const PI = Math.PI

class Build {
  /** made: what everything here is made of, when its color does not say it. */
  constructor(made) { this.parts = []; this.made = made }
  put(g, color, x, y, z, rx = 0, ry = 0, rz = 0, shade = 0.12) {
    g = g.index ? g.toNonIndexed() : g
    g.deleteAttribute('uv'); texture(g, this.made ?? guess(color))
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z))
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color)
    g.computeBoundingBox()
    const { min, max } = g.boundingBox, p = g.attributes.position
    for (let i = 0; i < n; i++) {
      // Baked soft shade towards the bottom of everything.
      const k = 1 - shade + shade * ((p.getY(i) - min.y) / Math.max(0.01, max.y - min.y))
      col.set([c.r * k, c.g * k, c.b * k], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.parts.push(g)
    return this
  }
  box(w, h, d, c, x, y, z, rx, ry, rz, s) { return this.put(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, s) }
  cyl(r, h, c, x, y, z, rx, ry, rz, n = 8, r2 = r) { return this.put(new THREE.CylinderGeometry(r2, r, h, n), c, x, y, z, rx, ry, rz) }
  geo(g, c, x, y, z, rx, ry, rz) { return this.put(g, c, x, y, z, rx, ry, rz) }
  mesh(mat, cast = true) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), mat)
    m.castShadow = cast; m.receiveShadow = true
    return m
  }
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d'); draw(g, w, h)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace
  return t
}
const sheet = (w, h, tex, x, y, z, ry = 0, basic = false) => {
  const M = basic ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new M({ map: tex, transparent: true }))
  m.position.set(x, y, z); m.rotation.y = ry
  return m
}

function smithMachine() {
  // Local space: rails at z = 0, back towards -z.
  const b = new Build(), K = '#262934', K2 = '#343846', S = '#dfe5ea'
  for (const s of [-1, 1]) {
    const x = s * 0.86
    b.box(0.1, 0.09, 1.35, K, x, 0.05, -0.2)
    b.box(0.2, 1.95, 0.42, K2, x + s * 0.06, 1.05, -0.5)
    b.box(0.14, 1.9, 0.3, '#2c303c', x + s * 0.06, 1.05, -0.5)
    b.box(0.09, 2.05, 0.09, K, x, 1.05, -0.2)
    for (let i = 0; i < 20; i++) b.box(0.012, 0.022, 0.03, '#f2f0e6', x - s * 0.046, 0.25 + i * 0.09, -0.2)
    b.box(0.26, 0.24, 0.86, K, x + s * 0.03, 2.13, -0.32)
    b.box(0.012, 0.1, 0.4, '#8d95a8', x + s * 0.165, 2.14, -0.3)
    b.cyl(0.021, 2.0, S, s * 0.72, 1.06, 0)
    b.cyl(0.008, 1.7, '#111', s * 0.7, 1.2, 0.09, 0, 0, 0, 4)
    b.box(0.09, 0.2, 0.12, K, s * 0.76, 0.42, 0.02)
    b.box(0.05, 0.04, 0.08, '#f4431f', s * 0.76, 0.52, 0.09)
    b.cyl(0.07, 0.04, '#14151c', s * 0.72, 0.16, 0.05, 0, 0, PI / 2)
  }
  b.box(1.7, 0.09, 0.1, K, 0, 1.45, -0.72)
  b.box(1.7, 0.09, 0.1, K, 0, 0.16, -0.72)
  b.box(1.76, 0.1, 0.12, K, 0, 2.2, -0.35)
  for (const s of [-1, 1]) b.box(0.06, 0.06, 0.4, K, s * 0.28, 2.2, -0.12, 0, s * 0.3)
  // hanging straps and handles on the back rail
  b.box(0.1, 0.5, 0.03, '#14151c', 0.3, 1.14, -0.65).box(0.16, 0.3, 0.05, '#14151c', -0.35, 1.3, -0.65)
  const g = new THREE.Group(); g.add(b.mesh(flat()))
  return g
}

export function buildRoom() {
  const root = new THREE.Group()
  const mat = flat()
  const single = flat({ side: THREE.FrontSide })
  const walls = {}
  const glow = (w, h, x, y, z, ry, color = '#ffcf3a') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); m.rotation.y = ry; panes.push(m); return m
  }
  const panes = [], moon = new THREE.Mesh(new THREE.CircleGeometry(0.15, 9), new THREE.MeshBasicMaterial({ color: '#fffdf0', fog: false }))
  moon.position.set(2.58, 1.88, 0.045)

  // ---- floor: painted concrete, black rubber in the gym corner
  const f = new Build('concrete')
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) f.box(W / 6 - 0.012, 0.1, D / 4 - 0.012, (i + j) % 2 ? '#b9c3cf' : '#c3ccd6', (i + 0.5) * W / 6, -0.05, (j + 0.5) * D / 4, 0, 0, 0, 0)
  f.box(W, 0.02, D, '#8a94a3', W / 2, -0.09, D / 2)
  f.made = 'rubber'
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) f.box(1.18, 0.02, 1.18, (i + j) % 2 ? '#2d303d' : '#292c38', 0.75 + i * 1.19, 0.008, 0.72 + j * 1.19, 0, 0, 0, 0)
  // three mats, long side towards the projector
  f.box(0.72, 0.02, 1.95, '#6e7487', 6.15, 0.012, 3.75).box(0.72, 0.025, 1.95, '#4fdcc6', 7.05, 0.014, 3.75).box(0.72, 0.02, 1.95, '#4a4452', 7.95, 0.012, 3.75)
  root.add(f.mesh(mat, false))

  // ---- walls. Only their inside is drawn, so the camera can pass behind them.
  const wall = (name, nx, nz, make) => {
    const g = new THREE.Group(); g.userData = { nx, nz }; make(g); walls[name] = g; root.add(g)
  }
  const plane = (w, h, x, y, z, ry, c) => {
    const p = new THREE.PlaneGeometry(w, h, Math.ceil(w / 1.6), 2)
    const b = new Build('plaster').put(p, c, x, y, z, 0, ry, 0, 0.22)
    return b.mesh(single, false)
  }

  wall('north', 0, 1, (g) => {
    g.add(plane(W, TOP, W / 2, TOP / 2, 0, 0, '#eef0ea'))
    const b = new Build()
    for (let i = 1; i < 16; i++) b.box(0.012, H, 0.012, '#d3d8d4', i * 0.81, H / 2, 0)
    // window frames
    for (const [x, w] of [[2.35, 0.95], [9.7, 0.6], [11.4, 0.6]]) {
      b.box(w + 0.16, 1.16, 0.04, '#7d8794', x, 1.62, 0.01)
      g.add(glow(w, 1.0, x, 1.62, 0.04, 0))
      b.box(0.04, 1.0, 0.05, '#f7f5ee', x, 1.62, 0.05).box(w, 0.04, 0.05, '#f7f5ee', x, 1.62, 0.05)
    }
    g.add(moon)
    // electrical panel and conduit
    b.box(0.36, 0.8, 0.12, '#8d99a8', 10.55, 1.7, 0.07).box(0.3, 0.7, 0.14, '#77838f', 10.9, 1.62, 0.08)
    for (let i = 0; i < 4; i++) b.cyl(0.018, 0.7, '#c9d0d8', 10.45 + i * 0.1, 2.4, 0.06, 0, 0, 0, 5)
    b.cyl(0.02, 4.6, '#c9d0d8', 2.6, 2.6, 0.06, 0, 0, PI / 2, 5).cyl(0.02, 1.4, '#c9d0d8', 0.95, 1.9, 0.06, 0, 0, 0, 5).box(0.12, 0.17, 0.07, '#98a2ad', 0.95, 1.15, 0.05)
    // speakers, tv stand with amp, fan
    b.box(0.34, 0.95, 0.34, '#22242e', 4.75, 0.48, 0.3).box(0.34, 0.95, 0.34, '#22242e', 9.3, 0.48, 0.3)
    b.box(1.35, 0.07, 0.55, '#d98033', 6.9, 0.58, 0.36).box(1.3, 0.27, 0.5, '#e8923f', 6.9, 0.16, 0.36).box(0.05, 0.56, 0.52, '#c56f28', 6.25, 0.3, 0.36).box(0.05, 0.56, 0.52, '#c56f28', 7.55, 0.3, 0.36).box(0.05, 0.3, 0.5, '#c56f28', 6.9, 0.42, 0.36)
    for (const x of [6.58, 7.22]) b.box(0.22, 0.025, 0.03, '#4a4f5c', x, 0.2, 0.63)
    b.box(0.55, 0.14, 0.36, '#1b1e2e', 6.7, 0.69, 0.36).box(0.48, 0.09, 0.3, '#2b2e3a', 6.7, 0.8, 0.36).box(0.26, 0.08, 0.18, '#e6c07a', 7.3, 0.65, 0.4)
    b.cyl(0.2, 0.04, '#22242e', 5.55, 0.03, 0.75).cyl(0.02, 1.0, '#22242e', 5.55, 0.5, 0.75).cyl(0.31, 0.12, '#22242e', 5.55, 1.15, 0.75, PI / 2, 0, 0.5, 10).cyl(0.27, 0.13, '#59617a', 5.55, 1.15, 0.755, PI / 2, 0, 0.5, 10).cyl(0.06, 0.16, '#18a0ff', 5.55, 1.15, 0.76, PI / 2, 0, 0, 6)
    // projector screen case
    b.box(2.75, 0.1, 0.1, '#f7f5ee', 6.75, 2.42, 0.12).box(2.6, 0.03, 0.03, '#d8dcda', 6.75, 0.93, 0.12)
    // black box on wood slats
    b.box(0.95, 0.5, 0.6, '#20222c', 1.55, 0.33, 0.55).box(0.2, 0.012, 0.1, '#ffc62b', 1.6, 0.585, 0.55).box(1.2, 0.07, 0.07, '#d9a566', 1.55, 0.05, 0.36).box(1.2, 0.07, 0.07, '#d9a566', 1.55, 0.05, 0.76)
    // dumbbell corner on its rubber mat
    b.box(1.35, 0.02, 1.0, '#292c38', 8.42, 0.012, 0.75)
    const db = (x0, z, r, l, c, ry) => { const x = x0 - 0.95; for (const s of [-1, 1]) b.cyl(r, r * 1.3, c, x + Math.cos(ry) * s * l, r, z - Math.sin(ry) * s * l, 0, ry, PI / 2, 6); b.cyl(0.015, l * 2, '#c9d0d8', x, r, z, 0, ry, PI / 2, 5) }
    db(8.85, 0.75, 0.085, 0.13, '#2b2e3a', 1.5); db(9.08, 0.78, 0.08, 0.13, '#2b2e3a', 1.55); db(9.4, 0.5, 0.06, 0.12, '#2b2e3a', 0.1); db(9.7, 0.45, 0.06, 0.11, '#2b2e3a', -0.7)
    db(9.45, 0.95, 0.055, 0.1, '#8b919c', 1.5); db(9.6, 0.97, 0.055, 0.1, '#8b919c', 1.5); db(9.45, 1.3, 0.06, 0.1, '#4a4f5c', 1.5); db(9.62, 1.32, 0.06, 0.1, '#4a4f5c', 1.5)
    db(8.5, 1.15, 0.05, 0.08, '#ff9d1f', 1.3); db(8.64, 1.18, 0.05, 0.08, '#ff9d1f', 1.3); db(9.85, 0.95, 0.04, 0.07, '#ff9fb6', 1.3); db(9.96, 1.02, 0.04, 0.07, '#ff9fb6', 1.3); db(10.25, 0.55, 0.07, 0.1, '#a05fd6', 0.7)
    for (const [x, z, c] of [[9.05, 0.42, '#3b3f4d'], [9.95, 0.68, '#3b3f4d'], [9.2, 1.05, '#4f9fe0'], [9.12, 0.62, '#1f9a86']]) b.geo(new THREE.IcosahedronGeometry(0.1, 0), c, x - 0.95, 0.1, z).geo(new THREE.TorusGeometry(0.055, 0.016, 4, 7), '#aab2b8', x - 0.95, 0.22, z)
    // basket and shoes
    b.cyl(0.2, 0.4, '#b9803f', 5.05, 0.2, 0.95, 0, 0, 0, 8, 0.25).cyl(0.255, 0.05, '#6d4522', 5.05, 0.3, 0.95, 0, 0, 0, 8, 0.262)
    b.box(0.1, 0.08, 0.27, '#f7f5ee', 5.4, 0.05, 1.3, 0, 0.7).box(0.1, 0.08, 0.27, '#18a0ff', 5.55, 0.05, 1.15, 0, 0.6).box(0.1, 0.08, 0.27, '#22242e', 5.62, 0.05, 1.4, 0, 0.8)
    g.add(b.mesh(mat))
    g.add(sheet(1.35, 1.5, notesTexture(), 3.72, 1.5, 0.03))
  })

  wall('west', 1, 0, (g) => {
    g.add(plane(D, TOP, 0, TOP / 2, D / 2, PI / 2, '#e6e9e6'))
    const b = new Build()
    for (let i = 1; i < 12; i++) b.box(0.012, H, 0.012, '#cfd5d2', 0, H / 2, i * 0.8)
    b.box(0.05, 0.06, D, '#cfd5d2', 0.02, 0.03, D / 2)
    b.cyl(0.05, 2.6, '#f2f0e6', 0.16, 1.35, 0.35, 0, 0, 0, 7).cyl(0.06, 0.2, '#22242e', 0.16, 0.7, 0.35, 0, 0, 0, 7).cyl(0.055, 0.08, '#46c35a', 0.16, 1.05, 0.35, 0, 0, 0, 7)
    b.cyl(0.32, 0.03, '#22242e', 0.45, 0.02, 0.45, 0, 0, 0, 9)
    b.box(0.3, 0.42, 0.24, '#f4431f', 0.3, 0.22, 0.95).box(0.31, 0.12, 0.25, '#f7f5ee', 0.3, 0.2, 0.95)
    // 25 lb plates lying on the rubber
    for (const [x, z] of [[1.75, 5.15], [2.1, 5.35]]) b.cyl(0.2, 0.04, '#9aa3a6', x, 0.045, z, 0, 0, 0, 12).cyl(0.05, 0.06, '#59607a', x, 0.05, z)
    // the wood post, then the old kitchen corner: cabinets, counter, freezer, fridge and wine rack
    const O = '#c8803c', O2 = '#e0994f', doors = (x, y, z, w, h, n) => { for (let i = 0; i < n; i++) b.box(0.02, h - 0.08, w / n - 0.05, O2, x, y, z - w / 2 + (i + 0.5) * w / n).box(0.02, 0.05, 0.02, '#e9ecec', x + 0.02, y - h / 2 + 0.12, z - w / 2 + (i + 0.5) * w / n + 0.1) }
    b.box(0.14, H, 0.14, '#dba766', 0.1, H / 2, 6.3)
    b.box(0.34, 0.8, 0.7, O, 0.22, 1.95, 6.85); doors(0.4, 1.95, 6.85, 0.7, 0.8, 2)
    b.box(0.34, 0.5, 1.5, O, 0.22, 2.1, 7.95); doors(0.4, 2.1, 7.95, 1.5, 0.5, 3)
    b.box(1.35, 0.06, 0.75, '#f0dcbc', 0.75, 0.93, 6.75).box(1.35, 0.05, 0.04, '#d98033', 0.75, 0.9, 6.36).box(0.65, 0.9, 0.6, O, 0.42, 0.45, 6.75).box(0.3, 0.12, 0.24, '#22242e', 0.45, 1.02, 6.75)
    b.box(0.7, 0.85, 1.05, '#e8e2cc', 0.4, 0.43, 7.75).box(0.72, 0.05, 1.07, '#f4efdd', 0.4, 0.88, 7.75)
    b.box(0.55, 0.8, 0.52, '#aab2bd', 0.32, 0.4, 8.6).box(0.55, 0.42, 0.52, '#bfc6cf', 0.32, 1.03, 8.6).box(0.03, 0.3, 0.03, '#22242e', 0.61, 0.6, 8.42).box(0.03, 0.2, 0.03, '#22242e', 0.61, 1.0, 8.42)
    b.box(0.32, 0.26, 0.4, '#7ac143', 1.75, 0.13, 6.75).box(0.5, 0.3, 0.4, '#f7f5ee', 1.3, 0.15, 6.2)
    for (let i = 0; i < 6; i++) b.cyl(0.035, 0.2, i % 2 ? '#2f5a34' : '#b6d94c', 1.65 + (i % 3) * 0.1, 0.35, 6.68 + Math.floor(i / 3) * 0.13, 0, 0, 0, 5)
    g.add(b.mesh(mat))
  })

  wall('east', -1, 0, (g) => {
    g.add(plane(D, TOP, W, TOP / 2, D / 2, -PI / 2, '#e6e9e6'))
    const b = new Build(), pipe = '#7a3f2c'
    b.cyl(0.025, 1.2, pipe, W - 0.1, 2.1, 0.8, 0, 0, 0, 6).cyl(0.025, 1.6, pipe, W - 0.1, 1.9, 1.25, 0, 0, 0, 6).cyl(0.025, 0.45, pipe, W - 0.1, 1.5, 1.02, PI / 2, 0, 0, 6).geo(new THREE.IcosahedronGeometry(0.09, 0), '#e9ecec', W - 0.12, 1.08, 1.1)
    b.cyl(0.07, 1.0, '#f7f5ee', W - 0.14, 2.2, 4.3, 0, 0, 0, 8).cyl(0.07, 0.3, '#f7f5ee', W - 0.1, 1.72, 4.3, 0, 0, PI / 2, 8).cyl(0.09, 0.95, '#f4efe2', W - 0.3, 2.12, 5.35, 0, 0, 0, 8).cyl(0.09, 0.5, '#f4efe2', W - 0.2, 1.62, 5.35, 0, 0, PI / 2, 8).cyl(0.05, 1.0, '#f4efe2', W - 0.12, 2.1, 5.0, 0.5, 0, 0, 7)
    b.box(0.07, 0.15, 0.1, '#98a2ad', W - 0.05, 1.3, 5.4).cyl(0.015, 1.3, '#c9d0d8', W - 0.04, 2, 5.4, 0, 0, 0, 5)
    g.add(b.mesh(mat))
  })

  wall('south', 0, -1, (g) => {
    // opening for the stairs between x 3 and 4.3
    const o0 = 3, o1 = 4.3, top = 2.35, base = 0.2
    g.add(plane(o0, TOP, o0 / 2, TOP / 2, D, PI, '#8f98a3'), plane(W - o1, TOP, (W + o1) / 2, TOP / 2, D, PI, '#d8c6a4'), plane(o1 - o0, TOP - top, (o0 + o1) / 2, (TOP + top) / 2, D, PI, '#7a3a2c'))
    const b = new Build()
    // cinder block side
    b.made = 'block'
    for (let r = 0; r < 12; r++) for (let i = 0; i < 6; i++) b.box(0.47, 0.205, 0.02, ['#8d97a3', '#98a2ae', '#848e9a'][(r * 2 + i) % 3], 0.25 + i * 0.5 + (r % 2 ? -0.1 : 0), 0.12 + r * 0.222, D, 0, 0, 0, 0)
    b.made = null
    // water heater and the two furnaces with their ducts
    b.cyl(0.27, 1.35, '#cfd5da', 1.0, 0.75, D - 0.4, 0, 0, 0, 10).cyl(0.05, 1.0, '#aab2bd', 1.0, 1.9, D - 0.4, 0, 0, 0, 7).box(0.2, 0.3, 0.02, '#f7f5ee', 1.0, 0.9, D - 0.68)
    for (const x of [1.62, 2.42]) {
      b.box(0.5, 1.0, 0.55, '#77808e', x, 0.5, D - 0.32).box(0.5, 0.45, 0.55, '#a9b2bd', x, 1.22, D - 0.32).box(0.46, 0.36, 0.12, '#eceff0', x, 1.65, D - 0.62).box(0.5, 1.0, 0.5, '#aeb8c4', x, 2.2, D - 0.3)
      b.cyl(0.02, 1.1, '#f7f5ee', x + 0.2, 0.62, D - 0.64, 0, 0, 0, 5).box(0.09, 0.05, 0.02, '#ff9d1f', x - 0.08, 1.4, D - 0.6)
    }
    b.cyl(0.02, 1.4, '#f7f5ee', 2.0, 0.05, D - 0.66, 0, 0, PI / 2, 5)
    // workbench with its clutter, stool and the folding stand
    b.box(1.9, 0.06, 0.75, '#d9b37c', 6.2, 0.95, D - 0.5).box(1.9, 0.16, 0.7, '#6d7684', 6.2, 0.84, D - 0.5)
    for (const x of [5.32, 7.08]) for (const z of [D - 0.2, D - 0.82]) b.box(0.1, 0.8, 0.1, '#6d7684', x, 0.4, z)
    b.cyl(0.07, 0.3, '#fbfaf4', 6.95, 1.13, D - 0.5).cyl(0.05, 0.05, '#2a6cf0', 6.7, 1.0, D - 0.6).box(0.12, 0.25, 0.12, '#22242e', 6.1, 1.1, D - 0.3).cyl(0.03, 0.22, '#18a0ff', 5.85, 1.09, D - 0.4).box(0.3, 0.06, 0.18, '#d23a2a', 6.4, 1.01, D - 0.3).box(0.5, 0.03, 0.3, '#b98950', 6.0, 1.0, D - 0.65).box(0.06, 0.09, 0.06, '#ffc62b', 6.3, 1.03, D - 0.6)
    b.box(0.5, 0.42, 0.34, '#f7f5ee', 6.0, 0.21, D - 0.6).box(0.4, 0.34, 0.3, '#c98d50', 6.55, 0.17, D - 0.6)
    b.box(0.46, 0.08, 0.46, '#22242e', 7.0, 0.72, D - 1.35).box(0.44, 0.6, 0.06, '#2b2e3a', 7.0, 1.12, D - 1.6).cyl(0.03, 0.6, '#14151c', 7.0, 0.4, D - 1.35)
    b.geo(new THREE.TorusGeometry(0.22, 0.014, 4, 10), '#14151c', 7.0, 0.3, D - 1.35, PI / 2)
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.box(0.3, 0.04, 0.04, '#14151c', 7 + Math.cos(a) * 0.15, 0.08, D - 1.35 - Math.sin(a) * 0.15, 0, a) }
    b.box(0.5, 0.05, 0.4, '#b9bfc8', 4.85, 0.75, D - 0.4).box(0.05, 0.8, 0.3, '#22242e', 4.68, 0.38, D - 0.4, 0, 0, 0.12).box(0.05, 0.8, 0.3, '#22242e', 5.02, 0.38, D - 0.4, 0, 0, -0.12).box(0.36, 0.5, 0.26, '#8d95a0', 4.9, 1.02, D - 0.38).box(0.1, 0.1, 0.32, '#f4661f', 4.62, 0.05, D - 0.4)
    b.box(0.85, 1.25, 0.08, '#1b1c24', 7.75, 0.63, D - 0.45, 0.1).box(0.7, 1.6, 0.05, '#b8672c', 8.35, 0.8, D - 0.22, 0.08).box(0.5, 1.3, 0.04, '#dcb277', 8.7, 0.65, D - 0.3, 0.1)
    // bare studs on the other side
    for (let i = 0; i < 9; i++) b.box(0.05, H, 0.1, '#e0ac6c', o1 + 0.05 + i * 0.45, H / 2, D - 0.04)
    b.box(4, 0.05, 0.1, '#e0ac6c', o1 + 2, top + 0.2, D - 0.04).box(0.1, 0.15, 0.03, '#f7f5ee', o1 + 0.2, 1.2, D - 0.1).cyl(0.012, 1.3, '#c9d0d8', o1 + 0.18, 1.95, D - 0.1, 0, 0, 0, 5).cyl(0.012, 1.3, '#c9d0d8', o1 + 0.23, 1.95, D - 0.1, 0, 0, 0, 5)
    g.add(b.mesh(mat))
    // stairwell
    const s = new Build(), T = '#eda878'
    s.box(4, 0.3, 1.3, '#b96a35', o0 + 1.9, -0.13, D + 0.62).box(o1 - o0 + 0.1, base, 1.25, T, (o0 + o1) / 2, base / 2, D + 0.57).box(o1 - o0 + 0.06, 0.035, 0.06, '#b96a35', (o0 + o1) / 2, base - 0.012, D - 0.05)
    for (let i = 0; i < 9; i++) s.box(0.28, 0.2 * (i + 1), 1.05, i % 2 ? '#dd9562' : '#e8a06a', o1 + 0.14 + i * 0.27, base + 0.1 * (i + 1), D + 0.62).box(0.3, 0.03, 1.07, '#b96a35', o1 + 0.13 + i * 0.27, base + 0.2 * (i + 1), D + 0.62)
    s.box(4, 3.4, 0.05, '#ffcf9c', o0 + 1.9, 1.9, D + 1.16).box(0.05, 3, 1.2, '#f2b98a', o0 - 0.02, 1.5, D + 0.6)
    s.box(2.3, 0.05, 0.05, '#c0672c', o1 + 0.55, 1.85, D + 1.08, 0, 0, 0.62)
    g.add(s.mesh(mat))
    const bulb = new THREE.PointLight('#ffb45e', 2.2, 4, 1.4); bulb.position.set(3.7, 2.2, D + 0.4); g.add(bulb)
  })

  // ---- ceiling: joists, steel beams, projector, ducts
  const c = new Build()
  c.box(W, 0.03, D, '#9a5f30', W / 2, H + 0.26, D / 2, 0, 0, 0, 0)
  for (let i = 0; i < 30; i++) c.box(0.05, 0.24, D, i % 2 ? '#d08f4e' : '#c58344', 0.2 + i * 0.435, H + 0.13, D / 2, 0, 0, 0, 0.4)
  c.box(4.1, 0.26, 0.16, '#6e2a28', 7.2, H - 0.1, 2.35).box(W, 0.26, 0.16, '#6e2a28', W / 2, H - 0.1, 5.65)
  c.cyl(0.075, W - 0.3, '#f4efe2', W / 2, H - 0.06, 5.35, 0, 0, PI / 2, 8)
  for (const x of [2.6, 6.2, 9.4]) c.cyl(0.095, 0.16, '#fffaf0', x, H - 0.06, 5.35, 0, 0, PI / 2, 8).cyl(0.06, 0.3, '#f4efe2', x + 0.12, H + 0.05, 5.25, 0.6, 0, 0, 7)
  for (const z of [5.0, 5.12]) c.cyl(0.03, W - 0.4, '#33363f', W / 2, H - 0.02, z, 0, 0, PI / 2, 5)
  for (const x of [2.6, 8.2]) c.cyl(0.02, 4.4, '#c9d0d8', x, H - 0.03, 3.2, PI / 2, 0, 0, 5)
  for (let i = 0; i < 9; i++) c.box(1.05, 0.26, 1.0, i % 2 ? '#c3ccd6' : '#d3dbe3', 2.0 + i * 1.07, H - 0.06, 7.9, 0, 0, 0, 0.2).box(0.03, 0.3, 1.04, '#9aa6b3', 2.52 + i * 1.07, H - 0.06, 7.9)
  c.cyl(0.12, 2.3, '#c9d3dc', 0.6, H - 0.06, 7.2, PI / 2, 0, 0, 9).cyl(0.1, 1.6, '#c9d3dc', 9.8, H - 0.04, 6.7, PI / 2, 0, 0.5, 9)
  c.box(0.36, 0.13, 0.3, '#f2f4f2', 6.9, 2.38, 2.75).cyl(0.02, 0.3, '#c9d0d8', 6.9, 2.55, 2.75).cyl(0.05, 0.03, '#18a0ff', 6.8, 2.38, 2.59, PI / 2)
  for (const [x, z] of [[3.1, 6.9], [7.9, 6.7], [11.4, 6.4]]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.06, 10), new THREE.MeshBasicMaterial({ color: '#fffbe6' })); d.position.set(x, H - 0.08, z); root.add(d) }
  const ceiling = c.mesh(mat, false); ceiling.receiveShadow = false
  root.add(ceiling)

  // ---- loose things
  const r = new Build()
  for (const [x, z] of [[5.4, 2.35], [5.4, 5.65], [9.0, 2.35], [9.0, 5.65]]) r.cyl(0.055, H - 0.15, '#aab4c0', x, (H - 0.15) / 2, z, 0, 0, 0, 9).box(0.24, 0.02, 0.24, '#8a94a3', x, 0.015, z)
  // pull-up bar on its white brackets
  r.cyl(0.024, 1.36, '#22242e', 3.4, 2.14, 2.2, 0, 0, PI / 2, 7)
  for (const s of [-1, 1]) r.box(0.06, 0.62, 0.06, '#fbfaf4', 3.4 + s * 0.66, 2.4, 2.2)
  const b = new Build()   // on their own, so cable work can hide them from the camera's path
  b.box(0.05, 0.42, 0.02, '#ffc62b', 2.86, 1.95, 2.19, 0, 0, 0.03).box(0.05, 0.42, 0.02, '#e8ac14', 2.9, 1.95, 2.23, 0, 0, -0.03).box(0.08, 1.0, 0.02, '#6a3fa8', 3.96, 1.65, 2.2)
  // ping pong table
  r.box(1.5, 0.05, 2.7, '#2f49b8', 11.6, 0.76, 3.1).box(1.52, 0.012, 0.03, '#fff', 11.6, 0.79, 1.77).box(0.02, 0.012, 2.7, '#fff', 11.6, 0.79, 3.1).box(1.7, 0.15, 0.015, '#22242e', 11.6, 0.86, 3.1)
  for (const [x, z] of [[10.95, 2], [12.25, 2], [10.95, 4.2], [12.25, 4.2]]) r.box(0.06, 0.74, 0.06, '#1b2a6b', x, 0.37, z)
  // big tv boxes
  r.box(0.24, 1.15, 1.95, '#c98d50', 9.95, 0.58, 1.75).box(0.2, 0.85, 1.25, '#d49a5c', 10.0, 0.43, 3.3)
  // sofa facing the screen, armchair, folding chair
  const sofa = (x, z, w, ry) => {
    const q = new THREE.Matrix4().makeRotationY(ry), p = (lx, lz) => { const v = new THREE.Vector3(lx, 0, lz).applyMatrix4(q); return [x + v.x, z + v.z] }
    const bx = (bw, h, d, col, lx, y, lz) => { const [X, Z] = p(lx, lz); r.box(bw, h, d, col, X, y, Z, 0, ry) }
    bx(w, 0.12, 0.8, '#77706a', 0, 0.24, 0); bx(w - 0.2, 0.16, 0.7, '#d8c9ae', 0, 0.38, 0.03); bx(w, 0.6, 0.12, '#8a827a', 0, 0.55, -0.4); bx(w - 0.2, 0.36, 0.14, '#e2d5bc', 0, 0.62, -0.28)
    for (const s of [-1, 1]) { bx(0.1, 0.5, 0.85, '#8a827a', s * (w / 2 - 0.05), 0.42, 0); bx(0.05, 0.2, 0.7, '#59555a', s * (w / 2 - 0.1), 0.1, 0) }
  }
  sofa(7.6, 7.5, 2.3, PI); sofa(5.2, 7.7, 1.0, PI - 0.6)
  r.box(0.42, 0.04, 0.4, '#a9b0b6', 9.6, 0.45, 6.9, 0, 0.4).box(0.42, 0.4, 0.04, '#a9b0b6', 9.7, 0.75, 7.1, 0, 0.4)
  for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) r.cyl(0.012, 0.45, '#6e7682', 9.6 + dx, 0.22, 6.9 + dz, 0, 0, 0, 4)
  for (const [x, z, ry] of [[10.35, 4.7, 1.9], [10.45, 5.4, 1.6]]) {
    const q = new THREE.Matrix4().makeRotationY(ry), bx = (w, h, d, col, lx, y, lz, rx = 0) => { const v = new THREE.Vector3(lx, 0, lz).applyMatrix4(q); r.geo(new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationX(rx)), col, x + v.x, y, z + v.z, 0, ry) }
    bx(0.5, 0.03, 0.48, '#dcc89c', 0, 0.42, 0); bx(0.5, 0.6, 0.03, '#e6d4aa', 0, 0.75, -0.3, -0.22)
    for (const s of [-1, 1]) { bx(0.03, 0.62, 0.03, '#22242e', s * 0.27, 0.31, 0.22); bx(0.03, 0.42, 0.03, '#22242e', s * 0.27, 0.21, -0.22); bx(0.04, 0.03, 0.5, '#22242e', s * 0.27, 0.63, 0) }
  }
  // the pile of boxes
  const cols = ['#c98d50', '#d9a05f', '#b87c40', '#f2f0e6', '#ffc62b', '#d9a05f', '#23262f', '#c98d50', '#f4431f']
  for (let i = 0; i < 16; i++) { const s = 0.42 + ((i * 7) % 5) * 0.06; r.box(s, s * 0.9, s, cols[i % 9], 10.6 + (i % 5) * 0.5, s * 0.45 + Math.floor(i / 9) * 0.5, 7.5 + (i % 3) * 0.55, 0, ((i * 13) % 7) * 0.08) }
  // step raiser resting on the floor, exercise ball, ab wheel
  r.cyl(0.09, 0.05, '#22242e', 5.75, 0.09, 2.7, 0, 0, PI / 2, 10).cyl(0.012, 0.26, '#8d95a8', 5.75, 0.09, 2.7, 0, 0, PI / 2, 5)
  r.cyl(0.085, 0.95, '#2a6cf0', 6.85, 0.1, 0.8, 0, 0, PI / 2, 9)
  root.add(r.mesh(mat))
  const bands = b.mesh(mat); root.add(bands)

  const machine = smithMachine(); machine.position.set(1.25, 0, 2.2); machine.rotation.y = PI / 2; root.add(machine)
  const spare = bench(0); spare.position.set(3.15, 0, 5.2); spare.rotation.y = PI / 2; root.add(spare)

  // ---- art on the tv boxes and the live projector screen
  const art = canvasTex(64, 40, (g, w, h) => { for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { g.fillStyle = ['#3a6fae', '#5fa08a', '#7f6fc0', '#2f5a8a', '#86b6c8'][(x * 3 + y * 5 + ((x * y) % 7)) % 5]; g.fillRect(x, y, 4, 4) } g.fillStyle = '#ff8fc0'; for (const [x, y] of [[12, 24], [40, 30], [28, 14]]) g.fillRect(x, y, 6, 4); g.fillStyle = '#1b1e2e'; g.fillRect(50, 0, 14, 40) })
  root.add(sheet(1.85, 1.05, art, 9.82, 0.6, 1.75, -PI / 2))
  const art2 = canvasTex(48, 32, (g, w, h) => { g.fillStyle = '#d49a5c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1e2e'; g.fillRect(8, 6, 32, 18); g.fillStyle = '#ff9d1f'; g.fillRect(10, 8, 28, 14); g.fillStyle = '#18a0ff'; g.fillRect(14, 12, 9, 6); g.fillStyle = '#f4431f'; g.fillRect(26, 11, 8, 8) })
  root.add(sheet(1.2, 0.8, art2, 9.89, 0.43, 3.3, -PI / 2))

  const screenTex = canvasTex(256, 144, () => {})
  const screen = sheet(2.6, 1.46, screenTex, 6.75, 1.66, 0.13, 0, true)
  walls.north.add(screen)
  const drawScreen = (title, sub, color) => {
    const g = screenTex.image.getContext('2d')
    g.fillStyle = color; g.fillRect(0, 0, 256, 144)
    g.save(); g.translate(128, 160); g.fillStyle = 'rgba(255,255,255,.28)'
    for (let i = 0; i < 14; i++) { g.rotate(PI / 7); g.beginPath(); g.moveTo(0, 0); g.lineTo(300, -10); g.lineTo(300, 14); g.fill() }
    g.restore()
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#1b1e2e'; g.lineWidth = 6; g.lineJoin = 'round'
    const fit = (t, size, y) => { do { g.font = `${size}px ${isPsx() ? '"DotGothic16"' : '"Zen Dots"'}, sans-serif`; size-- } while (g.measureText(t).width > 232 && size > 8); g.strokeText(t, 128, y); g.fillText(t, 128, y) }
    fit(title.toUpperCase(), 34, 72); fit(sub, 22, 112)
    g.fillStyle = '#1b1e2e'; g.fillRect(0, 0, 256, 4); g.fillRect(0, 140, 256, 4); g.fillRect(0, 0, 4, 144); g.fillRect(252, 0, 4, 144)
    screenTex.needsUpdate = true
  }
  drawScreen('GYM', "LET'S GO", '#18a0ff')

  const air = atmosphere(); root.add(air.group)
  /** Sun or moon behind the windows. */
  const night = (on) => { panes.forEach((m) => m.material.color.set(on ? '#5d6ee0' : '#ffcf3a')); moon.visible = on; air.night(on) }
  night(false)
  return { root, air, night, walls, spare, bands, drawScreen, size: { W, D, H }, cull(cam) {
    walls.north.visible = cam.z > 0.15; walls.south.visible = cam.z < D - 0.15
    walls.west.visible = cam.x > 0.15; walls.east.visible = cam.x < W - 0.15
  } }
}

/** Sunlight or moonlight falling in through the windows, and dust hanging in it. */
function atmosphere() {
  const group = new THREE.Group(), beams = [[], []], floor = [[], []], hue = { value: new THREE.Color() }
  const quad = ([pos, col], a, b, c, d, ka, kb) => { for (const [p, k] of [[a, ka], [b, ka], [c, kb], [a, ka], [c, kb], [d, kb]]) { pos.push(p.x, p.y, p.z); col.push(k) } }
  const at = (x, y, dir, l) => new THREE.Vector3(x, y, 0.06).addScaledVector(dir, l)
  for (const [x, w, lean] of [[2.35, 0.95, -0.3], [9.7, 0.6, -0.8], [11.4, 0.6, -0.8]]) {
    const dir = new THREE.Vector3(lean, -0.62, 1)
    // The window bars split the light into four beams.
    for (const [x0, x1] of [[x - w / 2, x - 0.03], [x + 0.03, x + w / 2]]) for (const [y0, y1] of [[1.12, 1.59], [1.65, 2.12]]) {
      const end = (y) => (y - 0.035) / 0.62, A = at(x0, y1, dir, 0), B = at(x1, y1, dir, 0), C = at(x1, y0, dir, 0), D2 = at(x0, y0, dir, 0)
      const a = at(x0, y1, dir, end(y1)), b = at(x1, y1, dir, end(y1)), c = at(x1, y0, dir, end(y0)), d = at(x0, y0, dir, end(y0))
      quad(beams, A, B, b, a, 0.2, 0.03); quad(beams, D2, C, c, d, 0.2, 0.03); quad(beams, A, D2, d, a, 0.2, 0.03); quad(beams, B, C, c, b, 0.2, 0.03)
      quad(floor, a, b, c, d, 0.42, 0.42)
    }
  }
  const add = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }
  // Beams thin out close to the camera, so passing through one never washes out the picture.
  const light = ([pos, col], near, far) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(col, 1))
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, ...add, uniforms: { hue, psx: psxFlag, power: { value: 1 }, range: { value: new THREE.Vector2(near, far) } },
      vertexShader: 'attribute float glow; varying float c; varying vec3 p; void main(){ c = glow; vec4 q = modelViewMatrix * vec4(position, 1.); p = q.xyz; gl_Position = projectionMatrix * q; }',
      fragmentShader: 'uniform float power, psx; uniform vec3 hue; uniform vec2 range; varying float c; varying vec3 p; void main(){ gl_FragColor = vec4(hue * c * power * smoothstep(range.x, range.y, length(p)), 1.); if (psx > .5) { vec3 k = pow(hue, vec3(.45)) * c * power * smoothstep(range.x, range.y, length(p)) * .8; ivec2 q = ivec2(gl_FragCoord.xy) & 1; gl_FragColor = vec4(floor(k * 31. + (q.x == q.y ? .75 : .25)) / 31., 1.); } }' })
    group.add(new THREE.Mesh(g, m)); return m.uniforms.power
  }
  const beam = light(beams, 1.6, 5), patch = light(floor, 0, 0.5)
  const N = 150, S = [5.4, 2.4, 5.4], seed = Float32Array.from({ length: N * 4 }, Math.random), p = new Float32Array(N * 3)
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: '#ffe2a0', size: 0.013, opacity: 0.8, ...add }))
  // A speck right in front of the camera stays a speck.
  dust.material.onBeforeCompile = (m) => { m.vertexShader = m.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize = min(gl_PointSize, 3.);\n#include <logdepthbuf_vertex>') }
  dust.frustumCulled = false; group.add(dust)
  return { group, dust, dim(k) { beam.value = k; patch.value = 0.35 + k * 0.65 }, night(on) { hue.value.set(on ? '#8a86ff' : '#ffbf57'); dust.material.color.set(on ? '#c9d2ff' : '#ffe2a0') }, drift(t, focus) {
    // The cloud follows the camera's subject, but each speck keeps its place in the room and wraps round at the edges.
    const base = [focus.x - S[0] / 2, 0.05, focus.z - S[2] / 2]
    for (let i = 0; i < N; i++) {
      const s = seed[i * 4 + 3] * 6.283, v = [seed[i * 4] * S[0] + t * 0.05 + Math.sin(t * 0.5 + s) * 0.09, seed[i * 4 + 1] * S[1] - t * 0.028 + Math.sin(t * 0.37 + s * 2) * 0.06, seed[i * 4 + 2] * S[2] + Math.cos(t * 0.43 + s) * 0.09]
      for (let k = 0; k < 3; k++) p[i * 3 + k] = base[k] + ((((v[k] - base[k]) % S[k]) + S[k]) % S[k])
    }
    dust.geometry.attributes.position.needsUpdate = true
  } }
}

function notesTexture() {
  return canvasTex(180, 200, (g) => {
    const note = (x, y, w, h, t) => {
      g.fillStyle = 'rgba(40,50,80,.25)'; g.fillRect(x + 2, y + 2, w, h)
      g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h)
      g.fillStyle = '#b9b4e0'; g.fillRect(x, y, 4, 4); g.fillRect(x + w - 4, y, 4, 4)
      g.fillStyle = '#1b1e2e'; g.font = 'bold 8px "Chakra Petch", sans-serif'; g.textAlign = 'center'
      t.split('|').forEach((s, i, a) => g.fillText(s, x + w / 2, y + h / 2 + 3 + (i - (a.length - 1) / 2) * 8))
    }
    note(36, 4, 40, 24, 'DEAD|LIFT'); note(80, 4, 40, 24, 'FRONT|SQUATS')
    note(12, 44, 38, 22, 'BENCH|PRESS'); note(12, 68, 38, 22, 'SHLDR|PRESS'); note(76, 44, 42, 22, 'LAT PULL|DOWN'); note(76, 68, 42, 22, 'BARBELL|ROW')
    note(2, 96, 28, 18, 'DIPS'); note(33, 96, 34, 18, 'PUSH UP'); note(70, 96, 28, 18, 'V-UPS'); note(101, 96, 30, 18, 'CURLS')
    note(8, 126, 52, 26, 'SIT-UPS|x10 +20'); note(84, 126, 34, 18, 'PULL UP'); note(70, 156, 44, 24, 'STAIRWAY|TO HELL'); note(8, 164, 40, 18, 'RAISES')
    // the flask timer and the bar chart
    g.fillStyle = '#fff'; g.fillRect(136, 44, 42, 54); g.fillRect(136, 104, 42, 34)
    g.strokeStyle = '#1b1e2e'; g.lineWidth = 2
    g.fillStyle = '#39c0a8'; g.beginPath(); g.arc(157, 80, 11, 0, 7); g.fill(); g.fillStyle = '#3a2a6b'; g.beginPath(); g.arc(157, 80, 11, 0.1, PI - 0.1); g.fill()
    g.beginPath(); g.arc(157, 80, 11, -1.1, PI + 1.1); g.lineTo(152, 50); g.lineTo(162, 50); g.closePath(); g.stroke()
    ;[['#8a7fd0', 16], ['#ff9d4f', 26], ['#d8405a', 8]].forEach(([c, h], i) => { g.fillStyle = c; g.fillRect(142 + i * 11, 134 - h, 8, h) })
  })
}

// Where each kind of exercise happens. turn is the way the lifter faces. The camera circles all the way round,
// or swings around a middle angle by arc radians where a wall or the machine would block the view.
export const STATIONS = {
  smith: { x: 1.25, z: 2.2, turn: PI / 2, arc: [PI / 2, 1.1] },
  cable: { x: 1.25, z: 2.2, turn: -PI / 2, arc: [PI / 2, 1.15], facing: true },
  wall: { x: 0.02, z: 4.6, turn: PI / 2, arc: [PI / 2 - 0.15, 0.6] },
  dips: { x: 3.0, z: 4.0, turn: PI / 2 },
  mats: { x: 7.05, z: 3.8, turn: 0 },
  pullbar: { x: 3.4, z: 2.2, turn: PI, arc: [PI / 2, 1.9] },
  stairs: { x: 3.65, z: D - 0.02, turn: 0, arc: [PI, 1.0] },
}
