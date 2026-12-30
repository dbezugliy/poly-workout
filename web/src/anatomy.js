// A low poly muscle figure: pale by default, with the trained muscles in red.
import * as THREE from 'three'
import { muscles } from './exercises.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
// [muscle, centre, radii, lean]: one side is given and mirrored. "" is bone and skin that never lights up.
const PARTS = [
  ['', [0, 1.2, 0], [0.155, 0.27, 0.085]], ['', [0, 0.95, 0], [0.15, 0.11, 0.09]], ['', [0, 1.52, 0], [0.05, 0.09, 0.05]],
  ['', [0, 1.7, 0.005], [0.085, 0.12, 0.1]], ['', [0, 1.62, 0.05], [0.05, 0.05, 0.055]],
  ['', [0.095, 0.7, 0], [0.065, 0.25, 0.065]], ['', [0.105, 0.29, 0.012], [0.04, 0.23, 0.042]], ['', [0.11, 0.05, 0.045], [0.045, 0.04, 0.1]],
  ['', [0.255, 1.2, 0], [0.034, 0.17, 0.036], 0.17], ['', [0.355, 0.79, 0.02], [0.028, 0.065, 0.036], 0.12],
  ['chest', [0.082, 1.33, 0.072], [0.092, 0.075, 0.05], -0.15],
  ['abs', [0.038, 1.205, 0.082], [0.037, 0.034, 0.026]], ['abs', [0.037, 1.135, 0.082], [0.036, 0.034, 0.026]], ['abs', [0.035, 1.065, 0.08], [0.034, 0.034, 0.026]], ['abs', [0.03, 0.99, 0.075], [0.03, 0.04, 0.026]],
  ['obliques', [0.118, 1.09, 0.035], [0.035, 0.105, 0.062], -0.08],
  ['shoulders', [0.205, 1.4, 0.02], [0.06, 0.078, 0.062], 0.25], ['rear', [0.185, 1.39, -0.048], [0.058, 0.055, 0.042], 0.3],
  ['biceps', [0.25, 1.23, 0.034], [0.037, 0.09, 0.037], 0.2], ['triceps', [0.262, 1.22, -0.03], [0.04, 0.105, 0.038], 0.2],
  ['forearms', [0.318, 0.98, 0.012], [0.038, 0.12, 0.042], 0.22],
  ['traps', [0.07, 1.455, -0.028], [0.085, 0.05, 0.045], -0.4], ['traps', [0.045, 1.33, -0.078], [0.055, 0.12, 0.03], 0.15],
  ['lats', [0.108, 1.2, -0.055], [0.066, 0.145, 0.05], 0.18], ['lower', [0.036, 1.05, -0.074], [0.034, 0.1, 0.03]],
  ['glutes', [0.075, 0.92, -0.068], [0.08, 0.088, 0.065]],
  ['quads', [0.13, 0.7, 0.03], [0.048, 0.19, 0.055], -0.05], ['quads', [0.08, 0.7, 0.048], [0.045, 0.19, 0.045]], ['quads', [0.062, 0.58, 0.035], [0.033, 0.075, 0.04]],
  ['hams', [0.12, 0.68, -0.045], [0.043, 0.185, 0.045]], ['hams', [0.072, 0.68, -0.045], [0.04, 0.18, 0.043]],
  ['calves', [0.128, 0.35, -0.035], [0.036, 0.115, 0.042]], ['calves', [0.085, 0.36, -0.035], [0.034, 0.1, 0.04]],
]

const RED = ['#f0230f', '#ff9c8a', '#eef0f4', '#9aa3b4'], GRAYS = ['#ffffff', '#8a8a8a', '#3a3a3a', '#262626']
export function muscleFigure(id, plain) {
  const [main, help] = muscles(id), g = new THREE.Group()
  const mats = {}
  const mat = (c) => (mats[c] ??= new THREE.MeshLambertMaterial({ color: c, flatShading: true }))
  for (const [m, c, r, lean = 0] of PARTS) for (const s of c[0] ? [1, -1] : [1]) {
    const color = (plain ? GRAYS : RED)[!m ? 3 : main.includes(m) ? 0 : help.includes(m) ? 1 : 2]
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat(color))
    mesh.position.copy(V(c[0] * s, c[1], c[2])); mesh.scale.set(...r); mesh.rotation.z = lean * s
    g.add(mesh)
  }
  return g
}
