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
  assert.equal(S.current(p, 'bench', '12'), 160); assert.equal(S.current(p, 'bench', '8'), 160)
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
  const p = S.newProfile('A'); p.draft = S.newDraft(); S.startLive(p, ['curl', 'dips'].map((ex) => ({ ex, n: 2, reps: 12, lb: 0 })))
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
  const p = S.newProfile('A'); assert.equal(typesOf('pushups').length, 5)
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
