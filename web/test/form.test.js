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

const THREE = await import('three')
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

const { arrange } = await import('../src/partners.js'), { settle } = await import('../src/exercises.js')
test('one cable takes one side of the machine, so a friend can use the other', () => {
  const ones = ['curlone', 'cablelat', 'cablefront', 'cablekick', 'cableext', 'cablerow', 'triceppd', 'cablecurl']
  for (const a of ones) for (const b of ones) if (a !== b) { const p = arrange(a, [b], 1); assert.deepEqual([p.me.at, p.guests[0]?.at], ['right', 'left'], `${a} and ${b}`) }
  const three = arrange('cablelat', ['curlone', 'bench'], 2); assert.deepEqual([three.me, ...three.guests].map((s) => s.at), ['right', 'left', 'middle'])
})
test('friends sharing the machine never touch, and their cables stay clear', () => {
  const key = (s) => s.ex.id + s.at + JSON.stringify(s.ex.gear.cable), clouds = new Map(), checked = new Set()
  const cloud = (s) => {
    if (!clouds.has(key(s))) {
      if (s.ex.gear.cable) assert.deepEqual(clips(s.ex, { look: GRAY }), [], key(s))
      const out = []
      for (let i = 0; i < 12; i++) {
        const [src, k] = clipAt(s.ex, i / 12)
        rig.apply(liveliness(src.base, src.keys, k), i / 12); settle(rig.group, s, s.ex, i / 12); rig.group.updateMatrixWorld(true); rig.body.updateMatrix()
        for (const p of [rig.head.position, ...rig.joints.flatMap((j) => Object.values(j))]) out.push(rig.group.localToWorld(p.clone().applyMatrix4(rig.body.matrix)))
      }
      clouds.set(key(s), out)
    }
    return clouds.get(key(s))
  }
  const machine = EXERCISES.filter((e) => ['smith', 'cable'].includes(e.station))
  for (const a of machine) for (const b of machine) {
    const p = arrange(a.id, [b.id], 1), g = p.guests[0]; if (!g || a === b) continue
    const id = key(p.me) + key(g); if (checked.has(id)) continue; checked.add(id)
    let d = 9; for (const x of cloud(p.me)) for (const y of cloud(g)) d = Math.min(d, x.distanceTo(y))
    assert.ok(d > 0.18, `${a.id} and ${b.id}: ${d.toFixed(2)} m apart`)
  }
  rig.group.position.set(0, 0, 0); rig.group.rotation.y = 0
})
test('in the brawl nothing ever lands, and nobody sinks into the floor', async () => {
  const { poseAt } = await import('../src/rig.js'), two = FINISHES.brawl.duo.map((part) => { const r = new Rig(GRAY); r.group.position.set(part.at[0], 0, part.at[1]); r.group.rotation.y = part.at[2]; return [r, part] })
  let least = 9
  for (let i = 0; i < 130; i++) {
    const [a, b] = two.map(([r, part]) => {
      r.apply(liveliness(part.base, part.keys, i / 130), 0); r.group.updateMatrixWorld(true)
      const at = (p) => r.body.localToWorld(p.clone()); return { head: at(r.head.position), chest: at(r.chest.pt), fists: r.hands.slice(0, 2).map(at), feet: r.shoes.map((s) => at(s.position)) }
    })
    for (const [x, y] of [[a, b], [b, a]]) {
      for (const p of x.fists) { least = Math.min(least, p.distanceTo(y.head)); assert.ok(p.distanceTo(y.head) > 0.24, `head hit at ${(i / 130).toFixed(3)}: ${p.distanceTo(y.head).toFixed(2)}`); assert.ok(p.distanceTo(y.chest) > 0.24, `body hit at ${(i / 130).toFixed(3)}`) }
      for (const p of x.feet) { assert.ok(p.y > 0.05, `foot in the floor at ${i}`); for (const q of y.feet) assert.ok(p.distanceTo(q) > 0.14, `kick lands at ${(i / 130).toFixed(3)}: ${p.distanceTo(q).toFixed(2)}`) }
    }
  }
  assert.ok(least < 0.45, `never close: ${least}`)
})
test('the cable leg extension works the knee alone, from behind you to standing tall', () => {
  const ex = EXERCISES.find((e) => e.id === 'cableext'), bends = []
  for (let i = 0; i <= 60; i++) {
    const [src, k] = clipAt(ex, (i / 60) * 0.499)
    rig.apply(liveliness(src.base, src.keys, k), 0)
    const { H, K, A } = rig.joints[0], thigh = K.clone().sub(H).normalize(), shin = A.clone().sub(K).normalize()
    assert.ok(Math.abs(thigh.z) < 0.22, `thigh swings at ${i}: ${thigh.z}`); assert.ok(shin.z < 0.06, `kicks out in front at ${i}: ${shin.z}`)
    rig.shoes[0].updateMatrixWorld(true); const low = new THREE.Box3().setFromObject(rig.shoes[0], true).min.y; assert.ok(low > -0.012, `foot in the floor at ${i}: ${low}`)
    bends.push(thigh.angleTo(shin) * 180 / Math.PI)
  }
  assert.ok(Math.max(...bends) > 80 && bends[0] < 6 && bends.at(-1) < 6, bends.map(Math.round).join())
})
test('preacher curls kneel behind the raised bench, with the upper arm resting on it', () => {
  const { angle: tilt, z } = BY_ID.preacher.gear.bench, a = tilt * Math.PI / 180, up = new THREE.Vector3(0, Math.cos(a), Math.sin(a)), over = (p) => p.clone().sub(new THREE.Vector3(0, 0.42, z)).dot(up)
  let least = 200, most = 0
  watch('preacher', ([l, r], _, t) => {
    for (const p of [l.S, l.E]) assert.ok(over(p) > 0.045 && over(p) < 0.1 && Math.abs(p.x) < 0.06, `upper arm off the pad at ${t}: ${over(p)}`)
    assert.ok(over(l.W) > 0.07, `weight in the bench at ${t}: ${over(l.W)}`)
    assert.ok(l.K.y < 0.13 && r.K.y > 0.35, `not on one knee at ${t}`); const bend = angle(l.S, l.E, l.W); least = Math.min(least, bend); most = Math.max(most, bend)
  })
  assert.ok(least < 85 && most > 150, `${least} to ${most}`)
})
test('renegade rows stay in a plank, one weight at a time, and only the combo adds a pushup', () => {
  for (const [id, push] of [['renegade', false], ['renegadepush', true]]) {
    const high = [0, 0]; let low = 9
    watch(id, (joints, _, t) => {
      const up = joints.map((j) => j.W.y); assert.ok(Math.min(...up) < 0.13, `${id} both hands up at ${t}`)
      up.forEach((y, i) => (high[i] = Math.max(high[i], y))); low = Math.min(low, joints[0].S.y)
      for (const j of joints) assert.ok(j.K.y > 0.12 && Math.abs(j.H.y - (j.S.y + j.A.y) / 2) < 0.16, `${id} loses the plank at ${t}`)
    })
    assert.ok(high.every((y) => y > 0.42), `${id} rows to ${high}`); assert.equal(low < 0.35, push, `${id} lowest ${low}`)
  }
})
test('tuck jumps bring the knees up to the chest, and reverse lunge curls lower with the weights up', () => {
  let knee = -9, deep = 9, curled; watch('tuckjump', ([l]) => { knee = Math.max(knee, l.K.y - l.H.y) }); assert.ok(knee > 0.1, `knees only ${knee}`)
  watch('lungecurl', ([l, r]) => { const y = Math.min(l.K.y, r.K.y); if (y < deep) { deep = y; curled = Math.min(l.W.y - l.E.y, r.W.y - r.E.y) } }); assert.ok(deep < 0.2 && curled > 0.12, `${deep} ${curled}`)
})
