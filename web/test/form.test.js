import test from 'node:test'
import assert from 'node:assert/strict'
import { BY_ID, EXERCISES, clipAt } from '../src/exercises.js'

// The face is painted on a canvas, which Node doesn't have. The body needs none of it.
const ink = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ink), set: (o, k, v) => ((o[k] = v), true) })
globalThis.document = { createElement: () => ({ getContext: () => ink }), createElementNS: () => ({}) }
const { Rig, liveliness } = await import('../src/rig.js')
const { GRAY } = await import('../src/rig-look.js')
const rig = new Rig(GRAY)
const FRAMES = 24
/** Runs one exercise and hands every frame's joints (left, right) and the head to the check. */
function watch(id, check) {
  const ex = BY_ID[id]
  for (let i = 0; i < FRAMES; i++) {
    const t = i / FRAMES, [src, k] = clipAt(ex, t)
    rig.apply(liveliness(src.base, src.keys, k), t)
    // The body can roll as a whole, so measure where things really end up.
    rig.body.updateMatrix()
    const real = (p) => p.clone().applyMatrix4(rig.body.matrix)
    check(rig.joints.map((j) => Object.fromEntries(Object.entries(j).map(([n, p]) => [n, real(p)]))), real(rig.head.position), t)
  }
}
const angle = (a, b, c) => (a.clone().sub(b).angleTo(c.clone().sub(b)) * 180) / Math.PI

test('every exercise keeps a whole body, with hands and feet off the wrong side of the floor', () => {
  for (const ex of EXERCISES) watch(ex.id, (joints, head, t) => {
    for (const j of joints) for (const [name, p] of Object.entries(j)) {
      assert.ok([p.x, p.y, p.z].every(Number.isFinite), `${ex.id} ${name} at ${t}`)
      assert.ok(p.y > -0.02, `${ex.id} ${name} under the floor at ${t}: ${p.y.toFixed(3)}`)
    }
    assert.ok(head.y > 0.08, `${ex.id} head in the floor at ${t}: ${head.y.toFixed(3)}`)
  })
})

test('flies keep a soft, fixed elbow', () => {
  for (const id of ['cablefly', 'flylow', 'flyhigh', 'dbfly']) watch(id, (joints, _, t) => {
    for (const j of joints) assert.ok(angle(j.S, j.E, j.W) > 135, `${id} at ${t}`)
  })
})

test('the head never touches the bar on pull-ups and chin-ups, and clears it at the top', () => {
  for (const id of ['pullups', 'chinups']) {
    let top = -9
    watch(id, ([j], head, t) => {
      assert.ok(Math.hypot(head.y - j.W.y, head.z - j.W.z) > 0.13, `${id} at ${t}`)
      top = Math.max(top, head.y - j.W.y)
    })
    assert.ok(top > 0.12, `${id} top ${top}`)
  }
})

test('russian twists and knee-in crunches stay off the floor', () => {
  watch('twist', (joints) => joints.forEach((j) => assert.ok(j.A.y > 0.12)))
  watch('kneein', (joints) => joints.forEach((j) => assert.ok(j.W.y > 0.2 && j.A.y > 0.1)))
})

test('step-ups always keep a foot on the step or the floor', () => {
  let last
  watch('stepup', (joints, _, t) => {
    const now = joints.map((j) => j.A.clone())
    if (last) assert.ok(now.some((p, i) => p.distanceTo(last[i]) < 0.06), `both feet moving at ${t}`)
    last = now
  })
})

const { clips } = await import('../dev/clip.js')
test('no cable, bar or weight goes through the body', () => {
  for (const ex of EXERCISES) assert.deepEqual(clips(ex, { look: GRAY }).map((c) => `${c.what} in ${c.part}, ${(c.depth * 100).toFixed(1)} cm at ${c.t.toFixed(2)}`), [], ex.id)
})
const { FINISHES, pickFinish, FINISH_NAMES } = await import('../src/finish.js')
test('one workout has one celebration, every one can come up, and none comes twice in a row', () => {
  for (const friend of [false, true]) {
    const all = Object.keys(FINISHES).filter((k) => !!FINISHES[k].duo === friend), got = new Set()
    for (let i = 0; i < 200; i++) { const k = pickFinish(i / 200, null, friend); assert.equal(k, pickFinish(i / 200, null, friend)); assert.notEqual(pickFinish(i / 200, k, friend), k); got.add(k) }
    assert.deepEqual([...got].sort(), all.sort()); for (const k of all) assert.ok(FINISH_NAMES[k])
  }
})
