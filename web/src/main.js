import '@fontsource/zen-dots/latin-400.css'
import '@fontsource/chakra-petch/latin-600.css'
import './style.css'
import * as S from './store.js'
import { EXERCISES, BY_ID, GROUPS, SECTIONS } from './exercises.js'
import { LOOKS } from './rig.js'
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
const gem = (i) => { const l = LOOKS[i] ?? LOOKS[0]; return `<svg class="gem" viewBox="0 0 34 36" aria-hidden="true"><path fill="${l.hair}" d="M17 0 32 9 26 16H5L2 9z"/><path fill="${l.skin}" d="M5 12h22l-3 9-7 4-8-4z"/><path fill="${l.top}" stroke="#1b1e2e" stroke-width=".6" d="M4 25l9-4 4 4 5-4 8 4 1 11H2z"/><path fill="${l.logo}" d="M14 28h6l-3 5z"/></svg>` }
const icon = {
  gym: '<svg viewBox="0 0 24 24"><path d="M1 9l3-1v8l-3-1zM5 5l4-1v16l-4-1zM10 10h4v4h-4zM15 4l4 1v14l-4 1zM20 8l3 1v6l-3 1z"/></svg>',
  weights: '<svg viewBox="0 0 24 24"><path d="M2 14l5-2v10H2zM9 8l5-2v16H9zM16 3l6-2v21h-6z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><path d="M2 5l4-1V1h3v3h6V1h3v3l4 1v4H2zM2 11h20l-1 12H3zM7 14l3 5 7-6-7 9z" fill-rule="evenodd"/></svg>',
  crew: '<svg viewBox="0 0 24 24"><path d="M8 2l5 3-1 6-4 2-4-2-1-6zM1 22l2-7 5-1 5 1 2 7zM17 5l4 2-1 5-3 1-2-1 1-5zM16 14l5 1 2 7h-6z"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 2l5 4-7 6 7 6-5 4L3 12z"/></svg>',
}

const stage = new Stage($('#stage'))
let view = 'home', stageOn = true, filter = 'all', wfilter = 'all', setup = null, form = null, month = null, day = null, autoAt = 0

// ---------------------------------------------------------------- screens
const screens = {
  home() {
    const p = me(), days = S.byDay(p), now = new Date(), d = p.draft
    const week = Array.from({ length: 7 }, (_, i) => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i, 12); return `<div class="${days[S.dayKey(x)] ? 'hit' : ''} ${i === now.getDay() ? 'today' : ''}">${'SMTWTFS'[i]}</div>` }).join('')
    return `<div class="screen in"><div class="row"><h1 class="logo grow">Poly<br><b>Workout</b></h1><button class="who" data-do="go:crew">${gem(p.look)}${esc(p.name)}</button></div><div class="space"></div>
      <div class="week" aria-label="This week">${week}</div>
      ${d ? `<button class="btn big sun wide" data-do="resume"><span class="bob">Resume workout</span></button><button class="btn small ink wide" style="margin-top:8px" data-do="ask-discard">Discard it</button>`
        : `<button class="btn big wide" data-do="start"><span class="bob">Start new workout</span></button>`}</div>`
  },
  pick() {
    const d = me().draft, sec = secName(d.section)
    const all = EXERCISES.filter((e) => (filter === 'all' ? e.cats.includes(sec.key) : e.group === filter))
    // Accessory moves lead the superset and finisher; the big lifts lead the first two.
    if ('sf'.includes(sec.key)) all.sort((a, b) => a.cats.includes('m') - b.cats.includes('m'))
    const n = d.picks.length
    return `<div class="screen solid full"><div class="row"><button class="btn back paper" data-do="go:home" aria-label="Back">${icon.back}</button><div class="grow"><h2 class="title">${sec.name}</h2><p class="sub">${sec.hint}</p></div>${d.items.length ? '<button class="btn small ink" data-do="review">Wrap up</button>' : ''}</div>
      <div class="sections">${SECTIONS.map((s) => `<button class="${s.id === d.section ? 'on' : ''} ${d.done.includes(s.id) ? 'done' : ''}" data-do="section:${s.id}">${s.name}</button>`).join('')}</div>
      <div class="chips">${[['all', 'For you'], ...Object.entries(GROUPS).map(([k, v]) => [k, v.name])].map(([k, t]) => `<button class="${filter === k ? 'on' : ''}" data-do="filter:${k}">${t}</button>`).join('')}</div>
      <div class="scroll"><div class="tickets stagger">${all.map((e, i) => { const at = d.picks.indexOf(e.id); return `<button class="ticket ${at >= 0 ? 'on' : ''}" aria-pressed="${at >= 0}" style="--g:${GROUPS[e.group].color};--n:${Math.min(i, 9)};--tilt:${[-1.3, 0.9, 0.6, -0.8, 1.2][i % 5]}deg" data-do="pick:${e.id}"><div class="pic"><canvas data-ex="${e.id}"></canvas></div><div class="nm">${e.name}</div>${at >= 0 ? stamp(at, sec) : ''}</button>` }).join('')}</div></div>
      <div class="dock"><button class="btn wide" id="confirm" data-do="confirm" ${n ? '' : 'disabled'}>${confirmText(n, sec)}</button></div></div>`
  },
  setup() {
    const d = me().draft, sec = secName(d.section)
    return `<div class="screen solid full"><div class="row"><button class="btn back paper" data-do="go:pick" aria-label="Back">${icon.back}</button><div class="grow"><h2 class="title">Lock it in</h2><p class="sub">${sec.name}</p></div></div>
      <div class="scroll stagger" style="margin-top:8px">${setup.map((k, i) => setupCard(k, i)).join('')}</div>
      <div class="dock"><button class="btn wide" data-do="live"><span class="bob">Let's go</span></button></div></div>`
  },
  live() {
    const L = me().draft.live, k = L.list[L.i], ex = BY_ID[k.ex], sets = Math.max(...L.list.map((x) => x.sets))
    return `<div class="screen hud full" style="padding-bottom:calc(var(--bottom) + 14px)"><div class="row"><span class="plate">${secName(L.section).name}</span><span class="plate num" id="clock">0:00</span></div>
      <h1>${ex.name}</h1>${L.list.length > 1 ? `<div class="combo">${L.list.map((x, i) => `<button class="${i === L.i ? 'on' : ''}" data-do="show:${i}">${BY_ID[x.ex].name}</button>`).join('')}</div>` : ''}
      <div class="space"></div>
      <div class="load"><span class="num" id="lb">${k.lb || k.reps}</span><small class="plate" id="what">${liveText(k)}</small></div>
      <div class="pips" aria-label="Sets done">${Array.from({ length: sets }, (_, i) => `<button class="${i < L.round ? 'on' : ''}" data-do="pip:${i}" aria-label="Set ${i + 1}">${i + 1}</button>`).join('')}</div>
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
    const p = me(), list = EXERCISES.filter((e) => wfilter === 'all' || e.group === wfilter)
    return `<div class="screen solid"><h2 class="title">Weights</h2><p class="sub">${esc(p.name)}'s numbers, in lb. Tap one to change it.</p>
      <div class="chips" style="margin:10px 0">${[['all', 'All'], ...Object.entries(GROUPS).map(([k, v]) => [k, v.name])].map(([k, t]) => `<button class="${wfilter === k ? 'on' : ''}" data-do="wfilter:${k}">${t}</button>`).join('')}</div>
      <div class="scroll"><div class="card"><div class="wrow head"><span></span><span></span><span>12</span><span>8</span><span>MAX</span></div>
      ${list.map((e) => `<button class="wrow" data-do="weight:${e.id}">${lift(e.id)}<span>${e.name}</span>${e.seed ? ['12', '8', 'max'].map((s) => `<span class="num">${S.weightOf(p, e.id, s)}</span>`).join('') : `<span class="span">${S.repsOf(p, e.id)} ${e.timed ? 'seconds' : 'reps'}</span>`}</button>`).join('')}</div></div></div>`
  },
  crew() {
    return `<div class="screen"><h1 class="logo">Who's<br><b>lifting?</b></h1><div class="space"></div><div class="stagger">
      ${state.profiles.map((p, i) => `<div class="card row" style="--n:${i};margin-bottom:8px;padding:9px 12px;${p.id === state.active ? 'background:var(--sun)' : ''}"><button class="row grow" style="text-align:left;min-height:46px" data-do="be:${p.id}">${gem(p.look)}<span class="grow"><b style="font-size:18px">${esc(p.name)}</b><br>${Object.keys(S.byDay(p)).length} workout days</span></button><button class="btn small paper" data-do="edit:${p.id}">Edit</button></div>`).join('')}</div>
      <button class="btn sky wide" data-do="new-person">Add a person</button></div>`
  },
  person() {
    const f = form
    return `<div class="screen" style="padding-bottom:0"><div class="row">${state.profiles.length ? `<button class="btn back paper" data-do="go:crew" aria-label="Back">${icon.back}</button>` : ''}<h1 class="logo grow" style="${state.profiles.length ? 'font-size:22px' : ''}">${state.profiles.length ? (f.id ? 'Edit' : 'New') + ' <b>lifter</b>' : 'Poly<br><b>Workout</b>'}</h1></div><div class="space"></div>
      <div class="panel"><label for="name">Name</label><input id="name" maxlength="14" autocomplete="off" value="${esc(f.name)}" placeholder="Your name">
      <label>Lifter</label><div class="looks">${LOOKS.map((l, i) => `<button class="${i === f.look ? 'on' : ''}" data-do="look:${i}">${gem(i)}${l.name}</button>`).join('')}</div>
      ${f.id ? '' : `<label>Bench press for 12 reps (sets your starting weights)</label><div class="step" style="grid-template-columns:64px 1fr 64px;margin-top:0"><button class="btn sky" data-do="fb:-5" aria-label="Lower">−</button><div class="num"><span id="fb">${f.bench}</span> <small>lb</small></div><button class="btn sky" data-do="fb:5" aria-label="Raise">+</button></div>`}
      <button class="btn wide" style="margin-top:14px" data-do="save-person">${f.id ? 'Save' : "Let's lift"}</button>${f.id && state.profiles.length > 1 ? `<button class="link" data-do="ask-remove:${f.id}">Delete this person</button>` : ''}</div></div>`
  },
}

const stamp = (at, sec) => `<div class="stamp">${sec.max > 1 ? at + 1 : '✓'}</div>`
const confirmText = (n, sec) => (n ? (sec.max > 1 ? `Confirm ${n} of ${sec.max}` : 'Confirm') : 'Pick a ticket')
const liveText = (k) => { const t = BY_ID[k.ex].timed ? 'sec' : 'reps'; return k.lb ? `lb × ${S.isWeighted(k.ex) && k.reps === 1 ? 'max' : k.reps + ' ' + t}` : t }
function itemRow(k) {
  const ex = BY_ID[k.ex]; if (!ex) return ''
  return `<div class="item">${lift(k.ex)}<div class="grow" style="flex:1">${ex.name}<br><span>${S.amount(k)}</span></div>${k.up > 0 ? `<span class="up">+${k.up} ${S.isWeighted(k.ex) ? 'lb' : ex.timed ? 'sec' : 'reps'}</span>` : ''}</div>`
}
function setupCard(k, i) {
  const ex = BY_ID[k.ex], w = S.isWeighted(k.ex)
  const quick = w ? [[12, '12'], [8, '8'], [1, 'MAX']] : ex.timed ? [[30, '30s'], [45, '45s'], [60, '60s']] : [[10, '10'], [15, '15'], [20, '20']]
  const line = (name, f, val, unit) => `<div class="step"><span>${name}</span><button class="btn sky" data-do="set:${i}:${f}:-1" aria-label="Less ${name}">−</button><div class="num">${val}${unit ? ` <small>${unit}</small>` : ''}</div><button class="btn sky" data-do="set:${i}:${f}:1" aria-label="More ${name}">+</button></div>`
  return `<div class="card ${setup.length === 1 ? 'solo' : ''}" style="--n:${i};--g:${g(k.ex)}"><div class="row"><canvas class="thumb" data-ex="${k.ex}"></canvas><div class="grow"><h3>${ex.name}</h3><div class="chips" style="margin-top:8px">${quick.map(([r, t]) => `<button class="${k.reps === r ? 'on' : ''}" data-do="reps:${i}:${r}">${t}</button>`).join('')}</div></div></div>
    ${line(ex.timed ? 'Time' : 'Reps', 'reps', w && k.reps === 1 ? 'Max' : k.reps, ex.timed ? 'sec' : '')}${line('Sets', 'sets', k.sets)}${line('Weight', 'lb', k.lb || 'Body', k.lb ? 'lb' : '')}</div>`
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
const onStage = { home: 'idle', crew: 'idle', person: 'idle', review: 'cheer' }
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
  stage.lift({ person: 0.2, review: 0.17, live: 0.035 }[next] ?? 0.05)
  if (next in onStage) { stage.setLook(next === 'person' ? form.look : me().look); next === 'review' ? stage.idle('cheer', 'Workout', 'Cleared') : stage.idle('idle', me()?.name) }
  if (next === 'live') { stage.setLook(me().look); playLive() }
  globalThis.Native?.keepOn(next === 'live')
  paint()
}
function playLive() {
  const L = me().draft.live, k = L.list[L.i]
  stage.play(k.ex, S.amount(k)); autoAt = performance.now() + 9000
}
let from = null
const colorFor = { home: '#18a0ff', weights: '#f4431f', calendar: '#1fb8a6', crew: '#ffc62b', person: '#ffc62b', pick: '#18a0ff', setup: '#f4431f', live: '#ffc62b', review: '#1fb8a6' }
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
function weightSheet(id) {
  const p = me(), ex = BY_ID[id], w = S.isWeighted(id)
  const line = (t, s, v, u) => `<div class="step"><span>${t}</span><button class="btn sky" data-do="w:${id}:${s}:-1" aria-label="Lower ${t}">−</button><div class="num">${v} <small>${u}</small></div><button class="btn sky" data-do="w:${id}:${s}:1" aria-label="Raise ${t}">+</button></div>`
  const slots = [['12', '12 reps'], ['8', '8 reps'], ['max', 'Max']]
  const top = w && Math.max(...state.profiles.flatMap((q) => slots.map(([s]) => S.weightOf(q, id, s))))
  const colors = ['#8a7fe0', '#ff9330', '#e0405a', '#1fb8a6', '#18a0ff', '#ffc62b']
  over.innerHTML = `<div class="sheet"><h2>${ex.name}</h2>${w ? slots.map(([s, t]) => line(t, s, S.weightOf(p, id, s), 'lb')).join('') : line(ex.timed ? 'Time' : 'Reps', 'reps', S.repsOf(p, id), ex.timed ? 'sec' : 'reps')}
    ${w ? `<div class="bars">${slots.map(([s, t]) => `<div><div class="set">${state.profiles.map((q, i) => { const v = S.weightOf(q, id, s); return `<i style="--v:${(v / top) * 82};--c:${colors[i % 6]};--n:${i}"><span>${v}</span></i>` }).join('')}</div><p>${t}</p></div>`).join('')}</div>${state.profiles.length > 1 ? `<div class="legend">${state.profiles.map((q, i) => `<span><i style="--c:${colors[i % 6]}"></i>${esc(q.name)}</span>`).join('')}</div>` : ''}` : ''}
    <button class="btn wide" style="margin-top:16px" data-do="close">Done</button></div>`
}
const still = (sel) => over.querySelectorAll(sel).forEach((e) => (e.style.animation = 'none'))

// ---------------------------------------------------------------- actions
const actions = {
  go: (v) => { if (v !== view) go(v) },
  start() { const p = me(); p.draft = S.newDraft(); filter = 'all'; save(); go('pick') },
  resume() { const d = me().draft; go(d.live ? 'live' : SECTIONS.every((s) => d.done.includes(s.id)) ? 'review' : 'pick') },
  'ask-discard': () => ask('Discard workout?', 'What you did in it so far will not be saved.', 'Discard', 'discard'),
  discard() { me().draft = null; save(); over.innerHTML = ''; refresh() },
  close() { over.innerHTML = ''; if (view === 'weights') refresh() },
  section(id) { const d = me().draft; if (d.section === id) return; d.section = id; d.picks = []; filter = 'all'; save(); paint() },
  filter(k) { filter = k; paint() },
  wfilter(k) { wfilter = k; paint() },
  pick(id, _, el) {
    const d = me().draft, sec = secName(d.section)
    if (!S.togglePick(d, id)) { thump($('#confirm'), 0.6); toast(`${sec.max} is the limit`); return }
    save()
    ui.querySelectorAll('.ticket').forEach((t) => {
      const at = d.picks.indexOf(t.dataset.do.slice(5)); t.classList.toggle('on', at >= 0); t.setAttribute('aria-pressed', at >= 0)
      const old = $('.stamp', t), text = sec.max > 1 ? at + 1 : '✓'
      if (at < 0) old?.remove(); else if (!old) t.insertAdjacentHTML('beforeend', stamp(at, sec)); else old.textContent = text
    })
    const c = $('#confirm'); c.disabled = !d.picks.length; c.textContent = confirmText(d.picks.length, sec)
    if (d.picks.includes(id)) { buzz(18); thump(c); burst($('.pic', el), [g(id), '#ffc62b', '#ffffff'], 10) }
  },
  confirm() { const p = me(), sec = secName(p.draft.section); setup = p.draft.picks.map((id) => S.makePick(p, id, sec.sets)); go('setup') },
  reps(i, r) { const k = setup[i]; k.reps = +r; k.lb = S.weightOf(me(), k.ex, S.slotFor(k.reps)) || (S.isWeighted(k.ex) ? 0 : k.lb); recard(+i) },
  set(i, f, dir) {
    const k = setup[i], ex = BY_ID[k.ex]; dir = +dir
    if (f === 'sets') k.sets = Math.max(1, Math.min(12, k.sets + dir))
    if (f === 'lb') k.lb = Math.max(S.isWeighted(k.ex) ? S.STEP : 0, Math.min(995, k.lb + dir * S.STEP))
    if (f === 'reps') { const was = S.slotFor(k.reps); k.reps = Math.max(1, Math.min(600, k.reps + dir * (ex.timed ? 5 : 1))); if (S.isWeighted(k.ex) && S.slotFor(k.reps) !== was) k.lb = S.weightOf(me(), k.ex, S.slotFor(k.reps)) }
    recard(+i, f)
  },
  live() { S.startLive(me(), setup); save(); buzz(30); go('live') },
  show(i) { const L = me().draft.live; if (L.i === +i) { autoAt = Infinity; return } swapLive(+i); autoAt = Infinity },
  pip(i, _, el) {
    const L = me().draft.live, n = +i + 1; L.round = L.round === n ? n - 1 : n; save()
    ui.querySelectorAll('.pips button').forEach((b, j) => b.classList.toggle('on', j < L.round))
    if (L.round === n) { buzz(20); thump(el, 1.2); burst(el, ['#1fb8a6', '#ffc62b', '#ffffff'], 10) }
  },
  nudge(dir) {
    const p = me(), L = p.draft.live, k = L.list[L.i], was = k.lb + k.reps
    S.nudge(p, k, +dir); save()
    if (k.lb + k.reps === was) return
    autoAt = Math.max(autoAt, performance.now() + 9000)
    $('#lb').textContent = k.lb || k.reps; $('#what').textContent = liveText(k)
    thump($('#lb'), 1.6); buzz(20); stage.label(S.amount(k))
    if (+dir > 0) { stage.pop(); burst($('#lb'), ['#1fb8a6', '#ffc62b', '#ffffff']); toast('Leveled up') } else toast('Lowered')
  },
  finish() { const next = S.finishLive(me()); filter = 'all'; save(); buzz(40); burst($('[data-do=finish]'), undefined, 22); setTimeout(() => go(next ? 'pick' : 'review'), 160) },
  review: () => go('review'),
  more() { const d = me().draft; d.section = SECTIONS.find((s) => !d.done.includes(s.id))?.id ?? 'finisher'; d.picks = []; save(); go('pick') },
  complete(_, __, el) { const s = S.completeWorkout(me()); save(); buzz(70); burst(el, undefined, 30); month = null; day = s && S.dayKey(s.start); if (s) { const d = new Date(s.start); month = [d.getFullYear(), d.getMonth()] } setTimeout(() => { go('calendar'); toast('Workout saved') }, 260) },
  month(d) { const x = new Date(month[0], month[1] + +d, 1); month = [x.getFullYear(), x.getMonth()]; refresh(); thump($('.cal'), 0.35) },
  day(k) { day = k; ui.querySelectorAll('.day').forEach((b) => b.classList.toggle('sel', b.dataset.do === 'day:' + k)); const box = $('#day'); box.innerHTML = dayCards(S.byDay(me())); mountTickets(box); thump(box, 0.25) },
  'ask-drop': (id) => ask('Delete this session?', 'It will be removed from your calendar for good.', 'Delete', 'drop:' + id),
  drop(id) { const p = me(); p.sessions = p.sessions.filter((s) => s.id !== id); save(); over.innerHTML = ''; refresh() },
  weight: (id) => weightSheet(id),
  w(id, slot, dir) {
    const p = me()
    if (slot === 'reps') { const s = BY_ID[id].timed ? 5 : 1; (p.w[id] ??= {}).reps = Math.max(1, Math.min(600, S.repsOf(p, id) + dir * s)) } else S.setWeight(p, id, slot, Math.max(S.STEP, S.weightOf(p, id, slot) + dir * S.STEP))
    save(); weightSheet(id); still('.sheet, .bars i')
    thump(over.querySelectorAll('.step .num')[Math.max(0, ['12', '8', 'max'].indexOf(slot))], 0.8); buzz(8)
  },
  be(id) { state.active = id; save(); setTicketLook(me().look); stage.setLook(me().look); stage.pop(); refresh(); toast(`${me().name} is up`) },
  'new-person'() { form = { name: '', look: state.profiles.length % 4, bench: S.BENCH[12] }; go('person') },
  edit(id) { const p = state.profiles.find((x) => x.id === id); form = { id, name: p.name, look: p.look }; go('person') },
  look(i, _, el) { form.look = +i; ui.querySelectorAll('.looks button').forEach((b, j) => b.classList.toggle('on', j === +i)); stage.setLook(+i); stage.pop(); thump($('.gem', el)) },
  fb(d) { form.bench = Math.max(10, Math.min(500, form.bench + +d)); $('#fb').textContent = form.bench; thump($('#fb').parentElement, 0.7) },
  'save-person'() {
    const name = $('#name').value.trim()
    if (!name) { thump($('#name')); $('#name').focus(); return }
    if (form.id) Object.assign(state.profiles.find((p) => p.id === form.id), { name, look: form.look })
    else { const p = S.newProfile(name, form.look, form.bench); state.profiles.push(p); state.active = p.id }
    $('#name').blur(); save(); setTicketLook(me().look); go(form.id ? 'crew' : 'home')
  },
  'ask-remove': (id) => ask('Delete this person?', 'Their weights and every saved workout go with them.', 'Delete', 'remove:' + id),
  remove(id) { state.profiles = state.profiles.filter((p) => p.id !== id); if (state.active === id) state.active = state.profiles[0].id; save(); setTicketLook(me().look); over.innerHTML = ''; go('crew') },
}
function swapLive(i) { me().draft.live.i = i; playLive(); stage.pop(); paint() }
function recard(i, f) {
  const card = ui.querySelectorAll('.scroll > .card')[i]
  $('.scroll', ui).classList.remove('stagger')
  card.outerHTML = setupCard(setup[i], i)
  const fresh = ui.querySelectorAll('.scroll > .card')[i]
  mountTickets(fresh); buzz(8)
  thump(fresh.querySelectorAll('.step .num')[{ reps: 0, sets: 1, lb: 2 }[f] ?? 2], 0.9)
}

document.addEventListener('click', (e) => {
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
    // A superset shows each move in turn until you tap one.
    if (L.list.length > 1 && now > autoAt && !over.innerHTML) swapLive((L.i + 1) % L.list.length)
  }
}
document.fonts.ready.finally(() => {
  if (me()) { setTicketLook(me().look); show('home') } else { form = { name: '', look: 0, bench: S.BENCH[12] }; show('person') }
  requestAnimationFrame(loop)
})
