// Profiles, saved weights, the workout in progress and past sessions. No screen code here, so it can be tested alone.
import { BY_ID, SECTIONS } from './exercises.js'

export const BENCH = { 12: 145, 8: 150, max: 180 }
const SCALE = { 12: 1, 8: BENCH[8] / BENCH[12], max: BENCH.max / BENCH[12] }
export const STEP = 5
const round = (n) => Math.max(STEP, Math.round(n / STEP) * STEP)
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

export const isWeighted = (id) => BY_ID[id].seed > 0
export const slotFor = (reps) => (reps <= 1 ? 'max' : reps >= 10 ? '12' : '8')

export function newProfile(name, look = 0, bench = BENCH[12]) {
  return { id: uid(), name: name.trim().slice(0, 14) || 'LIFTER', look, bench, w: {}, sessions: [], draft: null }
}
/** Saved weight for an exercise at a rep range, or a starting guess scaled from the profile's bench. */
export function weightOf(p, id, slot) {
  const saved = p.w[id]?.[slot]
  if (saved != null) return saved
  const seed = BY_ID[id].seed
  return seed ? round(seed * (p.bench / BENCH[12]) * SCALE[slot]) : 0
}
export function setWeight(p, id, slot, lb) { (p.w[id] ??= {})[slot] = Math.max(0, Math.min(995, lb)) }
export const repsOf = (p, id) => p.w[id]?.reps ?? BY_ID[id].reps ?? 12
export function makePick(p, id, sets) {
  const reps = repsOf(p, id)
  return { ex: id, sets, reps, lb: weightOf(p, id, slotFor(reps)) }
}

export const newDraft = (now = Date.now()) => ({ start: now, section: SECTIONS[0].id, picks: [], done: [], items: [], live: null })
export function togglePick(draft, id) {
  const max = SECTIONS.find((s) => s.id === draft.section).max
  if (draft.picks.includes(id)) draft.picks = draft.picks.filter((x) => x !== id)
  else if (max === 1) draft.picks = [id]
  else if (draft.picks.length < max) draft.picks = [...draft.picks, id]
  else return false
  return true
}
export function startLive(p, list, now = Date.now()) {
  const d = p.draft
  d.live = { section: d.section, list, i: 0, round: 0, t0: now }
  for (const k of list) {
    const w = (p.w[k.ex] ??= {})
    w.reps = k.reps
    // First time doing something: what you chose becomes your number.
    if (w[slotFor(k.reps)] == null) setWeight(p, k.ex, slotFor(k.reps), k.lb)
  }
  d.picks = []
}
/** The plus and minus next to Finish: changes this set and what the app suggests next time. */
export function nudge(p, k, dir) {
  if (isWeighted(k.ex)) {
    const lb = Math.max(STEP, Math.min(995, k.lb + dir * STEP))
    k.up = (k.up ?? 0) + lb - k.lb; k.lb = lb
    setWeight(p, k.ex, slotFor(k.reps), lb)
  } else {
    const by = BY_ID[k.ex].timed ? 5 : 1, reps = Math.max(1, Math.min(600, k.reps + dir * by))
    k.up = (k.up ?? 0) + reps - k.reps; k.reps = reps
    ;(p.w[k.ex] ??= {}).reps = reps
  }
}
/** Files the running section and moves on. Returns the next section id, or null when all are done. */
export function finishLive(p) {
  const d = p.draft
  d.items.push(...d.live.list.map((k) => ({ ...k, section: d.live.section })))
  if (!d.done.includes(d.live.section)) d.done.push(d.live.section)
  d.live = null
  const next = SECTIONS.find((s) => !d.done.includes(s.id))
  if (next) d.section = next.id
  return next?.id ?? null
}
export function completeWorkout(p, now = Date.now()) {
  const d = p.draft
  if (!d?.items.length) return null
  const s = { id: uid(), start: d.start, end: now, items: d.items }
  p.sessions.push(s)
  p.draft = null
  return s
}

export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function byDay(p) {
  const m = {}
  for (const s of p.sessions) (m[dayKey(s.start)] ??= []).push(s)
  return m
}
/** Calendar cells for a month, padded with nulls so weeks start on Sunday. */
export function monthCells(year, month) {
  const lead = new Date(year, month, 1).getDay(), n = new Date(year, month + 1, 0).getDate()
  return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => dayKey(new Date(year, month, i + 1, 12)))]
}
export function amount(k) {
  const ex = BY_ID[k.ex]
  if (!ex) return ''
  const reps = ex.timed ? `${k.reps} sec` : isWeighted(k.ex) && k.reps === 1 ? 'max' : k.reps
  return `${k.sets} × ${reps}${k.lb ? ` · ${k.lb} lb` : ''}`
}

const KEY = 'poly-workout'
const empty = () => ({ v: 1, active: null, profiles: [] })
/** Drops anything that refers to exercises this version does not know, so an old or odd file never stops the app. */
export function clean(raw) {
  const s = raw && Array.isArray(raw.profiles) ? raw : empty()
  for (const p of s.profiles) {
    p.w ??= {}; p.sessions ??= []; p.bench ??= BENCH[12]; p.look ??= 0
    const d = p.draft
    if (d) {
      d.picks = (d.picks ?? []).filter((x) => BY_ID[x])
      if (d.live) { d.live.list = d.live.list.filter((k) => BY_ID[k.ex]); d.live.i = 0; if (!d.live.list.length) d.live = null }
    }
  }
  if (!s.profiles.some((p) => p.id === s.active)) s.active = s.profiles[0]?.id ?? null
  return s
}
export function load() {
  try { return clean(JSON.parse(globalThis.Native ? Native.load() : localStorage.getItem(KEY))) } catch { return empty() }
}
export function save(state) {
  const text = JSON.stringify(state)
  if (globalThis.Native) Native.save(text)
  else localStorage.setItem(KEY, text)
}
