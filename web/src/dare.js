// Workouts from darebee.com. Their artwork may not be put into apps, so this only reads the public list of names and
// labels their site publishes, draws its own tickets from it, and opens the real card on their site.
import { BY_ID } from './exercises.js'

const SITE = 'https://darebee.com/'
export const FOCUS = { 'full-body': 'Full body', 'upper-body': 'Upper body', 'lower-body': 'Lower body', abs: 'Abs' }
export const TYPE = { strength: 'Strength', cardio: 'Cardio', metcon: 'Metcon', hiit: 'HIIT', combat: 'Combat', yoga: 'Yoga', stretching: 'Stretching', wellness: 'Wellness' }
export const LEVEL = { light: 'Light', easy: 'Easy', normal: 'Normal', hard: 'Hard', advanced: 'Advanced' }
export const GEAR = { none: 'No equipment', dumbbells: 'Dumbbells', bar: 'Pull-up bar', bells: 'Kettlebells', barbell: 'Barbell', ball: 'Ball', weapons: 'Weapons', other: 'Other' }
const GROUP = { 'full-body': 'cardio', 'upper-body': 'chest', 'lower-body': 'legs', abs: 'core' }
// The loop shown on a ticket: one move in the spirit of the workout, not its exact contents.
const SHOW = {
  yoga: ['cobra', 'bridge', 'plank'], stretching: ['cobra', 'bridge'], wellness: ['bridge', 'jacks'],
  abs: ['situps', 'legraise', 'twist', 'vups', 'plank', 'climbers'], 'upper-body': ['pushups', 'pushwide', 'pushclose', 'pushdiamond'],
  'lower-body': ['lunge', 'wallsit', 'highknees', 'calf'], 'full-body': ['burpees', 'jacks', 'climbers', 'highknees', 'pushups'],
}
const hash = (t) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Checks one entry, from their list, a saved file or a buddy's phone, and makes it usable like any exercise. */
export function addDare(m) {
  if (!m || typeof m.u !== 'string' || !/^[a-z0-9-]{1,90}$/.test(m.u) || typeof m.t !== 'string') return null
  const id = 'db~' + m.u
  if (BY_ID[id]) return BY_ID[id]
  const pick = (map, v, or) => (Object.hasOwn(map, v) ? v : or)
  const f = pick(FOCUS, m.f, 'full-body'), ty = pick(TYPE, m.ty, 'strength'), d = pick(LEVEL, m.d, 'normal'), e = pick(GEAR, m.e, 'none')
  const name = m.t.replace(/&/g, 'and').replace(/[<>"`]/g, '').replace(/ Workout$/, '').trim().slice(0, 48)
  if (!name) return null
  const list = (SHOW[ty] ?? SHOW[f]).filter((x) => BY_ID[x]), pic = list[hash(m.u) % list.length], { of, ladder, type, ...ex } = BY_ID[pic]
  return (BY_ID[id] = { ...ex, id, name, pic, back: '~' + f, group: GROUP[f], cats: '', weighted: 0, timed: false, reps: 1, rounds: true, dare: { u: m.u, t: m.t.slice(0, 60), f, ty, d, e } })
}

let list = null, loading = null
/** Fetches their list once a day. The phone keeps a copy, so most visits send nothing. */
export function loadDare() {
  return (loading ??= fetch(`${SITE}workouts.json?v=${new Date().toISOString().slice(0, 10)}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
    .then((all) => { list = all.map((x) => ({ u: String(x.u ?? '').replace(/^workouts\/|\.html$/g, ''), t: String(x.t ?? ''), f: x.f, ty: x.ty, d: x.d, e: x.e || 'none', em: Array.isArray(x.em) ? x.em : [] })).filter((x) => /^[a-z0-9-]{1,90}$/.test(x.u) && x.t); return list })
    .catch((e) => { loading = null; throw e }))
}
export const dareReady = () => !!list
/** want: { f, ty, d, e }, each 'all' or one key. */
export function findDare(want, text = '', from = list ?? []) {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  return from.filter((x) => ['f', 'ty', 'd'].every((k) => want[k] === 'all' || x[k] === want[k]) && (want.e === 'all' || x.e === want.e || x.em?.includes(want.e)) && words.every((w) => x.t.toLowerCase().includes(w)))
}
export function openDare(id) {
  const u = BY_ID[id].dare.u
  if (globalThis.Native?.card) Native.card(u); else window.open(`${SITE}workouts/${u}.html`, '_blank', 'noopener')
}
