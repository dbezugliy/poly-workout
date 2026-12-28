// How deep cables and weights go into the body, for the form tests.
import * as THREE from 'three'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const ink = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ink), set: (o, k, v) => ((o[k] = v), true) })
globalThis.document ??= { createElement: () => ({ getContext: () => ink }), createElementNS: () => ({}) }
const { Rig, liveliness } = await import('../src/rig.js')
const { Gear } = await import('../src/gear.js')
const { clipAt } = await import('../src/exercises.js')

const lerpSpec = (spec, t) => { let i = 0; while (i < spec.length - 2 && t > spec[i + 1][0]) i++; const [a, ax, ay = ax] = spec[i], [b, bx, by = bx] = spec[i + 1], k = Math.min(1, Math.max(0, (t - a) / (b - a))); return (ax + ay) / 2 * (1 - k) + (bx + by) / 2 * k }
const nearest = (p, a, b) => { const d = V().subVectors(b, a), k = Math.min(1, Math.max(0, V().subVectors(p, a).dot(d) / d.lengthSq())); return [k, p.distanceTo(V().copy(a).addScaledVector(d, k))] }

/** Depth in metres of a point inside each part of the body, deepest part first. held: the thing is in the hands, so the grip itself is fine. */
function inside(rig, p, held) {
  const out = []
  rig.joints.forEach((j, i) => {
    const s = i ? 'right' : 'left'
    for (const [name, a, b, c, spec] of [['arm', j.S, j.E, j.W, rig.armSpec], ['leg', j.H, j.K, j.A, rig.legSpec]]) {
      const [k1, d1] = nearest(p, a, b), [k2, d2] = nearest(p, b, c)
      for (const [t, d, end] of [[k1, d1, k1 > 0], [1 + k2, d2, k2 < 1]]) {
        if (!end || (name === 'arm' && held && t > 1.72)) continue
        out.push([lerpSpec(spec, t) * 0.93 - d, `${s} ${name === 'arm' ? (t > 1 ? 'forearm' : 'upper arm') : t > 1 ? 'shin' : 'thigh'}`])
      }
    }
  })
  const R = rig.rings
  for (let i = 0; i < R.length - 1; i++) {
    const a = R[i], b = R[i + 1], d = V().subVectors(b.c, a.c), k = V().subVectors(p, a.c).dot(d) / d.lengthSq()
    if (k < 0 || k > 1) continue
    const q = V().subVectors(p, V().copy(a.c).addScaledVector(d, k)), rx = a.rx + (b.rx - a.rx) * k, ry = a.ry + (b.ry - a.ry) * k
    const e = Math.hypot(q.dot(a.x) / rx, q.dot(a.y) / ry)
    out.push([(1 - e) * Math.min(rx, ry), 'torso'])
  }
  const h = rig.head.worldToLocal(p.clone())
  out.push([(1 - Math.hypot(h.x / 0.145, (h.y + 0.005) / 0.185, h.z / 0.165)) * 0.145, 'head'])
  return out.sort((a, b) => b[0] - a[0])
}
/** Points on the surface and along the middle of a mesh. */
function samples(m) {
  const g = m.geometry, q = g.parameters, pts = []
  if (g.type === 'CylinderGeometry') for (let i = 0; i <= 12; i++) { const y = (i / 12 - 0.5) * q.height; pts.push(V(0, y, 0)); if (q.radiusTop > 0.012) for (let a = 0; a < 8; a++) pts.push(V(Math.cos(a * Math.PI / 4) * q.radiusTop, y, Math.sin(a * Math.PI / 4) * q.radiusTop)) }
  else { const p = g.attributes.position; for (let i = 0; i < p.count; i++) pts.push(V().fromBufferAttribute(p, i)) }
  return pts
}
/** Every place where a cable, bar or weight is deeper than limit inside the body: { what, part, depth, t }. */
export function clips(ex, { look, frames = 24, limit = 0.012 } = {}) {
  const rig = new Rig(look), gear = new Gear(ex), worst = {}
  const things = [[gear.bar, 'bar'], [gear.kb, 'kettlebell'], [gear.wheel, 'wheel'], ...(gear.held ?? []).map((h, i) => [h, ex.gear.handle ? 'handle' : 'weight'])].filter(([o]) => o)
  for (let f = 0; f < frames; f++) {
    const t = f / frames, [src, k] = clipAt(ex, t)
    rig.apply(liveliness(src.base, src.keys, k), t); gear.update(rig.hands, t, rig.joints)
    rig.group.updateMatrixWorld(true); gear.group.updateMatrixWorld(true)
    const note = (what, p, held) => { for (const [depth, part] of inside(rig, p, held)) { if (depth <= limit) break; const id = `${what} in ${part}`; if (depth > (worst[id]?.depth ?? 0)) worst[id] = { what, part, depth, t } } }
    for (const [o, what] of things) o.traverse((m) => { if (m.isMesh) for (const p of samples(m)) note(what, p.applyMatrix4(m.matrixWorld), true) })
    for (const c of gear.cables ?? []) {
      const len = c.line.scale.y
      for (let i = 0; i <= 60; i++) { const y = i / 60 - 0.5, p = V(0, y, 0).applyMatrix4(c.line.matrixWorld), near = (i / 60) * len; if (near > (gear.cuff ? 0.09 : 0.03)) note('cable', p, false) }
    }
  }
  return Object.values(worst).sort((a, b) => b.depth - a.depth)
}
