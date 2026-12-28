import { Rig, poseAt } from '../src/rig.js'
import { GRAY } from '../src/rig-look.js'
import { FINISHES } from '../src/finish.js'
import { addDare, findDare } from '../src/dare.js'
import { updateLook } from '../src/rig-look.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/store.js'
import { EXERCISES, SECTIONS, BY_ID, GROUPS, clipAt, muscles, MUSCLES, typesOf } from '../src/exercises.js'

const at = (y, m, d, h = 18) => new Date(y, m - 1, d, h).getTime()
/** One workout with one exercise and the given [lb, reps] sets. */
function lift(p, id, sets, t) {
  p.draft = S.newDraft(t)
  S.startLive(p, [{ ex: id, n: sets.length, reps: 12, lb: null }], t)
  sets.forEach(([lb, reps], i) => Object.assign(p.draft.live.list[0].sets[i], { lb, reps }))
  S.finishLive(p, true)
  return S.completeWorkout(p, t + 3.6e6)
}

test('a new person starts with every number empty', () => {
  const p = S.newProfile('A')
  for (const e of EXERCISES) { for (const s of S.slotsOf(p, e.id)) assert.equal(S.current(p, e.id, s), null); assert.ok(!S.slotsOf(p, e.id).includes('max')) }
  assert.equal(S.makePick(p, 'bench', 4).lb, null)
})
test('each set keeps its own weight and reps, and shows up next time', () => {
  const p = S.newProfile('A')
  const s = lift(p, 'bench', [[150, 12], [160, 12], [160, 12], [160, 10]], at(2026, 12, 12))
  assert.equal(S.amount(s.items[0]), '150×12, 160×12, 160×12, 160×10')
  assert.deepEqual(S.lastTime(p, 'bench').sets.at(-1), { lb: 160, reps: 10 })
  assert.equal(S.current(p, 'bench', '12'), 160); assert.equal(S.current(p, 'bench', '8'), null)
})
test('progress is a stack of steps with dates', () => {
  const p = S.newProfile('A')
  lift(p, 'bench', [[150, 12]], at(2026, 12, 12)); lift(p, 'bench', [[145, 12]], at(2026, 12, 14)); lift(p, 'bench', [[155, 12], [160, 12]], at(2026, 12, 17))
  assert.deepEqual(S.histOf(p, 'bench', '12').map((x) => [x.v, S.dayKey(x.t)]), [[150, '2026-12-12'], [160, '2026-12-17']])
  S.setCurrent(p, 'bench', '12', 155, at(2026, 12, 18))
  assert.deepEqual(S.histOf(p, 'bench', '12').map((x) => x.v), [150, 155])
  S.setCurrent(p, 'bench', '12', 150, at(2026, 12, 19)); assert.deepEqual(S.histOf(p, 'bench', '12').map((x) => S.dayKey(x.t)), ['2026-12-12'])
  S.setCurrent(p, 'bench', '12', null); assert.equal(S.current(p, 'bench', '12'), null)
})
test('max only counts when it is switched on', () => {
  const p = S.newProfile('A')
  lift(p, 'bench', [[200, 1]], at(2026, 1, 1)); assert.equal(S.current(p, 'bench', 'max'), null)
  p.w.bench = { useMax: true }
  lift(p, 'bench', [[200, 1]], at(2026, 1, 2)); assert.equal(S.current(p, 'bench', 'max'), 200)
})
test('a new weight carries to later sets until one was changed or done', () => {
  const k = { ex: 'bench', sets: S.plan({ ex: 'bench', n: 4, reps: 12, lb: 150 }) }
  S.editSet(k, 1, 'lb', 160); assert.deepEqual(k.sets.map((s) => s.lb), [150, 160, 160, 160])
  S.editSet(k, 3, 'reps', 10); assert.deepEqual(k.sets.map((s) => s.reps), [12, 12, 12, 10])
})
test('ticking walks through a superset round by round', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(); p.draft.section = 'super'; S.startLive(p, ['curl', 'dips'].map((ex) => ({ ex, n: 2, reps: 12, lb: 0 })))
  const L = p.draft.live, seen = []
  do seen.push([L.i, L.s].join()); while (S.tick(L))
  assert.deepEqual(seen, ['0,0', '1,0', '0,1', '1,1']); assert.equal(S.unticked(L), 0)
})
test('finishing early keeps only ticked sets when asked', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(); S.startLive(p, [{ ex: 'bench', n: 4, reps: 12, lb: 100 }]); S.tick(p.draft.live); S.tick(p.draft.live)
  assert.equal(S.finishLive(p, false), 'second'); assert.equal(p.draft.items[0].sets.length, 2)
})
test('Stairway to Hell climbs and comes back down', () => {
  assert.deepEqual(S.plan({ ex: 'stairway', n: 7, reps: 10, lb: 20 }).map((s) => s.lb), [20, 25, 30, 35, 30, 25, 20])
})
test('favorites belong to a section and lead its list', () => {
  const p = S.newProfile('A'), [main, second] = SECTIONS
  S.toggleFav(p, 'main', 'squat'); S.toggleFav(p, 'second', 'curl')
  assert.equal(S.ticketsFor(p, main, 'all', '')[0].id, 'squat'); assert.equal(S.ticketsFor(p, second, 'all', '')[0].id, 'curl')
  assert.ok(!S.ticketsFor(p, main, 'all', '').some((e) => e.of))
})
test('search finds names however they are typed', () => {
  const ids = (t) => S.search(EXERCISES, t).map((e) => e.id)
  assert.ok(ids('push up').includes('pushups')); assert.ok(ids('PULLUPS').includes('pullups')); assert.ok(ids('cable fl').length === 3); assert.ok(ids('chest').includes('bench')); assert.deepEqual(ids('zzz'), [])
})
test('the chosen push-up type is remembered', () => {
  const p = S.newProfile('A'); assert.equal(typesOf("pushups").length, 6)
  p.draft = S.newDraft(); S.startLive(p, [S.makePick(p, 'pushdiamond', 4, true)]); assert.equal(S.makePick(p, 'pushups', 4).ex, 'pushdiamond')
  assert.equal(S.makePick(p, 'pushups', 4, true).ex, 'pushups')
})
test('version 1 data is carried over', () => {
  const t1 = at(2026, 12, 20), t2 = at(2026, 12, 27)
  const old = { v: 1, active: 'a', profiles: [{ id: 'a', name: 'A', look: 2, bench: 145, w: { bench: { reps: 12, 12: 155, max: 185 }, pushups: { reps: 21 }, stairway: { reps: 10 } },
    sessions: [{ id: 's', start: t1, end: t1 + 9e5, items: [{ ex: 'bench', sets: 4, reps: 12, lb: 150, section: 'main' }, { ex: 'pushups', sets: 4, reps: 20, lb: 0, section: 'super' }, { ex: 'stairway', sets: 3, reps: 10, lb: 0, section: 'finisher' }] }],
    draft: { start: t2, section: 'main', picks: [], done: [], items: [], live: { section: 'main', i: 0, round: 1, t0: t2, list: [{ ex: 'bench', sets: 4, reps: 12, lb: 155 }] } } }] }
  const s = S.clean(structuredClone(old)), p = s.profiles[0]
  assert.equal(p.char.hair, '#e8622c')
  assert.deepEqual(S.histOf(p, 'bench', '12').map((x) => x.v), [150, 155]); assert.equal(S.current(p, 'bench', 'max'), 185); assert.equal(p.w.bench.useMax, true)
  assert.equal(S.current(p, 'pushups', 'best'), 20); assert.equal(p.sessions[0].items[0].sets.length, 4); assert.equal(p.sessions[0].items[2].ex, 'stairrun')
  assert.deepEqual(p.draft.live.list[0].sets.map((x) => x.done), [true, false, false, false])
  const again = structuredClone(s); assert.deepEqual(S.clean(again), s)
})
test('odd saved data does not break loading', () => {
  assert.deepEqual(S.clean(null).profiles, [])
  const s = S.clean({ active: 'gone', profiles: [{ id: 'a', name: 'A', char: {}, draft: { picks: ['nope', 'bench'], live: { list: [{ ex: 'nope' }] } } }] })
  assert.equal(s.active, 'a'); assert.deepEqual(s.profiles[0].draft.picks, ['bench']); assert.equal(s.profiles[0].draft.live, null)
})
test('days and months line up', () => {
  const p = S.newProfile('A'); lift(p, 'bench', [[100, 12]], at(2026, 1, 31, 23)); assert.deepEqual(Object.keys(S.byDay(p)), ['2026-01-31'])
  const c = S.monthCells(2026, 1); assert.equal(c.length, 28); assert.equal(c[0], '2026-02-01')
})
test('every exercise is complete', () => {
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length)
  for (const e of EXERCISES) {
    for (const t of [0, 0.5, 0.999]) assert.ok(clipAt(e, t)[0]?.keys, e.id)
    assert.ok(GROUPS[e.group], e.id); assert.ok(muscles(e.id)[0].length, e.id); assert.ok(muscles(e.id).flat().every((m) => MUSCLES[m]), e.id)
  }
  assert.ok(BY_ID.bench)
})
test('weekday habits bring the usual moves up, for every section', () => {
  const p = S.newProfile('A')
  for (const d of [7, 14]) lift(p, 'squat', [[200, 12]], at(2026, 12, d))       // Mondays
  for (const d of [9, 16]) lift(p, 'bench', [[150, 12]], at(2026, 12, d))       // Wednesdays
  const top = (sec, d) => S.ticketsFor(p, SECTIONS[sec], 'all', '', at(2026, 12, d))[0]
  assert.equal(top(0, 21).id, 'squat'); assert.equal(top(0, 23).id, 'bench')
  assert.equal(top(2, 21).group, 'legs'); assert.equal(top(3, 23).group, 'chest')
  assert.equal(S.habits(p, at(2026, 12, 21)).group, 'legs'); assert.equal(S.habits(p, at(2026, 12, 22)).group, null)
})
test('a step can be redated only between its neighbours', () => {
  const p = S.newProfile('A'); S.improve(p, 'bench', '12', 150, at(2026, 12, 5)); S.improve(p, 'bench', '12', 155, at(2026, 12, 20))
  assert.ok(S.setDate(p, 'bench', '12', 1, '2026-12-10')); assert.equal(S.dayKey(S.histOf(p, 'bench', '12')[1].t), '2026-12-10')
  assert.ok(!S.setDate(p, 'bench', '12', 1, '2026-12-05')); assert.ok(!S.setDate(p, 'bench', '12', 0, '2026-12-10')); assert.ok(!S.setDate(p, 'bench', '12', 0, 'x'))
  assert.ok(S.setDate(p, 'bench', '12', 0, '2025-01-02'))
})
test('runs share the calendar and follow deletions', () => {
  const p = S.newProfile('A'), run = (id, d) => ({ id, start: at(2026, 12, d), end: at(2026, 12, d) + 18e5, type: 'Run', metres: 5000 })
  S.mergeRuns(p, [run('a', 1), run('b', 20)], 0); lift(p, 'bench', [[100, 12]], at(2026, 12, 20))
  assert.equal(S.byDay(p)['2026-12-20'].length, 2)
  S.mergeRuns(p, [run('c', 21)], at(2026, 12, 10)); assert.deepEqual(p.runs.map((r) => r.id), ['a', 'c'])
})
test('version 1.1 characters keep their face, and removed hairstyles are replaced', () => {
  const s = S.clean({ profiles: [{ id: 'a', char: { skin: '#fff', style: 6, chin: 0.5 } }, { id: 'b', char: { style: 7 } }] })
  const [a, b] = s.profiles.map((p) => p.char)
  assert.deepEqual([a.style, a.eyes, a.mouth, a.shape, a.chin], [6, 1, 1, 2, undefined]); assert.equal(b.style, 5)
  assert.equal(S.newProfile('N').char.eyes, 0)
  assert.equal(S.clean(structuredClone(s)).profiles[0].char.style, 6)
})
test('searching a kind of push-up finds the push-up ticket', () => {
  const p = S.newProfile('A'); assert.deepEqual(S.ticketsFor(p, SECTIONS[0], 'all', 'incline push').map((e) => e.id), ['pushups'])
})
test('buddy messages are readable only with the same code, and are checked', async () => {
  const B = await import('../src/buddy.js'), code = B.newCode()
  assert.equal(B.cleanCode(B.showCode(code).toLowerCase()), code); assert.equal(B.cleanCode('ABC'), null)
  const a = await B.keysFor(code), b = await B.keysFor(code), c = await B.keysFor(B.newCode()), text = await B.seal(a.key, { hey: 1 })
  assert.equal(a.topic, b.topic); assert.deepEqual(await B.unseal(b.key, text), { hey: 1 }); assert.equal(await B.unseal(c.key, text), null)
  const msg = { k: 'now', id: 'x', name: 'Sam', t: Date.now(), section: 'main', list: [{ ex: 'constructor' }, { ex: 'bench', n: 99, reps: 'a', lb: 500 }, { ex: 'squat' }] }
  assert.deepEqual(B.readMessage(msg).list, [{ ex: 'bench', n: 99, reps: 1 }, { ex: 'squat', n: 1, reps: 1 }]); assert.equal(B.readMessage({ ...msg, section: 'zz' }), null); assert.equal(B.readMessage({ k: 'hi' }), null)
})
test('broker packets survive being split and joined', async () => {
  const { packet, packets } = await import('../src/buddy.js'), big = packet(0x31, Array(300).fill(7)), all = [...big, ...packet(0xd0, []), ...big]
  const a = packets(Uint8Array.from(all.slice(0, 310))); assert.deepEqual(a.out.map((p) => [p.type, p.body.length]), [[3, 300], [13, 0]])
  const b = packets(Uint8Array.from([...a.rest, ...all.slice(310)])); assert.deepEqual(b.out.map((p) => p.body.length), [300]); assert.equal(b.rest.length, 0)
})
test('any number can be picked in every section', () => {
  for (const s of SECTIONS) { const d = S.newDraft(); d.section = s.id; for (const e of ['bench', 'squat', 'row', 'curl', 'dips']) S.togglePick(d, e); S.togglePick(d, 'row'); assert.deepEqual(d.picks, ['bench', 'squat', 'curl', 'dips']) }
})
test('two main lifts run one after the other', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(); S.startLive(p, ['bench', 'squat'].map((ex) => ({ ex, n: 2, reps: 12, lb: 100 })))
  const L = p.draft.live, seen = []; do seen.push(`${L.i}${L.s}`); while (S.tick(L))
  assert.deepEqual(seen, ['00', '01', '10', '11'])
})
test('sets can be added and taken away during a workout', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(); S.startLive(p, [{ ex: 'bench', n: 2, reps: 12, lb: 100 }])
  const L = p.draft.live, k = L.list[0]; S.editSet(k, 1, 'reps', 9); S.tick(L); S.tick(L)
  assert.ok(S.resize(L, 1)); assert.deepEqual(k.sets[2], { lb: 100, reps: 9, done: false }); assert.equal(L.s, 2)
  assert.ok(S.resize(L, -1)); assert.equal(L.s, 1); assert.ok(S.resize(L, -1)); assert.equal(L.s, 0); assert.ok(!S.resize(L, -1)); assert.equal(k.sets.length, 1)
  for (let i = 0; i < 40; i++) assert.ok(S.resize(L, 1))
})
test('sets go to failure only during a workout, and the next plan starts from plain reps', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(); S.startLive(p, [{ ex: 'bench', n: 3, reps: 12, fail: true, lb: 100 }])
  const L = p.draft.live, k = L.list[0]; assert.ok(k.sets.every((x) => !x.fail)); for (const i of [0, 1, 2]) S.setFail(p, k, i); assert.equal(S.amount(k), '3 × until failure · 100 lb')
  S.editSet(k, 0, 'reps', 17); S.setFail(p, k, 2); assert.deepEqual(k.sets.map((s) => [s.reps, !!s.fail]), [[17, true], [0, true], [12, false]])
  S.setFail(p, k, 2); S.resize(L, 1); assert.deepEqual([k.sets[3].fail, k.sets[3].reps], [true, 0]); assert.equal(S.amount(k), '100×17, 100×failure, 100×failure, 100×failure')
  S.finishLive(p, true); S.completeWorkout(p); assert.equal(S.current(p, 'bench', '12'), 100)
  const again = S.makePick(p, 'bench', 4); assert.deepEqual([again.fail, again.lb, again.reps], [undefined, 100, 12])
})
test('an untouched gray shirt turns white and a chosen color stays', () => {
  assert.equal(updateLook({ shape: 0, top: '#a3a9b4', shoe: '#111111' }).top, '#ffffff')
  const c = updateLook({ shape: 0, top: '#123456', shoe: '#111111' }); assert.equal(c.top, '#123456'); assert.ok(!('shoe' in c))
})
test('11 reps never fill in the 8, and ones filed there before are taken out once', () => {
  const p = S.newProfile('A'), t = at(2026, 12, 20)
  lift(p, 'incline', [[90, 12], [90, 12], [100, 12], [100, 11]], t); lift(p, 'bench', [[150, 8], [140, 10]], t)
  assert.equal(S.current(p, 'incline', '12'), 100); assert.equal(S.current(p, 'incline', '8'), null); assert.equal(S.current(p, 'bench', '8'), 150)
  p.w.incline.hist['8'] = [{ v: 100, t }]; p.w.row = { hist: { 8: [{ v: 95, t }] } }
  const s = S.clean({ v: 2, profiles: [p], active: p.id })
  assert.equal(S.current(p, 'incline', '8'), null); assert.equal(S.current(p, 'bench', '8'), 150); assert.equal(S.current(p, 'row', '8'), 95)
  S.setCurrent(p, 'incline', '8', 100, t); S.clean(s); assert.equal(S.current(p, 'incline', '8'), 100)
})
test('sections can be added before wrapping up, and an unused one taken away', () => {
  const p = S.newProfile('A'); const d = (p.draft = S.newDraft())
  assert.ok(S.addSection(d)); assert.equal(d.section, 'extra1'); assert.equal(S.sections(d).at(-1).name, 'Extra 1')
  assert.equal(S.ticketsFor(p, S.sections(d).at(-1), 'all', '').length, EXERCISES.filter((e) => !e.of).length)
  S.toggleFav(p, 'extra1', 'bench'); assert.ok(S.isFav(p, 'extra2', 'bench'))
  S.startLive(p, [{ ex: 'bench', n: 1, reps: 12, lb: 100 }]); assert.equal(S.finishLive(p, true), 'main')
  assert.ok(S.addSection(d)); assert.equal(d.section, 'extra2'); S.dropSection(d); assert.equal(d.extra, 1); assert.equal(d.section, 'main')
})
test('Darebee workouts count in rounds, survive a restart and are checked', () => {
  const m = { u: 'payload-workout', t: 'Payload Workout', f: 'full-body', ty: 'strength', d: 'hard', e: 'bells' }, e = addDare(m)
  assert.equal(e.name, 'Payload'); assert.deepEqual(muscles(e.id)[0].slice(0, 2), ['quads', 'abs'])
  const state = S.clean(null), p = S.newProfile('A'); state.profiles.push(p); state.active = p.id; S.toggleFav(p, 'main', e.id); S.keepDare(state, e.id); S.keepDare(state, e.id)
  p.draft = S.newDraft(); S.startLive(p, [S.makePick(p, e.id, 5, true)]); S.finishLive(p, true); S.completeWorkout(p)
  assert.equal(S.amount(p.sessions[0].items[0]), '5 rounds'); assert.ok(!p.w[e.id])
  const saved = JSON.parse(JSON.stringify(state)); delete BY_ID[e.id]; S.clean(saved); assert.equal(saved.dare.length, 1); assert.equal(BY_ID[e.id].name, 'Payload'); assert.ok(S.isFav(saved.profiles[0], 'main', e.id))
  assert.equal(addDare({ u: '../x', t: 'x' }), null); assert.ok(!addDare({ u: 'odd', t: '<img src=x>' }).name.includes('<'))
  assert.deepEqual(findDare({ f: ['abs'], ty: [], d: [], e: ['bar'] }, 'core', [{ t: 'Core Bar', f: 'abs', e: 'none', em: ['bar'] }, { t: 'Core', f: 'abs', e: 'none' }]).map((x) => x.t), ['Core Bar'])
})
test('every finish keeps the whole lifter: no part ends up at an invalid place or angle', () => {
  const g = new Proxy({}, { get: (t, k) => t[k] ?? (() => ({ addColorStop() {} })), set: () => true })
  globalThis.document ??= { createElement: () => ({ getContext: () => g }) }
  const rig = new Rig(GRAY)
  for (const [name, c] of Object.entries(FINISHES)) for (const f of c.duo ?? [c]) for (let i = 0; i < 12; i++) {
    rig.apply(f.fn ? f.fn(i / 12) : poseAt(f.base, f.keys, i / 12), i / 12)
    rig.group.traverse((o) => assert.ok([...o.position, ...o.quaternion].every(Number.isFinite), `${name} at ${i}/12`))
  }
})
test('last done covers every version of an exercise, and reads by the calendar', () => {
  const p = S.newProfile('A'), now = new Date(2026, 11, 27, 1).getTime(), at = (d) => now - d * 864e5
  assert.equal(S.lastDone(p, 'pushups'), null)
  p.sessions = [{ start: at(20), items: [{ ex: 'pushups', sets: [] }] }, { start: at(3), items: [{ ex: 'pushclose', sets: [] }] }]
  assert.equal(S.lastDone(p, 'pushups'), at(3))
  assert.deepEqual([now, now - 2 * 36e5, at(3), at(20), at(90)].map((t) => S.ago(t, now)), ['Today', 'Yesterday', '3 days ago', '2 weeks ago', '2 months ago'])
})
test('the flare keeps both legs long, off the floor, and always one hand down', async () => {
  const rig = new Rig(GRAY), N = 48, all = []
  for (let i = 0; i < N; i++) {
    const p = FINISHES.flare.fn(i / N); rig.apply(p, i / N); rig.group.updateMatrixWorld(true)
    const room = (v) => rig.body.localToWorld(v.clone())
    const feet = rig.shoes.map((s) => room(s.position)), hands = rig.hands.map(room); all.push(feet)
    assert.ok(feet.every((f) => f.y > 0.12), `foot in the floor at ${i}`)
    assert.ok(Math.min(...hands.map((h) => h.y)) < 0.09, `no hand down at ${i}`)
    for (const f of [p.foot, p.footR]) assert.ok(Math.hypot(...f) > 0.76, `bent leg at ${i}`)
    assert.ok(feet[0].distanceTo(feet[1]) > 0.9, `legs closed at ${i}`)
  }
  all.forEach((f, i) => f.forEach((x, k) => assert.ok(x.distanceTo(all[(i + 1) % N][k]) < 0.3, `foot jumps at ${i}`)))
})
test('a character from another phone is checked', async () => {
  const { safeLook, GRAY, HAIR } = await import('../src/rig-look.js'), B = await import('../src/buddy.js')
  const l = safeLook({ hair: 'red;x', skin: '#aabbcc', chest: 99, style: 50, eyes: 'x', extra: 1 })
  assert.equal(l.hair, GRAY.hair); assert.equal(l.skin, '#aabbcc'); assert.equal(l.chest, 2.5); assert.equal(l.style, HAIR.length - 1); assert.equal(l.eyes, 0); assert.equal(l.extra, undefined)
  assert.deepEqual(safeLook(null), GRAY)
  assert.equal(B.readMessage({ k: 'hi', id: 'x', name: 'Sam', t: 1 }).look, undefined)
})
test('friends take exercises you are not on, on equipment you are not using', async () => {
  const { arrange } = await import('../src/partners.js')
  let a = arrange('dips', ['triceppd'], 1); assert.equal(a.guests[0].ex.id, 'triceppd'); assert.equal(a.me.at, 'dips')
  a = arrange('triceppd', ['cablecurl'], 1); assert.notEqual(a.me.at, a.guests[0].at); assert.ok(Math.abs(a.me.z - a.guests[0].z) > 1)
  a = arrange('bench', ['squat'], 1); assert.equal(a.guests[0], null)
  a = arrange('bench', [], 1); assert.equal(a.guests[0], null)
  a = arrange('dips', ['calf'], 1); assert.equal(a.guests[0].at, 'stairs')
  for (const e of EXERCISES) for (const o of EXERCISES) for (const g of arrange(e.id, [o.id], 2).guests) if (g) { assert.ok(Number.isFinite(g.x + g.z + g.turn)); assert.equal(g.ex.id, o.id) }
})
test('Darebee filters take several choices at once', () => {
  const all = ['easy', 'hard', 'advanced'].map((d) => ({ t: d, f: 'abs', ty: 'hiit', d, e: 'none' })), found = (w) => findDare({ f: [], ty: [], d: [], e: [], ...w }, '', all).map((x) => x.t)
  assert.deepEqual(found({ d: ['hard', 'advanced'] }), ['hard', 'advanced']); assert.equal(found({}).length, 3); assert.equal(found({ d: ['hard'], ty: ['yoga'] }).length, 0)
})
test('a section, or one exercise of it, can be dropped while lifting', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft()
  S.startLive(p, ['dips', 'curl', 'hammer'].map((x) => S.makePick(p, x, 3))); const L = p.draft.live
  L.i = 2; assert.ok(S.dropMove(p.draft)); assert.deepEqual([L.i, L.s, L.list.map((k) => k.ex)], [1, 0, ['dips', 'curl']])
  assert.ok(S.dropMove(p.draft)); assert.ok(!S.dropMove(p.draft)); assert.equal(p.draft.live, null); assert.deepEqual(p.draft.items, [])
})
test('changing a logged workout corrects the progress it made', () => {
  const p = S.newProfile('A'), T = (d) => new Date(2026, 0, d, 10).getTime(), hist = () => S.histOf(p, 'bench', '12').map((x) => x.v)
  const log = (d, lb) => { p.draft = S.newDraft(T(d)); S.startLive(p, [{ ex: 'bench', n: 2, reps: 12, lb }]); S.finishLive(p, true); return S.completeWorkout(p) }
  const a = log(1, 100), b = log(5, 140), c = log(8, 110)
  assert.deepEqual(hist(), [100, 140]); const set = (lb) => [{ lb, reps: 12 }]
  S.amend(p, b, 0, set(105)); assert.deepEqual(hist(), [100, 105, 110]); assert.equal(b.items[0].up, 5); assert.equal(c.items[0].up, 5)
  S.amend(p, b, 0, set(120)); assert.deepEqual(hist(), [100, 120]); assert.equal(c.items[0].up, undefined)
  S.dropWorkout(p, b); assert.deepEqual(hist(), [100, 110]); assert.equal(p.sessions.length, 2)
  S.setCurrent(p, 'bench', '12', 130, T(9)); S.amend(p, c, 0, set(150)); assert.deepEqual(hist(), [100, 130])
  S.dropWorkout(p, c); S.dropWorkout(p, a); assert.deepEqual(hist(), [130])
  p.draft = S.newDraft(T(12)); S.startLive(p, [{ ex: 'bench', n: 1, reps: 12, lb: 135 }]); S.finishLive(p, true); assert.deepEqual(p.draft.done, ['main'])
  S.amend(p, p.draft, 0, []); assert.deepEqual(hist(), [130]); assert.deepEqual(p.draft.done, [])
})

test('the celebration is settled when the workout starts, and only a completed workout unlocks it', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(1000, 0.4)
  const luck = p.draft.luck
  S.startLive(p, [{ ex: 'bench', n: 1, reps: 12, lb: 100 }]); S.finishLive(p, true)
  assert.equal(p.draft.luck, luck); assert.deepEqual(p.seen, {})
  S.completeWorkout(p, 5000, 'puff')
  assert.deepEqual(p.seen, { puff: 5000 }); assert.equal(p.lastFinish, 'puff')
  p.draft = S.newDraft(); assert.ok(p.draft.luck >= 0 && p.draft.luck < 1)
  assert.equal(S.completeWorkout(p, 6000, 'cheer'), null); assert.equal(p.seen.cheer, undefined)
})
test('files from before the gallery get an empty one, and a paused workout gets its celebration', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(); delete p.seen; delete p.draft.luck
  const q = S.clean({ v: 3, active: p.id, profiles: [p] }).profiles[0]
  assert.deepEqual(q.seen, {}); assert.ok(q.draft.luck >= 0 && q.draft.luck < 1)
})
test('every hairstyle builds, on every face shape', async () => {
  const { HAIR, SHAPES } = await import('../src/rig-look.js'), seen = new Set()
  for (let style = 0; style < HAIR.length; style++) for (let shape = 0; shape < SHAPES.length; shape++) {
    const rig = new Rig({ ...GRAY, style, shape }); let n = 0
    rig.head.traverse((o) => { const p = o.geometry?.attributes.position; if (!p) return; n += p.count; for (const v of p.array) assert.ok(Number.isFinite(v), `${HAIR[style]} on ${SHAPES[shape]}`) })
    assert.ok(n < 30000, `${HAIR[style]} is too heavy: ${n}`)
    if (!shape) seen.add(n)
  }
  assert.equal(new Set(HAIR).size, HAIR.length); assert.ok(seen.size > HAIR.length - 3)
})
test('bodyweight moves can carry extra weight', () => {
  const p = S.newProfile('A'), run = (lb, t) => { p.draft = S.newDraft(t, 0.5); const k = S.makePick(p, 'dips', 3); if (lb != null) k.lb = lb; S.startLive(p, [k], t); S.finishLive(p, true); return S.completeWorkout(p, t + 1000) }
  const day = 864e5, t = Date.UTC(2026, 0, 5, 17)
  const a = run(null, t); assert.equal(a.items[0].sets[0].lb, 0); assert.equal(S.current(p, 'dips', 'add'), null); assert.ok(!S.amount(a.items[0]).includes('lb'))
  const b = run(25, t + day); assert.equal(S.current(p, 'dips', 'add'), 25); assert.ok(S.amount(b.items[0]).endsWith('+25 lb')); assert.equal(b.items[0].up, undefined)
  assert.equal(S.makePick(p, 'dips', 3).lb, 25)
  S.amend(p, b, 0, b.items[0].sets.map((s) => ({ ...s, lb: 10 }))); assert.equal(S.current(p, 'dips', 'add'), 10)
  S.dropWorkout(p, b); assert.equal(S.current(p, 'dips', 'add'), null)
  const k = { ex: 'dips', sets: [{ lb: 5, reps: 8 }] }; S.editSet(k, 0, 'lb', null); assert.equal(k.sets[0].lb, 0)
  assert.equal(S.canAdd('bench'), false)
})
test('bench moves without the bar leave the Smith machine free', async () => {
  const { arrange } = await import('../src/partners.js')
  for (const id of ['benchcrunch', 'dbbench', 'dbfly']) assert.equal(arrange(id, [], 0).me.at, 'floor')
  const a = arrange('benchcrunch', ['incline'], 1); assert.equal(a.me.at, 'floor'); assert.equal(a.guests[0].at, 'middle')
})
test('a superset can change order while lifting, and goes round by round from wherever you start', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(); p.draft.section = 'super'
  S.startLive(p, ['dips', 'curl', 'hammer'].map((ex) => ({ ex, n: 2, reps: 12, lb: 20 }))); const L = p.draft.live, names = () => L.list.map((k) => k.ex)
  L.i = 1; assert.ok(S.reorder(L, [2, 0, 1])); assert.deepEqual([names(), L.i], [['hammer', 'dips', 'curl'], 2])
  assert.ok(!S.reorder(L, [0, 0, 1])); assert.ok(!S.reorder(L, [0, 1])); assert.deepEqual(names(), ['hammer', 'dips', 'curl'])
  const seen = []; do seen.push(names()[L.i] + L.s); while (S.tick(L))
  assert.deepEqual(seen, ['curl0', 'hammer0', 'dips0', 'curl1', 'hammer1', 'dips1'])
})
