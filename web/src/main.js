import '@fontsource/zen-dots/latin-400.css'
import '@fontsource/chakra-petch/latin-600.css'
import './style.css'
import * as S from './store.js'
import { EXERCISES, BY_ID, GROUPS, SECTIONS, MUSCLES, muscles, typesOf } from './exercises.js'
import { GRAY, HAIR, TOPS, BOTTOMS, SIZES } from './rig-look.js'
import { Stage } from './stage.js'
import { mountTickets, tickTickets, setTicketLook } from './tickets.js'
import { wipe, burst, thump, buzz } from './motion.js'

const $ = (s, r = document) => r.querySelector(s)
const ui = $('#ui'), over = $('#over'), tabs = $('#tabs')
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const state = S.load()
const me = () => state.profiles.find((p) => p.id === state.active)
const save = () => S.save(state)
const secName = (id) => SECTIONS.find((s) => s.id === id)
const g = (id) => GROUPS[BY_ID[id].group].color
const lift = (id) => `<canvas data-ex="${id}" style="--g:${g(id)}"></canvas>`
const gem = (l) => `<svg class="gem" viewBox="0 0 34 36" aria-hidden="true"><path fill="${l.style ? l.hair : l.skin}" d="M17 0 32 9 26 16H5L2 9z"/><path fill="${l.skin}" d="M5 12h22l-3 9-7 6-8-6z"/><path fill="${l.top}" stroke="#1b1e2e" stroke-width=".6" d="M4 26l9-3 4 4 5-4 8 4 1 10H2z"/><path fill="${l.accent}" d="M14 29h6l-3 5z"/></svg>`
const icon = {
  gym: '<svg viewBox="0 0 24 24"><path d="M1 9l3-1v8l-3-1zM5 5l4-1v16l-4-1zM10 10h4v4h-4zM15 4l4 1v14l-4 1zM20 8l3 1v6l-3 1z"/></svg>',
  weights: '<svg viewBox="0 0 24 24"><path d="M2 14l5-2v10H2zM9 8l5-2v16H9zM16 3l6-2v21h-6z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><path d="M2 5l4-1V1h3v3h6V1h3v3l4 1v4H2zM2 11h20l-1 12H3zM7 14l3 5 7-6-7 9z" fill-rule="evenodd"/></svg>',
  crew: '<svg viewBox="0 0 24 24"><path d="M8 2l5 3-1 6-4 2-4-2-1-6zM1 22l2-7 5-1 5 1 2 7zM17 5l4 2-1 5-3 1-2-1 1-5zM16 14l5 1 2 7h-6z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 1l3.2 7.2 7.8.8-5.800 5.300 1.600 7.700L12 18l-6.800 4 1.600-7.700L1 9l7.800-.8z"/></svg>',
  turn: '<svg viewBox="0 0 24 24"><path d="M3 9l6-6v4h6l6 5-3 3-4-4H9v4zM21 16l-6 6v-4H9l-4-4 2-2 3 2h5v-4z"/></svg>',
  tick: '<svg viewBox="0 0 24 24"><path d="M2 13l4-4 4 4L19 3l3 4-12 14z"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 2l5 4-7 6 7 6-5 4L3 12z"/></svg>',
}

const stage = new Stage($('#stage'))
let view = 'home', stageOn = true, filter = 'all', wfilter = 'all', query = '', wquery = '', setup = null, form = null, part = 'skin', month = null, day = null, sheet = null, pad = null

// ---------------------------------------------------------------- screens
const screens = {
  home() {
    const p = me(), days = S.byDay(p), now = new Date(), d = p.draft
    const week = Array.from({ length: 7 }, (_, i) => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i, 12); return `<div class="${days[S.dayKey(x)] ? 'hit' : ''} ${i === now.getDay() ? 'today' : ''}">${'SMTWTFS'[i]}</div>` }).join('')
    return `<div class="screen in"><button class="who mid" data-do="go:crew">${gem(p.char)}${esc(p.name)}</button><div class="space"></div>
      <div class="week" aria-label="This week">${week}</div>
      ${d ? `<button class="btn big sun wide" data-do="resume"><span class="bob">Resume workout</span></button><button class="btn small ink wide" style="margin-top:8px" data-do="ask-discard">Discard it</button>`
        : `<button class="btn big wide" data-do="start"><span class="bob">Start new workout</span></button>`}</div>`
  },
  pick() {
    const d = me().draft, sec = secName(d.section)
    const n = d.picks.length
    return `<div class="screen solid full"><div class="row"><button class="btn back paper" data-do="go:home" aria-label="Back">${icon.back}</button><div class="grow"><h2 class="title">${sec.name}</h2><p class="sub">${sec.hint}</p></div>${d.items.length ? '<button class="btn small ink" data-do="review">Wrap up</button>' : ''}</div>
      <div class="sections">${SECTIONS.map((s) => `<button class="${s.id === d.section ? 'on' : ''} ${d.done.includes(s.id) ? 'done' : ''}" data-do="section:${s.id}">${s.name}</button>`).join('')}</div>
      <input class="find" type="search" data-in="q" autocomplete="off" placeholder="Search workouts" aria-label="Search workouts" value="${esc(query)}">
      ${chips('filter', filter, 'For you')}
      <div class="scroll"><div class="tickets stagger" id="list">${ticketList()}</div></div>
      <div class="dock"><button class="btn wide" id="confirm" data-do="confirm" ${n ? '' : 'disabled'}>${confirmText(n, sec)}</button></div></div>`
  },
  setup() {
    const d = me().draft, sec = secName(d.section)
    return `<div class="screen solid full"><div class="row"><button class="btn back paper" data-do="go:pick" aria-label="Back">${icon.back}</button><div class="grow"><h2 class="title">Lock it in</h2><p class="sub">${sec.name}</p></div></div>
      <div class="scroll stagger" style="margin-top:8px">${setup.map((k, i) => setupCard(k, i)).join('')}</div>
      <div class="dock"><button class="btn wide" data-do="live"><span class="bob">Let's go</span></button></div></div>`
  },
  live() {
    const L = me().draft.live, k = L.list[L.i], ex = BY_ID[k.ex], w = S.isWeighted(k.ex), last = S.lastTime(me(), k.ex), unit = ex.timed ? 'sec' : 'reps'
    return `<div class="screen hud full" style="padding-bottom:calc(var(--bottom) + 14px)"><div class="row"><span class="plate">${secName(L.section).name}</span><span class="plate num" id="clock">0:00</span></div>
      <h1>${ex.name}</h1>${L.list.length > 1 ? `<div class="combo">${L.list.map((x, i) => `<button class="${i === L.i ? 'on' : ''} ${x.sets.every((q) => q.done) ? 'done' : ''}" data-do="show:${i}">${BY_ID[x.ex].name}</button>`).join('')}</div>` : ''}
      <div class="space"></div>
      <p class="plate last">${last ? `Last time, ${shortDate(last.t)}` : 'First time doing this one'}</p>
      <div class="sets">${k.sets.map((q, i) => `<div class="${i === L.s && !q.done ? 'now' : ''} ${q.done ? 'done' : ''}">
        <span class="was">${last?.sets[i] ? S.setText(k.ex, last.sets[i]) : '–'}</span>
        ${w ? `<button class="num" data-do="cell:${i}:lb" aria-label="Set ${i + 1} weight">${q.lb ?? '?'}<small>lb</small></button>` : ''}<button class="num" data-do="cell:${i}:reps" aria-label="Set ${i + 1} ${unit}">${q.reps}<small>${unit}</small></button>
        <button class="tick" data-do="tick:${i}" aria-pressed="${q.done}" aria-label="Set ${i + 1} done">${q.done ? icon.tick : i + 1}</button></div>`).join('')}</div>
      <div class="finish"><button class="btn ink pm" data-do="nudge:-1" aria-label="Lower">−</button><button class="btn" data-do="finish">Finish</button><button class="btn teal pm" data-do="nudge:1" aria-label="Improve">+</button></div></div>`
  },
  review() {
    const d = me().draft, all = SECTIONS.every((s) => d.done.includes(s.id))
    return `<div class="screen" style="padding-bottom:0"><div class="hud"><h1 class="logo" style="font-size:34px">${all ? 'All<br><b>cleared!</b>' : 'Nice<br><b>work!</b>'}</h1></div><div class="space"></div>
      <div class="panel"><div style="max-height:34vh;overflow-y:auto">${d.items.map(itemRow).join('')}</div>
      <button class="btn wide" style="margin-top:12px" data-do="complete">Complete workout</button><button class="btn small sky wide" style="margin-top:8px" data-do="more">Add a workout</button></div></div>`
  },
  calendar() {
    const p = me(), days = S.byDay(p), now = new Date()
    month ??= [now.getFullYear(), now.getMonth()]
    day ??= S.dayKey(now)
    const [y, m] = month, cells = S.monthCells(y, m), hits = cells.filter((c) => c && days[c]).length
    const top = (list) => { const n = {}; list.flatMap((s) => s.items).forEach((k) => { const q = BY_ID[k.ex]?.group; if (q) n[q] = (n[q] ?? 0) + 1 }); return GROUPS[Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0]]?.color ?? '#f4431f' }
    return `<div class="screen solid"><h2 class="title" style="margin-bottom:12px">Calendar</h2><div class="scroll stagger" style="padding-top:0">
      <div class="stats"><div><span class="num">${hits}</span>this month</div><div><span class="num">${Object.keys(days).length}</span>days total</div><div><span class="num">${weekRun(days)}</span>weeks in a row</div></div>
      <div class="card" style="--n:1"><div class="row" style="margin-bottom:10px"><button class="btn back sky" data-do="month:-1" aria-label="Previous month">${icon.back}</button><h3 class="grow" style="text-align:center">${new Date(y, m, 1).toLocaleString('en-US', { month: 'long' })}<br><small>${y}</small></h3><button class="btn back sky" data-do="month:1" aria-label="Next month"><span style="transform:scaleX(-1)">${icon.back}</span></button></div>
        <div class="cal">${[...'SMTWTFS'].map((x) => `<b>${x}</b>`).join('')}${cells.map((c, i) => (c ? `<button class="day ${days[c] ? 'hit' : ''} ${c === S.dayKey(now) ? 'today' : ''} ${c === day ? 'sel' : ''}" style="--n:${i};${days[c] ? `--g:${top(days[c])}` : ''}" data-do="day:${c}">${+c.slice(8)}</button>` : '<span></span>')).join('')}</div></div>
      <div id="day" style="--n:2">${dayCards(days)}</div></div></div>`
  },
  weights() {
    return `<div class="screen solid"><h2 class="title" style="margin-bottom:10px">Weights</h2>
      <input class="find" type="search" data-in="wq" autocomplete="off" placeholder="Search workouts" aria-label="Search workouts" value="${esc(wquery)}">
      ${chips('wfilter', wfilter, 'All')}
      <div class="scroll"><div class="card" id="list">${weightList()}</div></div></div>`
  },
  crew() {
    return `<div class="screen"><h1 class="logo">Who's<br><b>lifting?</b></h1><div class="space"></div><div class="stagger">
      ${state.profiles.map((p, i) => `<div class="card row" style="--n:${i};margin-bottom:8px;padding:9px 12px;${p.id === state.active ? 'background:var(--sun)' : ''}"><button class="row grow" style="text-align:left;min-height:46px" data-do="be:${p.id}">${gem(p.char)}<span class="grow"><b style="font-size:18px">${esc(p.name)}</b><br>${Object.keys(S.byDay(p)).length} workout days</span></button><button class="btn small paper" data-do="edit:${p.id}">Edit</button></div>`).join('')}</div>
      <button class="btn sky wide" data-do="new-person">Add a person</button></div>`
  },
  person() {
    const f = form, back = state.profiles.length > 0
    return `<div class="screen" style="padding-bottom:0"><div class="row">${back ? `<button class="btn back paper" data-do="go:crew" aria-label="Back">${icon.back}</button>` : ''}<h1 class="logo grow" style="font-size:24px">${f.id ? 'Edit' : 'New'} <b>lifter</b></h1></div><div class="space"></div>
      <div class="panel"><label for="name">Name</label><input id="name" data-in="name" maxlength="14" autocomplete="off" value="${esc(f.name)}" placeholder="Your name">
      <button class="btn wide" style="margin-top:14px" data-do="creator">${f.id ? 'Change character' : 'Create character'}</button>
      ${f.id ? '<button class="btn small sky wide" style="margin-top:8px" data-do="save-person">Save</button>' : ''}${f.id && state.profiles.length > 1 ? `<button class="link" data-do="ask-remove:${f.id}">Delete this person</button>` : ''}</div></div>`
  },
  creator() {
    return `<div class="screen" style="padding-bottom:0"><div class="row"><button class="btn back paper" data-do="go:person" aria-label="Back">${icon.back}</button><h1 class="logo grow" style="font-size:24px">${esc(form.name)}</h1></div><div class="space"></div>
      <div class="panel maker"><div class="chips">${PARTS.map(([k, t]) => `<button class="${part === k ? 'on' : ''}" data-do="part:${k}">${t}</button>`).join('')}</div>
      <div id="maker">${makerPart()}</div><button class="btn wide" data-do="save-person">Done</button></div></div>`
  },
}

// ---------------------------------------------------------------- character creator
const PARTS = [['skin', 'Face'], ['hair', 'Hair'], ['top', 'Top'], ['bottom', 'Legs'], ['body', 'Body']]
const COLORS = {
  skin: ['#fbe0cb', '#f0c49c', '#dda877', '#c98a5e', '#a56a43', '#7d5138', '#54362a', '#b9bec7'],
  hair: ['#23181c', '#4a2f22', '#8a5a34', '#d9a441', '#e8622c', '#c9ccd4', '#3f5bd6', '#ec4b8f'],
  cloth: ['#f2f0e6', '#2b2d3a', '#f4431f', '#ff8a1f', '#ffc62b', '#3f9b3a', '#1fb8a6', '#18a0ff', '#3a3fa8', '#8b5cf0', '#ec4b8f', '#a3a9b4'],
}
const swatches = (name, f, list) => `<label>${name}</label><div class="swatches">${list.map((c) => `<button class="${form.char[f] === c ? 'on' : ''}" style="--c:${c}" data-do="tint:${f}:${c}" aria-label="${name} ${c}" aria-pressed="${form.char[f] === c}"></button>`).join('')}</div>`
const styles = (name, f, list) => `<label>${name}</label><div class="chips">${list.map((t, i) => `<button class="${form.char[f] === i ? 'on' : ''}" data-do="style:${f}:${i}">${t}</button>`).join('')}</div>`
const slider = (name, f) => `<label class="size">${name}<input type="range" min="-1" max="1" step="0.1" value="${form.char[f]}" data-in="size:${f}"></label>`
const makerPart = () => ({
  skin: () => swatches('Skin', 'skin', COLORS.skin) + slider('Chin', 'chin'),
  hair: () => styles('Hairstyle', 'style', HAIR) + swatches('Hair color', 'hair', COLORS.hair),
  top: () => styles('Top', 'topStyle', TOPS) + swatches('Top color', 'top', COLORS.cloth) + swatches('Trim', 'accent', COLORS.cloth),
  bottom: () => styles('Bottoms', 'bottomStyle', BOTTOMS) + swatches('Bottoms color', 'bottom', COLORS.cloth) + swatches('Shoes', 'shoe', COLORS.cloth),
  body: () => `<div class="sizes">${Object.entries(SIZES).map(([k, t]) => slider(t, k)).join('')}</div>`,
})[part]()
let lookDue = false
/** Rebuilds the model at most once a frame, so sliders stay smooth. */
function relook() { if (lookDue) return; lookDue = true; requestAnimationFrame(() => { lookDue = false; if (form) stage.setLook(form.char) }) }
const aim = () => stage.look(part === 'skin' || part === 'hair' ? 'face' : 'body')

// ---------------------------------------------------------------- pieces
const chips = (act, on, all) => `<div class="chips slide">${[['all', all], ...Object.entries(GROUPS).map(([k, v]) => [k, v.name])].map(([k, t]) => `<button class="${on === k ? 'on' : ''}" data-do="${act}:${k}">${t}</button>`).join('')}</div>`
const shortDate = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
/** A picture you can swipe over to see the muscles. */
function flip(id) {
  const [main, help] = muscles(id), names = (l) => l.map((m) => MUSCLES[m]).join(', ')
  return `<div class="flip"><div class="face"><canvas data-ex="${id}"></canvas></div><div class="face rear"><canvas data-ex="m:${id}"></canvas><p><b>${names(main)}</b>${help.length ? ` <span>${names(help)}</span>` : ''}</p></div></div>`
}
function ticketList() {
  const p = me(), d = p.draft, sec = secName(d.section), list = S.ticketsFor(p, sec, filter, query)
  return list.map((e, i) => {
    const at = d.picks.indexOf(e.id), fav = S.isFav(p, sec.id, e.id)
    return `<div class="ticket ${at >= 0 ? 'on' : ''}" data-id="${e.id}" style="--g:${GROUPS[e.group].color};--n:${Math.min(i, 9)};--tilt:${[-1.3, 0.9, 0.6, -0.8, 1.2][i % 5]}deg"><button class="tk" aria-pressed="${at >= 0}" data-do="pick:${e.id}"><div class="pic">${flip(e.id)}</div><div class="nm">${e.name}</div></button><button class="fav ${fav ? 'on' : ''}" aria-pressed="${fav}" aria-label="Favorite ${e.name} for ${sec.name}" data-do="fav:${e.id}">${icon.star}</button><button class="turn" aria-label="Show muscles for ${e.name}" data-do="turn">${icon.turn}</button>${at >= 0 ? stamp(at, sec) : ''}</div>`
  }).join('') || '<p class="none">No workouts match.</p>'
}
function weightList() {
  const p = me(), list = wquery ? S.search(EXERCISES, wquery) : EXERCISES.filter((e) => wfilter === 'all' || e.group === wfilter)
  const cell = (id, slot) => `<span class="num ${S.current(p, id, slot) ? '' : 'nil'}">${S.current(p, id, slot) ?? '–'}</span>`
  if (!list.length) return '<p>No workouts match.</p>'
  return `<div class="wrow head"><span></span><span></span><span>12</span><span>8</span><span>${list.some((e) => p.w[e.id]?.useMax) ? 'MAX' : ''}</span></div>` + list.map((e) => `<button class="wrow" data-do="weight:${e.id}">${lift(e.id)}<span>${e.name}</span>${S.isWeighted(e.id) ? cell(e.id, '12') + cell(e.id, '8') + (p.w[e.id]?.useMax ? cell(e.id, 'max') : '<span></span>') : `<span class="span">${S.current(p, e.id, 'best') ? `Best ${S.current(p, e.id, 'best')} ${e.timed ? 'sec' : 'reps'}` : '–'}</span>`}</button>`).join('')
}

const stamp = (at, sec) => `<div class="stamp">${sec.max > 1 ? at + 1 : '✓'}</div>`
const confirmText = (n, sec) => (n ? (sec.max > 1 ? `Confirm ${n} of ${sec.max}` : 'Confirm') : 'Pick a ticket')
function itemRow(k) {
  const ex = BY_ID[k.ex]; if (!ex) return ''
  return `<div class="item">${lift(k.ex)}<div class="grow" style="flex:1">${ex.name}<br><span>${S.amount(k)}</span></div>${k.up > 0 ? `<span class="up">+${k.up} ${S.isWeighted(k.ex) ? 'lb' : ex.timed ? 'sec' : 'reps'}</span>` : ''}</div>`
}
function setupCard(k, i) {
  const p = me(), ex = BY_ID[k.ex], w = S.isWeighted(k.ex), last = S.lastTime(p, k.ex), types = typesOf(k.ex)
  const quick = w ? [[12, '12'], [8, '8'], ...(p.w[k.ex]?.useMax ? [[1, 'MAX']] : [])] : ex.timed ? [[30, '30s'], [45, '45s'], [60, '60s']] : [[10, '10'], [15, '15'], [20, '20']]
  const line = (name, f, val, unit) => `<div class="step"><span>${name}</span><button class="btn sky" data-do="set:${i}:${f}:-1" aria-label="Less ${name}">−</button><button class="num" data-do="type:${i}:${f}" aria-label="Type ${name}">${val}${unit ? ` <small>${unit}</small>` : ''}</button><button class="btn sky" data-do="set:${i}:${f}:1" aria-label="More ${name}">+</button></div>`
  return `<div class="card ${setup.length === 1 ? 'solo' : ''}" style="--n:${i};--g:${g(k.ex)}"><div class="row"><div class="thumb">${flip(k.ex)}</div><div class="grow"><h3>${ex.name}</h3><div class="chips" style="margin-top:8px">${quick.map(([r, t]) => `<button class="${k.reps === r ? 'on' : ''}" data-do="reps:${i}:${r}">${t}</button>`).join('')}</div></div></div>
    ${types.length ? `<div class="chips slide" style="margin-top:10px">${types.map((t) => `<button class="${t.id === k.ex ? 'on' : ''}" data-do="kind:${i}:${t.id}">${t.type}</button>`).join('')}</div>` : ''}
    ${last ? `<p style="margin-top:8px">Last time: ${S.amount({ ex: k.ex, sets: last.sets })}</p>` : ''}
    ${line(ex.timed ? 'Time' : 'Reps', 'reps', k.reps, ex.timed ? 'sec' : '')}${line('Sets', 'n', k.n)}${w ? line(ex.ladder ? 'Start at' : 'Weight', 'lb', k.lb ?? '?', 'lb') : ''}</div>`
}
function dayCards(days) {
  const when = new Date(day + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const list = days[day] ?? []
  if (!list.length) return `<div class="card"><h3>${when}</h3><p style="margin-top:6px">No workout on this day.</p></div>`
  return list.map((s) => `<div class="card"><h3>${when}</h3><p style="margin:4px 0 6px">${new Date(s.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}, ${Math.max(1, Math.round((s.end - s.start) / 60000))} min</p>${s.items.map((k, i) => `${i === 0 || s.items[i - 1].section !== k.section ? `<p style="color:#4a5870;margin-top:6px">${secName(k.section)?.name ?? ''}</p>` : ''}${itemRow(k)}`).join('')}<button class="link" data-do="ask-drop:${s.id}">Delete this session</button></div>`).join('')
}
function weekRun(days) {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - d.getDay())
  const has = () => Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(x.getDate() + i); return S.dayKey(x) }).some((k) => days[k])
  let n = has() ? 1 : 0
  for (;;) { d.setDate(d.getDate() - 7); if (!has()) return n; n++ }
}

// ---------------------------------------------------------------- drawing
const onStage = { home: 'idle', crew: 'idle', person: 'idle', creator: 'idle', review: 'cheer' }
const mainTabs = ['home', 'weights', 'calendar', 'crew']
function paint() {
  ui.innerHTML = screens[view]()
  ui.querySelectorAll('.in').forEach((el) => [...el.children].forEach((c, i) => c.style.setProperty('--n', i)))
  tabs.classList.toggle('hide', !mainTabs.includes(view))
  tabs.innerHTML = [['home', 'Gym', 'gym'], ['weights', 'Weights', 'weights'], ['calendar', 'Calendar', 'calendar'], ['crew', 'Profiles', 'crew']].map(([v, t, i]) => `<button class="${v === view ? 'on' : ''}" ${v === view ? 'aria-current="page"' : ''} data-do="go:${v}">${icon[i]}${t}</button>`).join('')
  mountTickets(ui)
}
function show(next) {
  view = next
  stageOn = next in onStage || next === 'live'
  stage.lift({ home: 0.11, person: 0.16, creator: 0.24, review: 0.17, live: 0.13 }[next] ?? 0.05)
  if (next in onStage) { stage.setLook(next === 'person' || next === 'creator' ? form.char : me().char); next === 'review' ? stage.idle('cheer', 'Workout', 'Cleared') : stage.idle('idle', form && !me() ? 'Gym' : me()?.name); if (next === 'creator') aim() }
  if (next === 'live') { stage.setLook(me().char); playLive() }
  globalThis.Native?.keepOn(next === 'live')
  paint()
}
function playLive() {
  const L = me().draft.live, k = L.list[L.i]
  stage.play(k.ex, S.amount(k))
}
let from = null
const colorFor = { home: '#18a0ff', weights: '#f4431f', calendar: '#1fb8a6', crew: '#ffc62b', person: '#ffc62b', creator: '#f4431f', pick: '#18a0ff', setup: '#f4431f', live: '#ffc62b', review: '#1fb8a6' }
const go = (next) => { wipe(colorFor[next], () => show(next), from) }
/** Redraw without replaying the entrance, keeping the scroll position. */
function refresh() {
  const y = $('.scroll', ui)?.scrollTop
  paint()
  ui.querySelectorAll('.stagger, .in').forEach((e) => e.classList.remove('stagger', 'in'))
  if (y) $('.scroll', ui).scrollTop = y
}
function toast(t) { $('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 1500) }
function ask(title, text, yes, act) { over.innerHTML = `<div class="sheet"><h2>${title}</h2><p>${text}</p><div class="row" style="margin-top:16px"><button class="btn paper grow" data-do="close">Keep it</button><button class="btn grow" data-do="${act}">${yes}</button></div></div>` }
const SLOT = { 12: '12 reps', 8: '8 reps', max: 'Max', best: 'Best' }
const unitOf = (id) => (S.isWeighted(id) ? 'lb' : BY_ID[id].timed ? 'sec' : 'reps')
function weightSheet(id) {
  const p = me()
  // Edits start from the numbers as they were when the sheet opened, so tapping down and back up keeps the dates.
  if (sheet?.id !== id) sheet = { id, base: structuredClone(p.w[id]?.hist ?? {}) }
  const u = unitOf(id), slots = S.slotsOf(p, id)
  const top = Math.max(1, ...state.profiles.flatMap((q) => slots.map((s) => S.current(q, id, s) ?? 0)))
  const any = slots.some((s) => S.current(p, id, s))
  over.innerHTML = `<div class="sheet"><h2>${BY_ID[id].name}</h2>${slots.map((s) => `<div class="step"><span>${SLOT[s]}</span><button class="btn sky" data-do="w:${id}:${s}:-1" aria-label="Lower ${SLOT[s]}">−</button><button class="num" data-slot="${s}" data-do="wtype:${id}:${s}" aria-label="Type ${SLOT[s]}">${S.current(p, id, s) ?? '–'} <small>${u}</small></button><button class="btn sky" data-do="w:${id}:${s}:1" aria-label="Raise ${SLOT[s]}">+</button></div>`).join('')}
    ${S.isWeighted(id) ? `<button class="check ${p.w[id]?.useMax ? 'on' : ''}" role="switch" aria-checked="${!!p.w[id]?.useMax}" data-do="use-max:${id}"><i>${icon.tick}</i>Track a max</button>` : ''}
    ${any ? `<button class="graph" data-do="focus:${id}" aria-label="Open progress"><div class="bars" style="grid-template-columns:repeat(${slots.length},1fr)">${slots.map((s) => `<div><div class="set">${state.profiles.map((q, i) => { const v = S.current(q, id, s) ?? 0; return `<i style="--v:${(v / top) * 82};--c:${BARS[i % 6]};--n:${i}"><span>${v || ''}</span></i>` }).join('')}</div><p>${SLOT[s]}</p></div>`).join('')}</div>${state.profiles.length > 1 ? `<div class="legend">${state.profiles.map((q, i) => `<span><i style="--c:${BARS[i % 6]}"></i>${esc(q.name)}</span>`).join('')}</div>` : ''}<p class="open">Tap the graph to see each step up</p></button>` : ''}
    <button class="btn wide" style="margin-top:16px" data-do="close">Done</button></div>`
}
const BARS = ['#8a7fe0', '#ff9330', '#e0405a', '#1fb8a6', '#18a0ff', '#ffc62b']
/** One tall bar, built like the wall chart: a piece is added on top for every improvement. */
function focusSheet(id, slot, at) {
  const p = me(), slots = S.slotsOf(p, id).filter((s) => S.current(p, id, s))
  slot = slots.includes(slot) ? slot : slots[0]
  const h = S.histOf(p, id, slot), u = unitOf(id), i = at == null ? h.length - 1 : +at, big = Math.max(1, ...h.slice(1).map((x, j) => x.v - h[j].v))
  const cur = h[i], next = h[i + 1]
  const say = next ? `You were at <b>${cur.v} ${u}</b> from ${longDate(cur.t)} until ${longDate(next.t)}, when you reached ${next.v} ${u}.` : `You reached <b>${cur.v} ${u}</b> on ${longDate(cur.t)}. This is where you are now.`
  over.innerHTML = `<div class="sheet focus"><h2>${BY_ID[id].name}</h2><div class="chips">${slots.map((s) => `<button class="${s === slot ? 'on' : ''}" data-do="focus:${id}:${s}">${SLOT[s]}</button>`).join('')}</div>
    <p class="say" role="status">${say}</p>
    <div class="tower">${h.map((x, j) => `<button class="${j === i ? 'on' : ''} ${j ? '' : 'first'}" style="--c:${BARS[j % 6]};--n:${j};--h:${j ? 40 + ((x.v - h[j - 1].v) / big) * 44 : 110}px" data-do="focus:${id}:${slot}:${j}" aria-pressed="${j === i}"><span class="num">${x.v}</span><small>${j ? `+${Math.round((x.v - h[j - 1].v) * 10) / 10}` : 'start'}</small></button>`).reverse().join('')}</div>
    <button class="btn wide" style="margin-top:14px" data-do="weight:${id}">Back</button></div>`
}
const longDate = (t) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
/** Number pad. done(value) gets null when left empty; back() runs either way. */
function askNumber(title, unit, value, done, back) { pad = { title, unit, text: value == null ? '' : String(value), fresh: true, done, back }; drawPad(true) }
function drawPad(first) {
  over.innerHTML = `<div class="sheet"><h2>${pad.title}</h2><div class="readout num">${pad.text || '–'} <small>${pad.unit}</small></div><div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) => `<button class="btn paper" data-do="key:${k}" ${k === 'del' ? 'aria-label="Delete"' : ''}>${k === 'del' ? icon.back : k}</button>`).join('')}</div><div class="row" style="margin-top:10px"><button class="btn ink grow" data-do="close">Cancel</button><button class="btn grow" data-do="pad-ok">Set</button></div></div>`
  if (!first) still('.sheet')
}
const still = (sel) => over.querySelectorAll(sel).forEach((e) => (e.style.animation = 'none'))

// ---------------------------------------------------------------- actions
const actions = {
  go: (v) => { if (v !== view) go(v) },
  start() { const p = me(); p.draft = S.newDraft(); filter = 'all'; query = ''; save(); go('pick') },
  resume() { const d = me().draft; go(d.live ? 'live' : SECTIONS.every((s) => d.done.includes(s.id)) ? 'review' : 'pick') },
  'ask-discard': () => ask('Discard workout?', 'What you did in it so far will not be saved.', 'Discard', 'discard'),
  discard() { me().draft = null; save(); over.innerHTML = ''; refresh() },
  close() { const back = pad?.back; pad = null; over.innerHTML = ''; if (back) return back(); sheet = null; if (view === 'weights') refresh() },
  key(k) {
    if (pad.fresh && k !== 'del') pad.text = ''
    pad.fresh = false
    if (k === 'del') pad.text = pad.text.slice(0, -1); else if (pad.text.length < 5 && !(k === '.' && pad.text.includes('.'))) pad.text += k
    buzz(8); drawPad(); thump($('.readout'), 0.4)
  },
  'pad-ok'() { const v = parseFloat(pad.text), { done, back } = pad; pad = null; over.innerHTML = ''; done(Number.isFinite(v) ? v : null); save(); back?.() },
  section(id) { const d = me().draft; if (d.section === id) return; d.section = id; d.picks = []; filter = 'all'; query = ''; save(); paint() },
  filter(k) { filter = k; query = ''; swapChips(k); relist() },
  wfilter(k) { wfilter = k; wquery = ''; swapChips(k); relist() },
  fav(id) {
    const p = me(), sec = secName(p.draft.section)
    S.toggleFav(p, sec.id, id); save(); buzz(15); relist()
    const on = S.isFav(p, sec.id, id); toast(on ? `Favorite for ${sec.name}` : 'Removed from favorites')
    if (on) burst($(`.ticket[data-id="${id}"] .fav`), ['#ffc62b', '#ffffff'], 10)
  },
  turn(_, __, el) { turnOver($('.flip', el.closest('.ticket, .card'))) },
  pick(id, _, el) {
    const d = me().draft, sec = secName(d.section)
    if (!S.togglePick(d, id)) { thump($('#confirm'), 0.6); toast(`${sec.max} is the limit`); return }
    save()
    ui.querySelectorAll('.ticket').forEach((t) => {
      const at = d.picks.indexOf(t.dataset.id); t.classList.toggle('on', at >= 0); $('.tk', t).setAttribute('aria-pressed', at >= 0)
      const old = $('.stamp', t), text = sec.max > 1 ? at + 1 : '✓'
      if (at < 0) old?.remove(); else if (!old) t.insertAdjacentHTML('beforeend', stamp(at, sec)); else old.textContent = text
    })
    const c = $('#confirm'); c.disabled = !d.picks.length; c.textContent = confirmText(d.picks.length, sec)
    if (d.picks.includes(id)) { buzz(18); thump(c); burst($('.pic', el), [g(id), '#ffc62b', '#ffffff'], 10) }
  },
  confirm() { const p = me(), sec = secName(p.draft.section); setup = p.draft.picks.map((id) => S.makePick(p, id, sec.sets)); go('setup') },
  reps(i, r) { const k = setup[i]; k.reps = +r; k.lb = S.suggest(me(), k.ex, k.reps) ?? k.lb; recard(+i) },
  kind(i, id) { setup[i] = { ...S.makePick(me(), id, setup[i].n, true), n: setup[i].n }; recard(+i) },
  set(i, f, dir) {
    const k = setup[i]
    if (f === 'lb' && k.lb == null) return actions.type(i, f)
    change(k, f, k[f] + dir * (f === 'lb' ? S.STEP : f === 'reps' && BY_ID[k.ex].timed ? 5 : 1)); recard(+i, f)
  },
  type(i, f) { const k = setup[i]; askNumber({ lb: 'Weight', reps: BY_ID[k.ex].timed ? 'Time' : 'Reps', n: 'Sets' }[f], { lb: 'lb', reps: BY_ID[k.ex].timed ? 'sec' : 'reps', n: 'sets' }[f], k[f], (v) => change(k, f, v), () => recard(+i, f)) },
  live() { S.startLive(me(), setup); save(); buzz(30); go('live') },
  show(i) { const L = me().draft.live; L.i = +i; toOpenSet(L); save(); playLive(); stage.pop(); refresh() },
  cell(i, f) {
    const L = me().draft.live, k = L.list[L.i], timed = BY_ID[k.ex].timed
    askNumber(`Set ${+i + 1}`, f === 'lb' ? 'lb' : timed ? 'sec' : 'reps', k.sets[i][f], (v) => S.editSet(k, +i, f, v), () => { refresh(); stage.label(S.amount(k)) })
  },
  tick(i) {
    const L = me().draft.live, was = L.i, q = L.list[L.i].sets[i]
    if (q.done) { q.done = false; L.s = +i; save(); refresh(); return }
    L.s = +i
    const more = S.tick(L); save(); buzz(20)
    burst(ui.querySelectorAll('.tick')[i], ['#1fb8a6', '#ffc62b', '#ffffff'], 12)
    if (L.i !== was) { playLive(); stage.pop() }
    refresh()
    if (more) $('.sets .now')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); else { thump($('[data-do=finish]')); toast('All sets done') }
  },
  nudge(dir) {
    const L = me().draft.live, k = L.list[L.i], q = k.sets[L.s], f = S.isWeighted(k.ex) ? 'lb' : 'reps', step = f === 'lb' ? S.STEP : BY_ID[k.ex].timed ? 5 : 1
    if (q[f] == null) return actions.cell(L.s, f)
    const was = q[f]
    S.editSet(k, L.s, f, was + dir * step); save()
    if (q[f] === was) return
    refresh(); stage.label(S.amount(k)); buzz(20)
    const el = ui.querySelectorAll(`[data-do^="cell"][data-do$="${f}"]`)[L.s]; thump(el, 1.4)
    if (+dir > 0) { stage.pop(); burst(el, ['#1fb8a6', '#ffc62b', '#ffffff']) }
  },
  finish() {
    const L = me().draft.live, on = S.ticked(L), off = S.unticked(L)
    if (!on || !off) return actions.done('all')
    over.innerHTML = `<div class="sheet"><h2>${off} ${off === 1 ? 'set' : 'sets'} not ticked</h2><p>Did you do ${off === 1 ? 'it' : 'them'} too?</p><div class="row" style="margin-top:16px"><button class="btn paper grow" data-do="done:some">Leave out</button><button class="btn grow" data-do="done:all">Count all</button></div></div>`
  },
  done(which) { const next = S.finishLive(me(), which === 'all'); over.innerHTML = ''; filter = 'all'; query = ''; save(); buzz(40); burst($('[data-do=finish]'), undefined, 22); setTimeout(() => go(next ? 'pick' : 'review'), 160) },
  review: () => go('review'),
  more() { const d = me().draft; d.section = SECTIONS.find((s) => !d.done.includes(s.id))?.id ?? 'finisher'; d.picks = []; filter = 'all'; query = ''; save(); go('pick') },
  complete(_, __, el) { const s = S.completeWorkout(me()); save(); buzz(70); burst(el, undefined, 30); month = null; day = s && S.dayKey(s.start); if (s) { const d = new Date(s.start); month = [d.getFullYear(), d.getMonth()] } setTimeout(() => { go('calendar'); toast('Workout saved') }, 260) },
  month(d) { const x = new Date(month[0], month[1] + +d, 1); month = [x.getFullYear(), x.getMonth()]; refresh(); thump($('.cal'), 0.35) },
  day(k) { day = k; ui.querySelectorAll('.day').forEach((b) => b.classList.toggle('sel', b.dataset.do === 'day:' + k)); const box = $('#day'); box.innerHTML = dayCards(S.byDay(me())); mountTickets(box); thump(box, 0.25) },
  'ask-drop': (id) => ask('Delete this session?', 'It will be removed from your calendar for good.', 'Delete', 'drop:' + id),
  drop(id) { const p = me(); p.sessions = p.sessions.filter((s) => s.id !== id); save(); over.innerHTML = ''; refresh() },
  weight(id) { weightSheet(id) },
  w(id, slot, dir) {
    const v = S.current(me(), id, slot)
    if (v == null) return actions.wtype(id, slot)
    setWeight(id, slot, Math.max(1, v + dir * (S.isWeighted(id) ? S.STEP : BY_ID[id].timed ? 5 : 1)))
    save(); weightSheet(id); still('.sheet, .bars i'); thump($(`[data-slot="${slot}"]`), 0.8); buzz(8)
  },
  wtype(id, slot) { askNumber(SLOT[slot], unitOf(id), S.current(me(), id, slot), (v) => setWeight(id, slot, v), () => { weightSheet(id); still('.sheet') }) },
  'use-max'(id) { const p = me(), w = (p.w[id] ??= {}); w.useMax = !w.useMax; save(); weightSheet(id); still('.sheet, .bars i'); buzz(12) },
  focus(id, slot, at) { focusSheet(id, slot, typeof at === 'string' ? at : null); if (typeof at === 'string') { still('.sheet, .tower button'); thump($('.tower .on'), 0.6); buzz(10) } },
  be(id) { state.active = id; save(); setTicketLook(me().char); stage.setLook(me().char); stage.pop(); refresh(); toast(`${me().name} is up`) },
  'new-person'() { form = { name: '', char: { ...GRAY } }; go('person') },
  edit(id) { const p = state.profiles.find((x) => x.id === id); form = { id, name: p.name, char: { ...p.char } }; go('person') },
  creator() { if (!named()) return; part = 'skin'; go('creator') },
  part(k) { part = k; ui.querySelectorAll('.maker > .chips button').forEach((b) => b.classList.toggle('on', b.dataset.do === 'part:' + k)); $('#maker').innerHTML = makerPart(); aim(); stage.pop() },
  tint(f, c) { form.char[f] = c; remake(f) },
  style(f, i) { form.char[f] = +i; remake(f); stage.pop() },
  'save-person'() {
    if (!named()) return
    const { id, name, char } = form
    if (id) Object.assign(state.profiles.find((p) => p.id === id), { name: name.trim(), char })
    else { const p = S.newProfile(name, char); state.profiles.push(p); state.active = p.id }
    save(); setTicketLook(me().char); go(id ? 'crew' : 'home')
  },
  'ask-remove': (id) => ask('Delete this person?', 'Their weights and every saved workout go with them.', 'Delete', 'remove:' + id),
  remove(id) { state.profiles = state.profiles.filter((p) => p.id !== id); if (state.active === id) state.active = state.profiles[0].id; save(); setTicketLook(me().char); over.innerHTML = ''; go('crew') },
}
function named() { if (form.name.trim()) { document.activeElement?.blur(); return true } thump($('#name')); $('#name')?.focus(); return false }
function remake() { const y = [...ui.querySelectorAll('#maker .chips')].map((c) => c.scrollLeft); $('#maker').innerHTML = makerPart(); ui.querySelectorAll('#maker .chips').forEach((c, i) => (c.scrollLeft = y[i])); relook(); buzz(8) }
function change(k, f, v) {
  if (v == null) { if (f === 'lb') k.lb = null; return }
  if (f === 'n') k.n = Math.max(1, Math.min(12, Math.round(v)))
  if (f === 'lb') k.lb = Math.max(0, Math.min(1500, v))
  if (f === 'reps') { const was = S.slotFor(k.reps); k.reps = Math.max(1, Math.min(3600, Math.round(v))); if (S.slotFor(k.reps) !== was) k.lb = S.suggest(me(), k.ex, k.reps) ?? k.lb }
}
function setWeight(id, slot, v) {
  const w = (me().w[id] ??= {}); w.hist ??= {}
  w.hist[slot] = structuredClone(sheet?.id === id ? sheet.base[slot] ?? [] : w.hist[slot] ?? [])
  S.setCurrent(me(), id, slot, v)
}
function toOpenSet(L) { const q = L.list[L.i].sets, i = q.findIndex((x) => !x.done); L.s = i < 0 ? q.length - 1 : i }
function relist() { const box = $('#list'); box.classList.remove('stagger'); box.innerHTML = view === 'pick' ? ticketList() : weightList(); mountTickets(box) }
function swapChips(k) { const f = $('.find', ui); f.value = ''; ui.querySelectorAll('.chips.slide button').forEach((b) => b.classList.toggle('on', b.dataset.do.endsWith(':' + k))); $('.scroll', ui).scrollTop = 0 }
function turnOver(el) { if (!el) return; el.classList.toggle('over'); buzz(12) }
function recard(i, f) {
  const card = ui.querySelectorAll('.scroll > .card')[i]
  $('.scroll', ui).classList.remove('stagger')
  card.outerHTML = setupCard(setup[i], i)
  const fresh = ui.querySelectorAll('.scroll > .card')[i]
  mountTickets(fresh); buzz(8)
  thump(fresh.querySelectorAll('.step .num')[{ reps: 0, n: 1, lb: 2 }[f] ?? 2], 0.9)
}

// Swipe a picture sideways to turn it over.
let swipe = null, swiped = 0
document.addEventListener('pointerdown', (e) => { const el = e.target.closest('.flip'); swipe = el && { el, x: e.clientX, y: e.clientY } })
document.addEventListener('pointerup', (e) => {
  if (!swipe) return
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y
  if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped = performance.now(); turnOver(swipe.el) }
  swipe = null
})
document.addEventListener('input', (e) => {
  const [what, f] = (e.target.dataset.in ?? '').split(':'), v = e.target.value
  if (what === 'q') { query = v; relist() }
  if (what === 'wq') { wquery = v; relist() }
  if (what === 'name') form.name = v
  if (what === 'size') { form.char[f] = +v; relook() }
})
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur() })
document.addEventListener('click', (e) => {
  if (performance.now() - swiped < 350) return
  if (e.target === over) return actions.close()
  const el = e.target.closest('[data-do]'); if (!el || el.disabled) return
  from = { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 }
  const [name, ...args] = el.dataset.do.split(':')
  while (args.length < 2) args.push(undefined)
  actions[name](...args, el)
})
/** Android's back button. Returns true when the app handled it. */
window.goBack = () => {
  from = null
  if (over.innerHTML) actions.close()
  else if (view === 'person' && !state.profiles.length) return false
  else if (view === 'person') go('crew')
  else if (view === 'creator') go('person')
  else if (view === 'setup') go('pick')
  else if (view === 'home') return false
  else go('home')
  return true
}
window.setInsets = (top, bottom) => { document.documentElement.style.setProperty('--top', top + 'px'); document.documentElement.style.setProperty('--bottom', bottom + 'px') }
if (globalThis.Native) window.setInsets(Native.top(), Native.bottom())

function loop(now) {
  requestAnimationFrame(loop)
  if (stageOn) stage.render(now)
  tickTickets(now)
  if (view === 'live') {
    const L = me().draft.live; if (!L) return
    const s = Math.max(0, Math.floor((Date.now() - L.t0) / 1000)), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, c = $('#clock')
    if (c && c.textContent !== t) c.textContent = t
  }
}
document.fonts.ready.finally(() => {
  if (me()) { setTicketLook(me().char); show('home') } else { form = { name: '', char: { ...GRAY } }; show('person') }
  requestAnimationFrame(loop)
})
