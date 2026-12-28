// Profiles, progress, the workout in progress and past sessions. No screen code here, so it can be tested alone.
import { BY_ID, SECTIONS, sectionOf, EXERCISES, GROUPS, typesOf } from './exercises.js'
import { addDare } from './dare.js'
import { GRAY, updateLook } from './rig-look.js'

export const STEP = 5
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const isWeighted = (id) => !!BY_ID[id].weighted
/** Bodyweight moves can carry extra weight, such as a vest or a plate. It sits in the same lb field, 0 when there is none. */
export const canAdd = (id) => !isWeighted(id) && !BY_ID[id].rounds
export const hasLb = (id, sets) => isWeighted(id) || (canAdd(id) && sets.some((s) => s.lb > 0))

export const newProfile = (name, char) => ({ id: uid(), name: name.trim().slice(0, 14) || 'Lifter', char: { ...GRAY, ...char }, w: {}, favs: {}, types: {}, sessions: [], runs: [], seen: {}, buddy: null, draft: null })

// ---- progress. p.w[id] = { hist: { 12: [{ v, t }], 8, max, best }, useMax }
// Every entry is a step up from the one before. Weighted moves track lb at 12 and 8 reps, and a max if switched on.
// Only sets of exactly 8 count as an 8, and 12 or more count as a 12.
// Bodyweight moves track their best reps or seconds, and the most weight added.
export const slotsOf = (p, id) => (isWeighted(id) ? ['12', '8', ...(p.w[id]?.useMax ? ['max'] : [])] : ['best', 'add'])
export const slotFor = (reps) => (reps >= 12 ? '12' : reps === 8 ? '8' : reps === 1 ? 'max' : null)
export const histOf = (p, id, slot) => p.w[id]?.hist?.[slot] ?? []
export const current = (p, id, slot) => histOf(p, id, slot).at(-1)?.v ?? null
const entry = (p, id) => { const w = (p.w[id] ??= {}); w.hist ??= {}; return w }

/** You did better: adds a step. Several gains on one day count as one step. Returns true if it was better. */
export function improve(p, id, slot, v, t) {
  if (!v || v <= (current(p, id, slot) ?? 0)) return false
  const h = (entry(p, id).hist[slot] ??= [])
  if (h.length && dayKey(h.at(-1).t) === dayKey(t)) h.pop()
  h.push({ v, t })
  return true
}
/** Typed in by hand. Going lower is a correction, so steps above the new number go away. */
export function setCurrent(p, id, slot, v, t = Date.now()) {
  const h = (entry(p, id).hist[slot] ??= [])
  if (!v) { h.length = 0; return }
  v = clamp(Math.round(v * 10) / 10, 1, 9999)
  while (h.length && (h.at(-1).v > v || (h.at(-1).v < v && dayKey(h.at(-1).t) === dayKey(t)))) h.pop()
  if (h.at(-1)?.v !== v) h.push({ v, t })
}

/** Corrects when a step was reached. It has to stay between the steps around it. */
export function dateLimits(p, id, slot, i) {
  const h = histOf(p, id, slot), day = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return dayKey(d) }
  const max = h[i + 1] ? day(h[i + 1].t, -1) : dayKey(Date.now()), now = dayKey(h[i].t)
  return { min: h[i - 1] ? day(h[i - 1].t, 1) : '', max: max < now ? now : max }
}
export function setDate(p, id, slot, i, key) {
  const { min, max } = dateLimits(p, id, slot, i)
  if (!/^\d{4}-\d\d-\d\d$/.test(key) || key < min || key > max) return false
  histOf(p, id, slot)[i].t = new Date(key + 'T12:00').getTime()
  return true
}

// ---- choosing
/** luck decides the celebration at the end. It is drawn here, once, so opening Wrap up again never changes it. */
export const newDraft = (now = Date.now(), luck = Math.random()) => ({ start: now, luck, section: SECTIONS[0].id, picks: [], done: [], items: [], live: null })
export function togglePick(draft, id) {
  draft.picks = draft.picks.includes(id) ? draft.picks.filter((x) => x !== id) : [...draft.picks, id]
}
/** The four usual sections and the ones added to this workout. */
export const sections = (d) => [...SECTIONS, ...Array.from({ length: d?.extra ?? 0 }, (_, i) => sectionOf(`extra${i + 1}`))]
/** Adds a section and opens it. False when there are nine already. */
export function addSection(d) {
  if ((d.extra ?? 0) >= 9) return false
  d.extra = (d.extra ?? 0) + 1; d.section = `extra${d.extra}`; d.picks = []
  return true
}
export const canDropSection = (d) => d.extra > 0 && d.section === `extra${d.extra}` && !d.done.includes(d.section)
export function dropSection(d) { if (!canDropSection(d)) return; d.extra--; d.picks = []; d.section = sections(d).find((s) => !d.done.includes(s.id))?.id ?? sections(d).at(-1).id }
const favKey = (section) => section.replace(/\d$/, '')   // added sections share their favorites
export const isFav = (p, section, id) => !!p.favs[favKey(section)]?.includes(id)
export function toggleFav(p, section, id) {
  section = favKey(section)
  const f = (p.favs[section] ??= [])
  p.favs[section] = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]
}
export function search(list, text) {
  const words = text.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean)
  return list.filter((e) => { const hay = `${e.name} ${GROUPS[e.group].name}`.toLowerCase().replace(/[^a-z0-9 ]/g, ''); return words.every((w) => hay.includes(w) || hay.replace(/ /g, '').includes(w)) })
}
/** What this person usually trains on this day of the week, learned from the last months of workouts. */
export function habits(p, now = Date.now()) {
  const root = (id) => BY_ID[id].of ?? id, day = new Date(now).getDay()
  const past = p.sessions.filter((s) => s.start < now && now - s.start < 120 * 864e5 && dayKey(s.start) !== dayKey(now)).map((s) => ({ day: new Date(s.start).getDay(), ex: new Set(s.items.filter((k) => BY_ID[k.ex]).map((k) => root(k.ex))) }))
  const today = past.filter((s) => s.day === day), other = past.filter((s) => s.day !== day)
  if (today.length < 2) return { score: () => 0, group: null }
  const share = (list, test) => (list.length ? list.filter((s) => [...s.ex].some(test)).length / list.length : 0)
  const groups = {}
  for (const g in GROUPS) { const t = share(today, (id) => BY_ID[id].group === g); groups[g] = t >= 0.5 && t * today.length >= 2 ? t - 0.6 * share(other, (id) => BY_ID[id].group === g) : 0 }
  const [group, best] = Object.entries(groups).sort((a, b) => b[1] - a[1])[0]
  return { score: (e) => Math.max(0, groups[e.group]) * 2 + share(today, (id) => id === e.id), group: best > 0.3 ? group : null }
}
/** Tickets for a section: this section's favorites first, then what you usually do on this weekday, then the rest that suits it. */
export function ticketsFor(p, sec, group, text, now = Date.now()) {
  const all = EXERCISES.filter((e) => !e.of), fav = (e) => isFav(p, sec.id, e.id)
  const h = habits(p, now)
  const hits = text && new Set(search(EXERCISES, text).map((e) => e.of ?? e.id))
  const list = text ? all.filter((e) => hits.has(e.id)) : all.filter((e) => (group === 'all' ? fav(e) || sec.key === 'x' || e.cats.includes(sec.key) : e.group === group))
  const big = 'sf'.includes(sec.key) ? 1 : 0   // accessory moves lead the superset and finisher
  return list.map((e, i) => [e, i]).sort(([a, i], [b, j]) => fav(b) - fav(a) || (group === 'all' ? h.score(b) - h.score(a) : 0) || big * (a.cats.includes('m') - b.cats.includes('m')) || i - j).map(([e]) => e)
}

/** The last finished session of an exercise. */
/** When any version of an exercise was last done, or null. */
export function lastDone(p, id) { const t = [id, ...typesOf(id).map((e) => e.id)].map((x) => lastTime(p, x)?.t ?? 0); return Math.max(...t) || null }
/** How long ago that was, by the calendar. */
export function ago(t, now = Date.now()) {
  const day = (x) => new Date(x).setHours(12, 0, 0, 0), n = Math.round((day(now) - day(t)) / 864e5)
  return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.floor(n / 7)} weeks ago` : n < 730 ? `${Math.floor(n / 30.44)} months ago` : `${Math.floor(n / 365.25)} years ago`
}
export function lastTime(p, id) {
  for (let i = p.sessions.length - 1; i >= 0; i--) { const k = p.sessions[i].items.find((x) => x.ex === id); if (k) return { sets: k.sets, t: p.sessions[i].start } }
  return null
}
export function makePick(p, id, n, exact = false) {
  if (!exact) id = p.types[id] ?? id
  const ex = BY_ID[id], last = lastTime(p, id)
  // Going to failure is decided during the workout, so it never carries over to the next plan.
  const was = last?.sets.find((s) => !s.fail && s.reps), reps = was?.reps ?? ex.reps ?? 12
  return { ex: id, n: ex.rounds && !exact ? last?.sets.length ?? 3 : ex.ladder ?? n, reps, lb: (last && !was && last.sets[0].lb) || suggest(p, id, reps) }
}
/** Weight to start from: your number for that rep range, or empty if you have none yet. */
export function suggest(p, id, reps) {
  if (!isWeighted(id)) return canAdd(id) ? lastTime(p, id)?.sets[0]?.lb || 0 : 0
  return current(p, id, slotFor(reps) ?? '8') ?? lastTime(p, id)?.sets[0]?.lb ?? null
}
/** Weights for each set.
 * A ladder climbs by 5 lb to the middle and comes back down. */
export const plan = (k) => Array.from({ length: k.n }, (_, i) => ({ lb: k.lb && BY_ID[k.ex].ladder ? k.lb + Math.min(i, k.n - 1 - i) * STEP : k.lb, reps: k.reps, done: false }))

// ---- lifting
export function startLive(p, picks, now = Date.now()) {
  const d = p.draft
  d.live = { section: d.section, list: picks.map((k) => ({ ex: k.ex, sets: plan(k) })), i: 0, s: 0, t0: now }
  for (const k of picks) if (typesOf(k.ex).length) p.types[BY_ID[k.ex].of ?? k.ex] = k.ex
  d.picks = []
}
/** Changes one set. A new weight also carries to the later sets that still had the old one. */
export function editSet(k, i, field, v) {
  const old = k.sets[i][field]
  v = field === 'lb' ? (v == null ? null : clamp(Math.round(v * 10) / 10, 0, 1500)) : clamp(Math.round(v || 0), 0, 3600)
  if (v == null && !isWeighted(k.ex)) v = 0
  k.sets[i][field] = v
  if (field === 'lb' && !BY_ID[k.ex].ladder) for (let j = i + 1; j < k.sets.length && !k.sets[j].done && k.sets[j].lb === old; j++) k.sets[j].lb = v
}
/** Turns "until failure" on or off for one set. Such a set has 0 reps until someone types in how many it was. */
export function setFail(p, k, i) {
  const s = k.sets[i]
  if (s.fail) { delete s.fail; s.reps ||= k.sets.find((x) => !x.fail && x.reps)?.reps ?? makePick(p, k.ex, 1, true).reps } else { s.fail = true; s.reps = 0 }
}
/** More sets or rounds than anyone does; only stops a typing slip from filling the phone. */
export const MANY = 999
/** One set more, like the last one, or the last one less. False when there is no room to. */
export function resize(live, dir) {
  const k = live.list[live.i], n = k.sets.length
  if (n + dir < 1 || n + dir > MANY) return false
  if (dir > 0) {
    const like = k.sets[n - 1]; k.sets.push({ ...like, done: false, reps: like.fail ? 0 : like.reps })
    if (k.sets[live.s].done) live.s = k.sets.findIndex((s) => !s.done)
  } else {
    k.sets.pop()
    if (live.s >= n - 1) { const open = k.sets.findIndex((s) => !s.done); live.s = open < 0 ? n - 2 : open }
  }
  return true
}
/** Ticks a set off and moves to what comes next: the next superset move or round, or the next set of a straight lift. */
export function tick(live) {
  const k = live.list[live.i]
  k.sets[live.s].done = true
  if (sectionOf(live.section)?.straight) {
    const s = k.sets.findIndex((x) => !x.done)
    if (s >= 0) { live.s = s; return true }
    for (let step = 1; step < live.list.length; step++) {
      const i = (live.i + step) % live.list.length, open = live.list[i].sets.findIndex((x) => !x.done)
      if (open >= 0) { live.i = i; live.s = open; return true }
    }
    return false
  }
  // Round by round, whichever one you started with: the earliest open set, and among equals the next one along.
  let next = null
  for (let step = 1; step <= live.list.length; step++) {
    const i = (live.i + step) % live.list.length, s = live.list[i].sets.findIndex((x) => !x.done)
    if (s >= 0 && (!next || s < next.s)) next = { i, s }
  }
  if (next) Object.assign(live, next)
  return !!next
}
/** Puts the exercises in a new order, given as their old places. You stay on the one you are doing. */
export function reorder(live, order) {
  const n = live.list.length
  if (order.length !== n || new Set(order).size !== n || !order.every((i) => live.list[i])) return false
  live.list = order.map((i) => live.list[i]); live.i = order.indexOf(live.i)
  return true
}
export const unticked = (live) => live.list.reduce((a, k) => a + k.sets.filter((s) => !s.done).length, 0)
export const ticked = (live) => live.list.reduce((a, k) => a + k.sets.filter((s) => s.done).length, 0)
/** Files the running section, records progress and moves on. Returns the next section id, or null when all are done. */
export function finishLive(p, everything) {
  const d = p.draft
  for (const k of d.live.list) {
    const sets = k.sets.filter((s) => everything || s.done).map(({ lb, reps, fail }) => ({ lb: lb ?? 0, reps, ...(fail ? { fail } : {}) }))
    if (!sets.length) continue
    const item = { ex: k.ex, section: d.live.section, sets }
    if (!BY_ID[k.ex].rounds) for (const s of sets) {
      const slot = isWeighted(k.ex) ? slotFor(s.reps) : 'best', v = isWeighted(k.ex) ? s.lb : s.reps
      if (!slot || (slot === 'max' && !p.w[k.ex]?.useMax)) continue
      const was = current(p, k.ex, slot)
      if (improve(p, k.ex, slot, v, d.start) && was) item.up = Math.max(item.up ?? 0, v - was)
      if (slot === 'best') improve(p, k.ex, 'add', s.lb, d.start)
    }
    d.items.push(item)
  }
  if (!d.done.includes(d.live.section)) d.done.push(d.live.section)
  d.live = null
  const next = sections(d).find((s) => !d.done.includes(s.id))
  if (next) d.section = next.id
  return next?.id ?? null
}
/** Leaves the running section without saving any of it. */
export function dropLive(d) { d.live = null; d.picks = [] }
/** Takes the current exercise out of the running section. False when it was the only one, which ends the section. */
export function dropMove(d) {
  const L = d.live; L.list.splice(L.i, 1)
  if (!L.list.length) { dropLive(d); return false }
  L.i = Math.min(L.i, L.list.length - 1)
  const q = L.list[L.i].sets, open = q.findIndex((x) => !x.done); L.s = open < 0 ? q.length - 1 : open
  return true
}

// ---- changing what is already logged. w is a finished workout, or the draft of the current one.
const bestIn = (p, items, id, slot) => Math.max(0, ...items.filter((k) => k.ex === id).flatMap((k) => k.sets).filter((s) => slot === 'best' || slot === 'add' || slotFor(s.reps) === slot).map((s) => (slot === 'best' ? s.reps : s.lb) || 0))
/** Files a number under the day it was reached, if it was a step up then. Later steps typed in by hand are never overruled. */
function fileStep(p, id, slot, v, t) {
  if (!v) return
  const h = (entry(p, id).hist[slot] ??= []), at = h.filter((x) => x.t <= t).length, later = h.slice(at).filter((x) => x.v <= v)
  if (at && h[at - 1].v >= v) return
  if (later.some((x) => !p.sessions.some((s) => s.start === x.t) && p.draft?.start !== x.t)) return
  const same = at && dayKey(h[at - 1].t) === dayKey(t) ? 1 : 0
  h.splice(at - same, same + later.length, { v, t })
}
/** Replaces the sets of a logged exercise, or removes it when there are none, and brings the progress it made into line. */
export function amend(p, w, i, sets) {
  const { ex: id, section } = w.items[i], rounds = BY_ID[id].rounds, slots = rounds ? [] : slotsOf(p, id), was = slots.map((s) => bestIn(p, w.items, id, s))
  if (sets.length) w.items[i].sets = sets; else w.items.splice(i, 1)
  const all = [...p.sessions, ...(p.draft ? [p.draft] : [])]
  slots.forEach((slot, n) => {
    const now = bestIn(p, w.items, id, slot), old = was[n]; if (now === old) return
    const h = histOf(p, id, slot), at = h.findIndex((x) => x.t === w.start && x.v === old)
    if (at >= 0) h.splice(at, 1)
    fileStep(p, id, slot, now, w.start)
    // Workouts that were in the shadow of the old number may now count as steps themselves.
    if (at >= 0) for (const s of all) if (s !== w && dayKey(s.start) >= dayKey(w.start)) { const v = bestIn(p, s.items, id, slot); if (v < old) fileStep(p, id, slot, v, s.start) }
  })
  if (!rounds) for (const s of all) if (s.start >= w.start) for (const k of s.items) if (k.ex === id) {
    let up = 0
    for (const slot of slots) if (slot !== 'add') { const h = histOf(p, id, slot), at = h.findIndex((x) => x.t === s.start && x.v === bestIn(p, [k], id, slot)); if (at > 0) up = Math.max(up, h[at].v - h[at - 1].v) }
    if (up) k.up = Math.round(up * 10) / 10; else delete k.up
  }
  if (w === p.draft && !w.items.some((k) => k.section === section)) w.done = w.done.filter((x) => x !== section)
}
/** Deletes a finished workout, or the current one, along with the progress it made. */
export function dropWorkout(p, w) {
  while (w.items.length) amend(p, w, 0, [])
  if (w === p.draft) p.draft = null; else p.sessions = p.sessions.filter((s) => s !== w)
}
/** Files the workout. finish is the celebration that was shown, which is now yours to keep in the gallery. */
export function completeWorkout(p, now = Date.now(), finish = null) {
  const d = p.draft
  if (!d?.items.length) return null
  const s = { id: uid(), start: d.start, end: now, items: d.items }
  p.sessions.push(s)
  p.draft = null
  if (finish) { p.seen[finish] ??= now; p.lastFinish = finish }
  return s
}

// ---- calendar
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function byDay(p) {
  const m = {}
  for (const s of [...p.sessions, ...p.runs.map((r) => ({ ...r, run: true, items: [] }))].sort((a, b) => a.start - b.start)) (m[dayKey(s.start)] ??= []).push(s)
  return m
}
/** Calendar cells for a month, padded with nulls so weeks start on Sunday. */
export function monthCells(year, month) {
  const lead = new Date(year, month, 1).getDay(), n = new Date(year, month + 1, 0).getDate()
  return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => dayKey(new Date(year, month, i + 1, 12)))]
}
const plus = (id) => (isWeighted(id) ? '' : '+')
export const setText = (id, s) => { const r = s.fail && !s.reps ? 'failure' : `${s.reps}${BY_ID[id].timed ? 's' : ''}`; return s.lb ? `${plus(id)}${s.lb}×${r}` : r }
/** "4 × 12 · 145 lb" when all sets match, otherwise each set. */
export function amount(k) {
  if (BY_ID[k.ex].rounds) return `${k.sets.length} ${k.sets.length === 1 ? 'round' : 'rounds'}`
  const t = k.sets.map((s) => setText(k.ex, s)), a = k.sets[0]
  if (new Set(t).size > 1) return t.join(', ')
  return `${k.sets.length} × ${a.fail && !a.reps ? 'until failure' : a.reps + (BY_ID[k.ex].timed ? ' sec' : '')}${a.lb ? ` · ${plus(k.ex)}${a.lb} lb` : ''}`
}

/** Takes in activities read from the phone since a time. Ones deleted at the source since then go away; older ones stay. */
export function mergeRuns(p, list, since) {
  p.runs = [...p.runs.filter((r) => r.start < since && !list.some((x) => x.id === r.id)), ...list].sort((a, b) => a.start - b.start)
}

// ---- saving
const KEY = 'poly-workout'
const empty = () => ({ v: 2, active: null, profiles: [], dare: [] })
const OLD_LOOKS = [
  { skin: '#f0c49c', hair: '#3f5bd6', top: '#f2f0e6', bottom: '#23263a', accent: '#f4431f', style: 1 },
  { skin: '#c98a5e', hair: '#23181c', top: '#ffb81f', bottom: '#3b4a34', accent: '#ffb81f', style: 2 },
  { skin: '#f6d3b8', hair: '#e8622c', top: '#2fc4b2', bottom: '#2a3150', accent: '#2fc4b2', style: 4 },
  { skin: '#7d5138', hair: '#e9e4d8', top: '#2b2d3a', bottom: '#f4431f', accent: '#18a0ff', style: 5 },
]
/** Version 1 kept one weight per rep range and one number for all sets. */
function upgrade(p) {
  const old = p.w ?? {}, item = ({ ex, sets, reps, lb, up, section }) => ({ ex: ex === 'stairway' ? 'stairrun' : ex, section, sets: Array.from({ length: sets }, () => ({ lb: lb ?? 0, reps })), ...(up > 0 ? { up } : {}) })
  const past = [...(p.sessions ?? []).flatMap((s) => s.items.map((k) => ({ ...k, t: s.start }))), ...(p.draft?.items ?? []).map((k) => ({ ...k, t: p.draft.start }))]
  p.char = { ...(OLD_LOOKS[p.look] ?? OLD_LOOKS[0]) }
  p.w = {}; delete p.look; delete p.bench
  for (const [id, w] of Object.entries(old)) {
    if (!BY_ID[id] || id === 'stairway') continue
    if (isWeighted(id)) {
      for (const slot of ['12', '8', 'max']) if (w[slot]) {
        // Rebuild the steps from past sessions, ending at the saved number.
        for (const k of past) if (k.ex === id && (k.reps <= 1 ? 'max' : k.reps >= 10 ? '12' : '8') === slot && k.lb <= w[slot]) improve(p, id, slot, k.lb, k.t)
        improve(p, id, slot, w[slot], p.draft?.start ?? past.at(-1)?.t ?? Date.now())
        if (slot === 'max') p.w[id].useMax = true
      }
    } else for (const k of past) if (k.ex === id) improve(p, id, 'best', k.reps, k.t)
  }
  for (const s of p.sessions ?? []) s.items = s.items.map(item)
  if (p.draft) {
    p.draft.items = (p.draft.items ?? []).map(item)
    const L = p.draft.live
    if (L) p.draft.live = { section: L.section, t0: L.t0, i: 0, s: 0, list: L.list.map((k) => ({ ex: k.ex === 'stairway' ? 'stairrun' : k.ex, sets: Array.from({ length: k.sets }, (_, i) => ({ lb: k.lb, reps: k.reps, done: i < (L.round ?? 0) })) })) }
  }
}
/** Sets of 9 to 11 used to be filed under 8 reps. Takes those steps out again, unless 8 reps were done at that weight too. */
function dropFalseEights(p) {
  const items = [...(p.sessions ?? []), ...(p.draft ? [p.draft] : [])].flatMap((s) => s.items ?? [])
  for (const id in p.w ?? {}) {
    const h = p.w[id]?.hist; if (!h?.['8']) continue
    const did = (lb, ok) => items.some((k) => k.ex === id && k.sets?.some((s) => s.lb === lb && ok(s.reps)))
    h['8'] = h['8'].filter((x) => did(x.v, (r) => r === 8) || !did(x.v, (r) => r > 8 && r < 12))
  }
}
/** Brings any saved file up to date and drops exercises this version does not know, so old or odd data never stops the app. */
export function clean(raw) {
  const s = raw && Array.isArray(raw.profiles) ? raw : empty()
  s.dare = (Array.isArray(s.dare) ? s.dare : []).filter(addDare)
  for (const p of s.profiles) {
    if (!p.char) upgrade(p)
    else if (!(s.v >= 3)) dropFalseEights(p)
    p.char = updateLook(p.char)
    p.w ??= {}; p.favs ??= {}; p.types ??= {}; p.sessions ??= []; p.runs ??= []; p.seen ??= {}; p.buddy ??= null
    // Favorites sit on the main ticket of a move with several kinds.
    for (const k in p.favs) p.favs[k] = [...new Set(p.favs[k].map((id) => BY_ID[id]?.of ?? id))]
    const d = p.draft
    if (d) {
      if (!(d.luck >= 0 && d.luck < 1)) d.luck = Math.random()
      d.picks = (d.picks ?? []).filter((x) => BY_ID[x]); d.items ??= []; d.done ??= []
      if (d.live) { const n = d.live.list.length; d.live.list = d.live.list.filter((k) => BY_ID[k.ex] && k.sets?.length); if (d.live.list.length !== n) d.live.i = d.live.s = 0; if (!d.live.list.length) d.live = null }
      if (!sections(d).some((x) => x.id === d.section)) d.section = SECTIONS[0].id
    }
  }
  s.v = 3
  if (!s.profiles.some((p) => p.id === s.active)) s.active = s.profiles[0]?.id ?? null
  return s
}
/** Remembers a Darebee workout that was picked, so it still has its name later. */
export function keepDare(state, id) { const m = BY_ID[id].dare; if (m && !state.dare.some((x) => x.u === m.u)) state.dare.push(m) }
export function load() {
  try { return clean(JSON.parse(globalThis.Native ? Native.load() : localStorage.getItem(KEY))) } catch (e) { console.error(e); return empty() }
}
export function save(state) {
  const text = JSON.stringify(state)
  if (globalThis.Native) Native.save(text)
  else localStorage.setItem(KEY, text)
}
