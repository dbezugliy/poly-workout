import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/store.js'
import { EXERCISES, SECTIONS, BY_ID, clipAt } from '../src/exercises.js'

test('bench starts at the known numbers and scales for other people', () => {
  const p = S.newProfile('A')
  assert.deepEqual(['12', '8', 'max'].map((s) => S.weightOf(p, 'bench', s)), [145, 150, 180])
  assert.equal(S.weightOf(S.newProfile('B', 1, 80), 'bench', '12'), 80)
})
test('picking obeys the limit of each section', () => {
  const d = S.newDraft()
  S.togglePick(d, 'bench'); S.togglePick(d, 'squat')
  assert.deepEqual(d.picks, ['squat'])
  d.section = 'super'; d.picks = []
  for (const x of ['curl', 'dips', 'vups']) assert.ok(S.togglePick(d, x))
  assert.equal(S.togglePick(d, 'pushups'), false)
  S.togglePick(d, 'dips'); assert.deepEqual(d.picks, ['curl', 'vups'])
})
test('a full workout runs through every section and lands on its day', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft(new Date(2026, 0, 31, 23, 50).getTime())
  const order = []
  for (const s of SECTIONS) { order.push(p.draft.section); S.startLive(p, [S.makePick(p, 'bench', s.sets)]); S.finishLive(p) }
  assert.deepEqual(order, SECTIONS.map((s) => s.id))
  S.completeWorkout(p, new Date(2026, 1, 1, 0, 40).getTime())
  assert.deepEqual(Object.keys(S.byDay(p)), ['2026-01-31'])
  assert.equal(p.draft, null); assert.equal(p.sessions[0].items.length, 4)
})
test('plus saves the new weight for that rep range only', () => {
  const p = S.newProfile('A'); p.draft = S.newDraft()
  const k = S.makePick(p, 'bench', 4); S.startLive(p, [k]); S.nudge(p, k, 1)
  assert.equal(S.weightOf(p, 'bench', '12'), 150); assert.equal(S.weightOf(p, 'bench', 'max'), 180); assert.equal(k.up, 5)
  const b = S.makePick(p, 'pushups', 4); S.nudge(p, b, 1); assert.equal(S.repsOf(p, 'pushups'), 21)
})
test('months line up with weekdays', () => {
  const c = S.monthCells(2026, 1)
  assert.equal(c.length, 28); assert.equal(c[0], '2026-02-01')
  assert.equal(S.monthCells(2024, 1).filter(Boolean).length, 29)
})
test('odd saved data does not break loading', () => {
  assert.deepEqual(S.clean(null).profiles, [])
  const s = S.clean({ active: 'gone', profiles: [{ id: 'a', name: 'A', draft: { picks: ['nope', 'bench'], live: { list: [{ ex: 'nope' }] } } }] })
  assert.equal(s.active, 'a'); assert.deepEqual(s.profiles[0].draft.picks, ['bench']); assert.equal(s.profiles[0].draft.live, null)
})
test('every exercise can be animated and every section has choices', () => {
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length)
  for (const e of EXERCISES) for (const t of [0, 0.5, 0.999]) assert.ok(clipAt(e, t)[0]?.keys, e.id)
  for (const s of SECTIONS) assert.ok(EXERCISES.filter((e) => e.cats.includes(s.key)).length > 5)
  assert.ok(BY_ID.bench)
})
