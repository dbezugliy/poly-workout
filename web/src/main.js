import '@fontsource/zen-dots/latin-400.css'
import '@fontsource/chakra-petch/latin-600.css'
import '@fontsource/dotgothic16/latin-400.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-600.css'
import './style.css'
import './psx.css'
import './plain.css'
import * as S from './store.js'
import { EXERCISES, BY_ID, GROUPS, sectionOf, MUSCLES, muscles, typesOf } from './exercises.js'
import { loadDare, dareReady, findDare, addDare, dareUrl, FOCUS, TYPE, LEVEL, GEAR } from './dare.js'
import { pickFinish, FINISHES, FINISH_NAMES } from './finish.js'
import { GRAY, HAIR, TOPS, BOTTOMS, SIZES, SHAPES, EYES, MOUTHS, GLASSES, toHsl, fromHsl, skinAt, skinPos, safeLook } from './rig-look.js'
import { Link, newCode, cleanCode, showCode } from './buddy.js'
import { Stage } from './stage.js'
import { STAND_IN, mountTickets, tickTickets, setTicketLook, setTicketStyle, dropBig } from './tickets.js'
import { wipe, burst, thump, buzz, quiet, setMotionStyle } from './motion.js'

const $ = (s, r = document) => r.querySelector(s)
const ui = $('#ui'), over = $('#over'), tabs = $('#tabs')
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const state = S.load()
const me = () => state.profiles.find((p) => p.id === state.active)
const save = () => S.save(state)
/** 'poly', 'psx' or 'plain'. The plain one has no characters outside the tickets, and is always dark. */
const look = () => (['psx', 'plain'].includes(state.theme) ? state.theme : 'poly'), plain = () => look() === 'plain'
const secName = sectionOf
const rear = (id) => 'm:' + id
const g = (id) => GROUPS[BY_ID[id].group].color
const lift = (id) => BY_ID[id].dare ? '<span class="badge dareb">D</span>' : `<canvas data-ex="${id}" style="--g:${g(id)}"></canvas>`
const gem = (l, name = '') => plain() ? `<b class="gem">${esc([...name][0] ?? '')}</b>` : `<svg class="gem" viewBox="0 0 34 36" aria-hidden="true"><path fill="${l.style ? l.hair : l.skin}" d="M17 0 32 9 26 16H5L2 9z"/><path fill="${l.skin}" d="M5 12h22l-3 9-7 6-8-6z"/><path fill="${l.top}" stroke="#1b1e2e" stroke-width=".6" d="M4 26l9-3 4 4 5-4 8 4 1 10H2z"/><path fill="${l.accent}" d="M14 29h6l-3 5z"/></svg>`
const icon = {
  gym: '<svg viewBox="0 0 24 24"><path d="M1 9l3-1v8l-3-1zM5 5l4-1v16l-4-1zM10 10h4v4h-4zM15 4l4 1v14l-4 1zM20 8l3 1v6l-3 1z"/></svg>',
  weights: '<svg viewBox="0 0 24 24"><path d="M2 14l5-2v10H2zM9 8l5-2v16H9zM16 3l6-2v21h-6z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><path d="M2 5l4-1V1h3v3h6V1h3v3l4 1v4H2zM2 11h20l-1 12H3zM7 14l3 5 7-6-7 9z" fill-rule="evenodd"/></svg>',
  crew: '<svg viewBox="0 0 24 24"><path d="M8 2l5 3-1 6-4 2-4-2-1-6zM1 22l2-7 5-1 5 1 2 7zM17 5l4 2-1 5-3 1-2-1 1-5zM16 14l5 1 2 7h-6z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 1l3.2 7.2 7.8.8-5.800 5.300 1.600 7.700L12 18l-6.800 4 1.600-7.700L1 9l7.800-.8z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z"/></svg>',
  buddy: '<svg viewBox="0 0 24 24"><path d="M7 2l4 2 0 5-4 2-4-2 0-5zM17 2l4 2 0 5-4 2-4-2 0-5zM1 22l1-7 5-2 5 3 5-3 5 2 1 7z"/></svg>',
  run: '<svg viewBox="0 0 24 24"><path d="M14 1l4 2-1 4-4 0-1-4zM6 8l6-2 4 3 4 1-1 3-5-1-1 3 4 3-1 6h-3l0-5-5-3-3 5-6 1 0-3 4-1 4-8-2 0-3 3-2-2z"/></svg>',
  tick: '<svg viewBox="0 0 24 24"><path d="M2 13l4-4 4 4L19 3l3 4-12 14z"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M13 1L5 5 2 12l3 7 8 4 8-3 2-5-6 1-5-3-2-6z"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><path d="M12 6l5 2 2 5-3 4-5 1-5-3 0-5zM11 0h3v4h-3zM11 20h3v4h-3zM0 11h4v3H0zM21 11h3v3h-3zM3 5l2-2 3 3-2 2zM17 18l2-2 3 3-2 2zM18 5l2-2 2 2-3 3z"/></svg>',
  brush: '<svg viewBox="0 0 24 24"><path d="M20 1l3 3-9 12-5-5zM8 12l4 4-2 5-8 2 2-3 0-5z"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M17 1l6 6-3 3-6-6zM12 6l6 6L8 22l-7 1 1-7z"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 2l5 4-7 6 7 6-5 4L3 12z"/></svg>',
}

const stage = new Stage($('#stage'))
let view = 'home', stageOn = true, filter = 'all', wfilter = 'all', query = '', wquery = '', dare = false, want = { f: [], ty: [], d: [], e: [] }, shown = 40, setup = null, form = null, part = 'head', month = null, day = null, sheet = null, pad = null

// ---------------------------------------------------------------- screens
const screens = {
  home() {
    const p = me(), days = S.byDay(p), now = new Date(), d = p.draft
    const week = Array.from({ length: 7 }, (_, i) => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i, 12); return `<div class="${days[S.dayKey(x)] ? 'hit' : ''} ${i === now.getDay() ? 'today' : ''}">${'SMTWTFS'[i]}</div>` }).join('')
    return `<div class="screen in"><div class="top"><div class="corner">${plain() ? '' : `<button class="who bud night" role="switch" aria-checked="${!!state.dark}" aria-label="Dark mode" data-do="dark">${state.dark ? icon.sun : icon.moon}</button>`}<button class="who bud night" aria-label="Themes" data-do="themes">${icon.brush}</button></div><button class="who mid" data-do="go:crew">${gem(p.char, p.name)}${esc(p.name)}</button>${buddyButton()}</div><div class="space"></div>
      <div id="bud">${buddyStrip()}</div>
      <div class="week" aria-label="This week">${week}</div>
      ${d ? `<button class="btn big sun wide" data-do="resume"><span class="bob">Resume workout</span></button><button class="btn small ink wide" style="margin-top:8px" data-do="ask-discard">Discard it</button>`
        : `<button class="btn big wide" data-do="start"><span class="bob">Start new workout</span></button>`}</div>`
  },
  pick() {
    const d = me().draft
    const n = d.picks.length
    return `<div class="screen solid full"><div class="row"><button class="btn back paper" data-do="go:home" aria-label="Back">${icon.back}</button><input class="find grow" type="search" data-in="q" autocomplete="off" placeholder="Search" aria-label="Search workouts" value="${esc(query)}">${d.items.length ? '<button class="btn small ink" data-do="review">Wrap up</button>' : ''}${buddyButton()}</div>
      <div id="bud">${buddyStrip()}</div>
      <div class="sections ${d.extra ? 'more' : ''}">${S.sections(d).map((s) => `<button class="${s.id === d.section ? 'on' : ''} ${d.done.includes(s.id) ? 'done' : ''}" data-do="section:${s.id}">${s.name}</button>`).join('')}${S.canDropSection(d) ? `<button class="plus" data-do="drop-section" aria-label="Remove ${secName(d.section).name}">−</button>` : ''}<button class="plus" data-do="add-section" aria-label="Add a section">+</button></div>
      <div id="filters">${filters()}</div>
      <div class="scroll picking"><div class="tickets stagger" id="list">${ticketList()}</div></div>
      <div class="dock"><div class="stickers" id="stickers">${d.picks.map(sticker).join('')}</div><button class="btn wide" id="confirm" data-do="confirm" ${n ? '' : 'disabled'}>${confirmText(n)}</button></div></div>`
  },
  setup() {
    const d = me().draft, sec = secName(d.section)
    return `<div class="screen solid full"><div class="row"><button class="btn back paper" data-do="go:pick" aria-label="Back">${icon.back}</button><div class="grow"><h2 class="title">Lock it in</h2><p class="sub">${sec.name}</p></div></div>
      <div class="scroll stagger" style="margin-top:8px">${setup.map((k, i) => setupCard(k, i)).join('')}</div>
      <div class="dock"><button class="btn wide" data-do="live"><span class="bob">Let's go</span></button></div></div>`
  },
  live() {
    const L = me().draft.live, k = L.list[L.i], ex = BY_ID[k.ex], w = S.hasLb(k.ex, k.sets), add = !S.isWeighted(k.ex), last = S.lastTime(me(), k.ex), unit = ex.timed ? 'sec' : 'reps'
    return `<div class="screen hud full" style="padding-bottom:calc(var(--bottom) + 14px)"><div class="row lifthead"><button class="plate quit" data-do="quit" aria-label="Stop this section">${icon.x}</button><span class="plate">${secName(L.section).name}</span><button class="plate num" id="clock" data-do="watch" aria-label="Stopwatch">0:00</button><h1 class="${ex.name.length > 20 ? 'long' : ''}">${ex.name}</h1></div>
      <div id="bud">${buddyStrip()}</div>
      ${L.list.length > 1 ? `<div class="combo ${sorting ? 'shake' : ''}">${L.list.map((x, i) => `<button class="${i === L.i ? 'on' : ''} ${x.sets.every((q) => q.done) ? 'done' : ''}" data-do="show:${i}">${BY_ID[x.ex].name}</button>`).join('')}</div>` : ''}
      <div class="space"><button class="laptap" data-do="watch" aria-label="Stopwatch"></button><div id="lap">${L.watch ? WATCH : ''}</div></div>
      <div class="row setbar ${ex.rounds ? 'rounds' : S.canAdd(k.ex) && !w ? 'rounds adds' : ''}"><p class="plate last">${last ? `${ex.rounds || (add && !w) ? 'Last' : 'Last time,'} ${shortDate(last.t)}` : 'First time'}</p><span class="grow"></span>${ex.rounds ? `<button class="see" data-do="card:${k.ex}" aria-label="See the card">Card</button>` : add && !w ? '<button class="see" data-do="addlb" aria-label="Add weight">Add lb</button>' : ''}<button data-do="sets:-1" aria-label="One set less" ${k.sets.length > 1 ? '' : 'disabled'}>−</button><b>${k.sets.length} ${ex.rounds ? 'round' : 'set'}${k.sets.length === 1 ? '' : 's'}</b><button data-do="sets:1" aria-label="One set more" ${k.sets.length < S.MANY ? '' : 'disabled'}>+</button></div>
      <div class="sets ${k.sets.length > 4 ? 'many' : ''}">${k.sets.map((q, i) => `<div class="${i === L.s && !q.done ? 'now' : ''} ${q.done ? 'done' : ''}">
        <span class="was">${last?.sets[i] ? S.setText(k.ex, last.sets[i]).replace('failure', 'fail') : '–'}</span>
        ${w ? `<button class="num" data-do="cell:${i}:lb" aria-label="Set ${i + 1} ${add ? 'added ' : ''}weight">${add ? '+' : ''}${q.lb ?? '?'}<small>lb</small></button>` : ''}${ex.rounds ? '' : `<button class="num" data-do="cell:${i}:reps" aria-label="Set ${i + 1} ${unit}">${q.fail && !q.reps ? '<span class="until">Failure</span>' : `${q.reps}<small>${q.fail ? 'to fail' : unit}</small>`}</button>`}
        <button class="tick" data-do="tick:${i}" aria-pressed="${q.done}" aria-label="Set ${i + 1} done">${q.done ? icon.tick : i + 1}</button></div>`).join('')}</div>
      <div class="finish"><button class="btn ink pm" data-do="nudge:-1" aria-label="Lower">−</button><button class="btn" data-do="finish">Finish</button><button class="btn teal pm" data-do="nudge:1" aria-label="Improve">+</button></div></div>`
  },
  review() {
    const d = me().draft
    return `<div class="screen" style="padding-bottom:0"><div class="space"></div>
      <div class="panel"><p class="tip">Tap an exercise to change or remove it.</p><div style="max-height:34vh;overflow-y:auto">${d.items.map((k, i) => itemRow(k, `fix:now:${i}`)).join('')}</div>
      <button class="btn wide" style="margin-top:12px" data-do="complete">Complete workout</button><button class="btn small sky wide" style="margin-top:8px" data-do="more">Add a workout</button></div></div>`
  },
  calendar() {
    const p = me(), days = S.byDay(p), now = new Date()
    month ??= [now.getFullYear(), now.getMonth()]
    day ??= S.dayKey(now)
    const [y, m] = month, cells = S.monthCells(y, m), hits = cells.filter((c) => c && days[c]).length
    const top = (list) => { const n = {}; list.flatMap((s) => s.items).forEach((k) => { const q = BY_ID[k.ex]?.group; if (q) n[q] = (n[q] ?? 0) + 1 }); return GROUPS[Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0]]?.color ?? GROUPS.cardio.color }
    return `<div class="screen solid"><h2 class="title" style="margin-bottom:12px">Calendar</h2><div class="scroll stagger" style="padding-top:0">
      <div class="stats"><div><span class="num">${hits}</span>this month</div><div><span class="num">${Object.keys(days).length}</span>days total</div><div><span class="num">${weekRun(days)}</span>weeks in a row</div></div>
      <div class="card" style="--n:1"><div class="row" style="margin-bottom:10px"><button class="btn back sky" data-do="month:-1" aria-label="Previous month">${icon.back}</button><h3 class="grow" style="text-align:center">${new Date(y, m, 1).toLocaleString('en-US', { month: 'long' })}<br><small>${y}</small></h3><button class="btn back sky" data-do="month:1" aria-label="Next month"><span style="transform:scaleX(-1)">${icon.back}</span></button></div>
        <div class="cal">${[...'SMTWTFS'].map((x) => `<b>${x}</b>`).join('')}${cells.map((c, i) => (c ? `<button class="day ${days[c] ? 'hit' : ''} ${c === S.dayKey(now) ? 'today' : ''} ${c === day ? 'sel' : ''}" style="--n:${i};${days[c] ? `--g:${top(days[c])}` : ''}" data-do="day:${c}">${+c.slice(8)}</button>` : '<span></span>')).join('')}</div></div>
      <div id="day" style="--n:2">${dayCards(days)}</div><div id="strava" style="--n:3">${stravaCard()}</div></div></div>`
  },
  weights() {
    return `<div class="screen solid"><h2 class="title" style="margin-bottom:10px">Weights</h2>
      <input class="find" type="search" data-in="wq" autocomplete="off" placeholder="Search workouts" aria-label="Search workouts" value="${esc(wquery)}">
      ${chips('wfilter', wfilter, 'All')}
      <div class="scroll"><div class="card" id="list">${weightList()}</div></div></div>`
  },
  crew() {
    return `<div class="screen"><h1 class="logo">Who's<br><b>lifting?</b></h1><div class="space"></div><div class="stagger">
      ${state.profiles.map((p, i) => `<div class="card row ${p.id === state.active ? 'me' : ''}" style="--n:${i};margin-bottom:8px;padding:9px 12px"><button class="row grow" style="text-align:left;min-height:46px" data-do="be:${p.id}">${gem(p.char, p.name)}<span class="grow"><b style="font-size:18px">${esc(p.name)}</b><br>${Object.keys(S.byDay(p)).length} workout days</span></button><button class="btn small paper" data-do="edit:${p.id}">Edit</button></div>`).join('')}</div>
      <button class="btn sky wide" data-do="new-person">Add a person</button>${plain() ? '' : `<button class="btn small paper wide" style="margin-top:8px" data-do="go:gallery">Celebrations ${unlocked().length} of ${Object.keys(FINISHES).length}</button>`}</div>`
  },
  gallery() {
    const box = (k) => me().seen[k] ? `<button class="won" data-do="replay:${k}"><canvas data-ex="f:${k}" aria-hidden="true"></canvas><b>${FINISH_NAMES[k]}</b></button>` : '<div class="won no" role="img" aria-label="Not unlocked yet"><i class="num">?</i></div>'
    const row = (title, duo) => `<h3>${title}</h3><div class="wins">${Object.keys(FINISHES).filter((k) => !!FINISHES[k].duo === duo).map(box).join('')}</div>`
    return `<div class="screen solid full"><div class="row"><button class="btn back paper" data-do="go:crew" aria-label="Back">${icon.back}</button><div class="grow"><h2 class="title">Celebrations</h2><p class="sub">${esc(me().name)}, ${unlocked().length} of ${Object.keys(FINISHES).length}</p></div></div>
      <div class="scroll gallery"><p>Complete a workout to unlock the one you get at the end.</p>${row('On your own', false)}${row('With a buddy', true)}</div></div>`
  },
  replay() {
    return `<div class="screen" style="padding-bottom:calc(var(--bottom) + 14px)"><div class="row"><button class="btn back paper" data-do="go:gallery" aria-label="Back">${icon.back}</button><h1 class="logo grow" style="font-size:24px">${FINISH_NAMES[replaying]}</h1></div></div>`
  },
  person() {
    const f = form, back = state.profiles.length > 0
    return `<div class="screen" style="padding-bottom:0"><div class="row">${back ? `<button class="btn back paper" data-do="go:crew" aria-label="Back">${icon.back}</button>` : ''}<h1 class="logo grow" style="font-size:24px">${f.id ? 'Edit' : 'New'} <b>lifter</b></h1></div><div class="space"></div>
      <div class="panel"><label for="name">Name</label><input id="name" data-in="name" maxlength="14" autocomplete="off" value="${esc(f.name)}" placeholder="Your name">
      ${plain() ? (f.id ? '' : '<button class="btn wide" style="margin-top:14px" data-do="save-person">Create profile</button>') : `<button class="btn wide" style="margin-top:14px" data-do="creator">${f.id ? 'Change character' : 'Create character'}</button>`}
      ${f.id ? '<button class="btn small sky wide" style="margin-top:8px" data-do="save-person">Save</button>' : ''}${f.id && state.profiles.length > 1 ? `<button class="link" data-do="ask-remove:${f.id}">Delete this person</button>` : ''}</div></div>`
  },
  creator() {
    return `<div class="screen" style="padding-bottom:0"><div class="row"><button class="btn back paper" data-do="go:person" aria-label="Back">${icon.back}</button><h1 class="logo grow" style="font-size:24px">${esc(form.name)}</h1></div><div class="space"></div>
      <div class="panel maker"><div class="chips">${PARTS.map(([k, t]) => `<button class="${part === k ? 'on' : ''}" data-do="part:${k}">${t}</button>`).join('')}</div>
      <div id="maker">${makerPart()}</div><button class="btn wide" data-do="save-person">Done</button></div></div>`
  },
}

// ---------------------------------------------------------------- character creator
const PARTS = [['head', 'Head'], ['face', 'Face'], ['hair', 'Hair'], ['top', 'Top'], ['bottom', 'Legs'], ['body', 'Body']]
const styles = (name, f, list) => `<label>${name}</label><div class="chips ${list.length > 9 ? 'two' : ''}">${list.map((t, i) => `<button class="${form.char[f] === i ? 'on' : ''}" data-do="style:${f}:${i}">${t}</button>`).join('')}</div>`
const slider = (name, f, max, min = -1) => `<label class="size">${name}<input type="range" min="${min}" max="${max}" step="0.1" value="${form.char[f]}" data-in="size:${f}"></label>`
const HUES = `linear-gradient(90deg,${Array.from({ length: 13 }, (_, i) => fromHsl((i / 12) % 1, 0.85, 0.52)).join(',')})`
const shades = (t) => `linear-gradient(90deg,${[0.08, 0.3, 0.5, 0.7, 0.94].map((l) => fromHsl(t.h, t.s, l)).join(',')})`
// Remembers hue while a color is dragged through gray, white or black.
const tone = (f) => { const [h, sat, l] = toHsl(form.char[f]), t = form.tones[f]; return t && t.hex === form.char[f] ? t : (form.tones[f] = { h, s: sat, l, hex: form.char[f] }) }
/** A few everyday colors, then one slider for any color and one for how light it is. */
const paint2 = (name, f, quick) => { const t = tone(f); return `<label>${name}</label><div class="mix" data-mix="${f}"><div class="swatches">${quick.map((c) => `<button class="${form.char[f] === c ? 'on' : ''}" style="--c:${c}" data-do="tint:${f}:${c}" aria-label="${name} ${c}"></button>`).join('')}</div><input type="range" class="hue" style="--track:${HUES};--c:${form.char[f]}" min="0" max="0.999" step="0.001" value="${t.h}" data-in="hue:${f}" aria-label="${name}, color"><input type="range" class="hue shade" style="--track:${shades(t)};--c:${form.char[f]}" min="0.06" max="0.95" step="0.005" value="${t.l}" data-in="shade:${f}" aria-label="${name}, light or dark"></div>` }
const PLAIN = ['#1f2029', '#8b919c', '#ffffff'], NATURAL = ['#1d1719', '#3d2a22', '#6b4630', '#9c6f45', '#dcb565', '#c9ccd4']
const makerPart = () => ({
  head: () => `<label>Skin<input type="range" class="hue" style="--track:linear-gradient(90deg,${[0, 0.2, 0.4, 0.6, 0.8, 1].map(skinAt).join(',')});--c:${form.char.skin}" min="0" max="1" step="0.01" value="${skinPos(form.char.skin)}" data-in="skin"></label>` + styles('Face shape', 'shape', SHAPES) + styles('Glasses', 'glasses', GLASSES) + (form.char.glasses ? paint2('Frame color', 'glassesColor', PLAIN) : ''),
  face: () => styles('Eyes', 'eyes', EYES) + (form.char.eyes ? paint2('Eye color', 'eyeColor', ['#2a1d18', '#5a4636', '#8a6a3c']) : '') + styles('Mouth', 'mouth', MOUTHS) + styles('Blush', 'blush', ['Off', 'On']),
  hair: () => styles('Hairstyle', 'style', HAIR) + paint2('Hair color', 'hair', NATURAL),
  top: () => styles('Top', 'topStyle', TOPS) + paint2('Top color', 'top', PLAIN) + paint2('Wristbands and shoes', 'accent', PLAIN),
  bottom: () => styles('Bottoms', 'bottomStyle', BOTTOMS) + paint2('Bottoms color', 'bottom', PLAIN) + paint2('Shoes and wristbands', 'accent', PLAIN),
  body: () => `<div class="sizes">${Object.entries(SIZES).map(([k, [t, max, min]]) => slider(t, k, max, min)).join('')}</div>`,
})[part]()
/** Follows a color slider without redrawing it under the finger. */
function mixed(f) {
  const box = $(`[data-mix="${f}"]`), t = form.tones[f]; if (!box) return
  box.querySelectorAll('.hue').forEach((x) => x.style.setProperty('--c', t.hex)); $('.shade', box).style.setProperty('--track', shades(t)); $('.shade', box).value = t.l
  box.querySelectorAll('.swatches button').forEach((b) => b.classList.remove('on')); relook()
}
let lookDue = false
/** Rebuilds the model at most once a frame, so sliders stay smooth. */
function relook() { if (plain() || lookDue) return; lookDue = true; requestAnimationFrame(() => { lookDue = false; if (form) stage.setLook(form.char) }) }
const aim = () => stage.look(part === 'head' || part === 'face' || part === 'hair' ? 'face' : 'body')

// ---------------------------------------------------------------- pieces
const chips = (act, on, all) => `<div class="chips slide">${[['all', all], ...Object.entries(GROUPS).map(([k, v]) => [k, v.name])].map(([k, t]) => `<button class="${on === k ? 'on' : ''}" data-do="${act}:${k}">${t}</button>`).join('')}</div>`
const shortDate = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
/** A picture you can swipe over to see the muscles. */
const doneAgo = (id) => { const t = S.lastDone(me(), id); return t ? S.ago(t) : '' }
function flip(id) {
  const [main, help] = muscles(id), names = (l) => l.map((m) => MUSCLES[m]).join(', ')
  return `<div class="flip" data-id="${id}"><div class="face"><canvas data-ex="${id}"></canvas></div><div class="face rear"><canvas data-ex="${rear(id)}"></canvas><p><b>${names(main)}</b>${help.length ? ` <span>${names(help)}</span>` : ''}</p></div></div>`
}
/** The row of filters: muscle groups, or Darebee's own labels when that is switched on. */
function filters() {
  const box = `<button class="dare ${dare ? 'on' : ''}" role="switch" aria-checked="${dare}" data-do="dare"><i>${dare ? icon.tick : ''}</i>Darebee</button>`
  if (!dare) return chips('filter', filter, 'For you').replace(/<\/div>$/, `${box}</div>`)
  const more = want.ty.length + want.d.length + want.e.length
  return `<div class="chips slide"><button class="${more ? 'on' : ''}" data-do="dare-more">Filter${more ? ` ${more}` : ''}</button>${[['all', 'All'], ...Object.entries(FOCUS)].map(([k, t]) => `<button class="${chosen('f', k) ? 'on' : ''}" data-do="want:f:${k}">${t}</button>`).join('')}${box}</div>`
}
const WATCH = '<button class="num" id="watch" data-do="watch" aria-label="Close the stopwatch">0:00</button>'
const chosen = (k, v) => (v === 'all' ? !want[k].length : want[k].includes(v))
function dareSheet() {
  const row = (title, k, map) => `<p style="margin-top:12px">${title}</p><div class="chips wrap">${[['all', 'Any'], ...Object.entries(map)].map(([v, t]) => `<button class="${chosen(k, v) ? 'on' : ''}" data-do="want:${k}:${v}">${t}</button>`).join('')}</div>`
  over.innerHTML = `<div class="sheet"><h2>Filter Darebee</h2><p>Pick as many as you like.</p>${row('Type', 'ty', TYPE)}${row('Difficulty', 'd', LEVEL)}${row('Equipment', 'e', GEAR)}<button class="btn wide" style="margin-top:18px" data-do="close">Show ${findDare(want, query).length}</button></div>`
}
const dareLine = (m) => `${TYPE[m.ty]} · ${LEVEL[m.d]}`
const star = (e, sec) => { const fav = S.isFav(me(), sec.id, e.id); return `<button class="fav ${fav ? 'on' : ''}" aria-pressed="${fav}" aria-label="Favorite ${e.name} for ${sec.name}" data-do="fav:${e.id}">${icon.star}</button>` }
function dareList() {
  if (!dareReady()) {
    loadDare().then(() => { if (view === 'pick' && dare) relist() }, () => { const n = $('.none', ui); if (n && dare) n.innerHTML = 'Could not reach darebee.com.<br><button class="btn small paper" style="margin-top:12px" data-do="dare-again">Try again</button>' })
    return '<p class="none" role="status">Getting the list from darebee.com…</p>'
  }
  const d = me().draft, sec = secName(d.section), found = findDare(want, query), fav = (x) => S.isFav(me(), sec.id, 'db~' + x.u)
  const all = [...found.filter(fav), ...found.filter((x) => !fav(x))], list = all.slice(0, shown).map(addDare).filter(Boolean)
  return list.map((e, i) => `<div class="ticket slim ${d.picks.includes(e.id) ? 'on' : ''}" data-id="${e.id}" style="--g:${GROUPS[e.group].color};--n:${Math.min(i, 9)};--tilt:${[-0.7, 0.5, 0.3, -0.4, 0.6][i % 5]}deg"><button class="tk" aria-pressed="${d.picks.includes(e.id)}" data-do="peek:${e.id}"><div class="nm">${e.name}</div><div class="tag">${dareLine(e.dare)}${doneAgo(e.id) ? `<br>${doneAgo(e.id)}` : ''}</div></button>${star(e, sec)}</div>`).join('') + (all.length > shown ? '<p class="none more"></p>' : '') || '<p class="none">No workouts match.</p>'
}
function ticketList() {
  if (dare) return dareList()
  const p = me(), d = p.draft, sec = secName(d.section), list = S.ticketsFor(p, sec, filter, query)
  return list.map((e, i) => {
    const at = d.picks.indexOf(e.id)
    return `<div class="ticket ${at >= 0 ? 'on' : ''}" data-id="${e.id}" style="--g:${GROUPS[e.group].color};--n:${Math.min(i, 9)};--tilt:${[-1.3, 0.9, 0.6, -0.8, 1.2][i % 5]}deg"><button class="tk" aria-pressed="${at >= 0}" data-do="pick:${e.id}"><div class="pic">${flip(e.id)}</div><div class="nm">${e.name}</div><div class="tag">${doneAgo(e.id) || 'Not done yet'}</div></button>${star(e, sec)}</div>`
  }).join('') || '<p class="none">No workouts match.</p>'
}
function weightList() {
  const p = me(), list = wquery ? S.search(EXERCISES, wquery) : EXERCISES.filter((e) => wfilter === 'all' || e.group === wfilter)
  const cell = (id, slot) => `<span class="num ${S.current(p, id, slot) ? '' : 'nil'}">${S.current(p, id, slot) ?? '–'}</span>`
  if (!list.length) return '<p>No workouts match.</p>'
  return `<div class="wrow head"><span></span><span></span><span>12</span><span>8</span><span>${list.some((e) => p.w[e.id]?.useMax) ? 'MAX' : ''}</span></div>` + list.map((e) => `<button class="wrow" data-do="weight:${e.id}">${lift(e.id)}<span>${e.name}</span>${S.isWeighted(e.id) ? cell(e.id, '12') + cell(e.id, '8') + (p.w[e.id]?.useMax ? cell(e.id, 'max') : '<span></span>') : `<span class="span">${S.current(p, e.id, 'best') ? `Best ${S.current(p, e.id, 'best')} ${e.timed ? 'sec' : 'reps'}` : '–'}</span>`}</button>`).join('')
}

/** A small copy of a picked ticket, tucked behind the confirm button. */
const sticker = (id) => `<button class="sticker" data-id="${id}" data-do="unpick:${id}" aria-label="Remove ${BY_ID[id].name}" style="--g:${g(id)};--tilt:${[-4, 3, -2, 5][id.length % 4]}deg">${BY_ID[id].dare ? `<b>${BY_ID[id].name}</b>` : `<canvas data-ex="${id}"></canvas>`}<i>${icon.x}</i></button>`
/** Sends a copy of the ticket's picture down to where its sticker goes. */
function stick(id, from) {
  const bar = $('#stickers'); bar.insertAdjacentHTML('beforeend', sticker(id))
  const el = bar.lastElementChild; mountTickets(el); bar.scrollLeft = bar.scrollWidth
  const land = () => el.animate([{ transform: 'rotate(var(--tilt)) scale(1.35, .7)' }, { transform: 'rotate(var(--tilt)) scale(.85, 1.2)', offset: 0.4 }, { transform: 'rotate(var(--tilt)) scale(1.08, .95)', offset: 0.7 }, { transform: 'rotate(var(--tilt))' }], { duration: 380 })
  if (quiet()) return
  if (!from) return land()
  const a = from.getBoundingClientRect(), b = el.getBoundingClientRect(), pic = $('canvas', from), fly = document.createElement('canvas')
  fly.className = 'fly'; fly.width = pic.width; fly.height = pic.height; fly.getContext('2d').drawImage(pic, 0, 0)
  fly.style.cssText = `--g:${g(id)};left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.width}px`
  document.body.append(fly); el.style.opacity = 0
  const dx = b.left - a.left, dy = b.top - a.top, k = b.width / a.width
  fly.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.12}px, ${dy * 0.12 - 34}px) scale(${(1 + k) / 1.9}) rotate(-7deg)`, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }], { duration: 430, easing: 'ease-out', fill: 'forwards' })
  setTimeout(() => { fly.remove(); el.style.opacity = ''; land(); buzz(10) }, 430)
}
function unstick(id) {
  const el = $(`.sticker[data-id="${id}"]`); if (!el) return
  if (quiet()) return el.remove()
  el.removeAttribute('data-do'); el.removeAttribute('data-id')
  el.animate([{}, { transform: 'translateY(-14px) scale(1.15)', offset: 0.3 }, { transform: 'translateY(30px) scale(0)', marginRight: '-76px' }], { duration: 260, easing: 'ease-in', fill: 'forwards' })
  setTimeout(() => el.remove(), 260)
}
const confirmText = (n) => (n ? `Confirm ${n}` : 'Pick a ticket')
/** One logged exercise. Tapping it opens it for changes. */
function itemRow(k, act) {
  const ex = BY_ID[k.ex]; if (!ex) return ''
  return `<button class="item" data-id="${k.ex}" data-do="${act}" aria-label="Change ${ex.name}">${lift(k.ex)}<span class="grow what"><b>${ex.name}</b><br>${S.amount(k)}</span>${k.up > 0 ? `<span class="up">+${k.up} ${S.isWeighted(k.ex) ? 'lb' : ex.timed ? 'sec' : 'reps'}</span>` : ''}<i class="pen">${icon.pen}</i></button>`
}
function setupCard(k, i) {
  const p = me(), ex = BY_ID[k.ex], w = S.isWeighted(k.ex), last = S.lastTime(p, k.ex), types = typesOf(k.ex)
  const rounds = ex.rounds, quick = rounds ? [] : w ? [[12, '12'], [8, '8'], ...(p.w[k.ex]?.useMax ? [[1, 'MAX']] : [])] : ex.timed ? [[30, '30s'], [45, '45s'], [60, '60s']] : [[10, '10'], [15, '15'], [20, '20']]
  const line = (name, f, val, unit) => `<div class="step"><span>${name}</span><button class="btn sky" data-do="set:${i}:${f}:-1" aria-label="Less ${name}">−</button><button class="num" data-do="type:${i}:${f}" aria-label="Type ${name}">${val}${unit ? ` <small>${unit}</small>` : ''}</button><button class="btn sky" data-do="set:${i}:${f}:1" aria-label="More ${name}">+</button></div>`
  return `<div class="card ${setup.length === 1 ? 'solo' : ''}" style="--n:${i};--g:${g(k.ex)}"><div class="row">${ex.dare ? '' : `<div class="thumb">${flip(k.ex)}</div>`}<div class="grow"><h3>${ex.name}</h3><div class="chips" style="margin-top:8px">${quick.map(([r, t]) => `<button class="${k.reps === r ? 'on' : ''}" data-do="reps:${i}:${r}">${t}</button>`).join('')}${rounds ? `<p>${dareLine(ex.dare)}</p>` : ''}</div></div></div>
    ${types.length ? `<div class="chips slide" style="margin-top:10px">${types.map((t) => `<button class="${t.id === k.ex ? 'on' : ''}" data-do="kind:${i}:${t.id}">${t.type}</button>`).join('')}</div>` : ''}
    ${last ? `<p style="margin-top:8px">Last time: ${S.amount({ ex: k.ex, sets: last.sets })}</p>` : ''}
    ${rounds ? `<button class="btn small sun wide" style="margin-top:10px" data-do="card:${k.ex}">See the card</button>` : line(ex.timed ? 'Time' : 'Reps', 'reps', k.reps, ex.timed ? 'sec' : '')}${line(rounds ? 'Rounds' : 'Sets', 'n', k.n)}${w ? line(ex.ladder ? 'Start at' : 'Weight', 'lb', k.lb ?? '?', 'lb') : k.lb ? line('Added', 'lb', `+${k.lb}`, 'lb') : S.canAdd(k.ex) ? `<button class="btn small paper wide addlb" data-do="type:${i}:lb">Add weight</button>` : ''}</div>`
}
function dayCards(days) {
  const when = new Date(day + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const list = days[day] ?? []
  if (!list.length) return `<div class="card"><h3>${when}</h3><p style="margin-top:6px">No workout on this day.</p></div>`
  return list.map((s) => s.run ? `<div class="card"><h3>${when}</h3><div class="item"><span class="badge">${icon.run}</span><div class="grow" style="flex:1">${esc(s.title || s.type)}<br><span>${[miles(s.metres), `${Math.max(1, Math.round((s.end - s.start) / 60000))} min`, pace(s)].filter(Boolean).join(' · ')}</span></div></div><p>${new Date(s.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}, from Strava</p></div>` : `<div class="card"><h3>${when}</h3><p style="margin:4px 0 6px">${new Date(s.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}, ${Math.max(1, Math.round((s.end - s.start) / 60000))} min</p>${s.items.map((k, i) => `${i === 0 || s.items[i - 1].section !== k.section ? `<p style="color:var(--soft);margin-top:6px">${secName(k.section)?.name ?? ''}</p>` : ''}${itemRow(k, `fix:${s.id}:${i}`)}`).join('')}<button class="link" data-do="ask-drop:${s.id}">Delete this session</button></div>`).join('')
}
function weekRun(days) {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - d.getDay())
  const has = () => Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(x.getDate() + i); return S.dayKey(x) }).some((k) => days[k])
  let n = has() ? 1 : 0
  for (;;) { d.setDate(d.getDate() - 7); if (!has()) return n; n++ }
}

// ---------------------------------------------------------------- drawing
const onStage = { home: 'idle', crew: 'idle', person: 'idle', creator: 'idle', review: 1, replay: 1 }
let replaying = null, showing = null   // the celebration opened from the gallery, and the one on the wrap-up screen
const unlocked = () => Object.keys(FINISHES).filter((k) => me().seen[k])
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
  stageOn = !plain() && (next in onStage || next === 'live')
  showing = null
  if (stageOn) dressStage(next)
  globalThis.Native?.keepOn(next === 'live')
  paint(); layLive()
}
/** Puts the right people in the gym for a screen. */
function dressStage(next) {
  stage.lift({ home: 0.11, person: 0.16, creator: 0.24, review: 0.17, replay: 0.02, live: 0.13 }[next] ?? 0.05)
  const pals = ['person', 'creator'].includes(next) ? [] : friends()
  stage.invite(next === 'replay' && !pals.length && FINISHES[replaying].duo ? [{ id: 'stand-in', look: STAND_IN }] : pals)
  if (next in onStage) { stage.setLook(next === 'person' || next === 'creator' ? form.char : me().char); next === 'review' ? stage.idle(showing = pickFinish(me().draft.luck, me().lastFinish, pals.length > 0), me().name, 'Done', me().draft.luck) : next === 'replay' ? stage.idle(replaying, me().name, 'Done') : stage.idle('idle', form && !me() ? 'Gym' : me()?.name); if (next === 'creator') aim() }
  if (next === 'live') { stage.setLook(me().char); playLive() }
}
/** Keeps the current exercise's name in sight, and the lifter in the space between the names and the sets. */
function layLive() {
  if (view !== 'live') return
  if (plain()) { const on = $('.combo .on', ui); if (on) on.parentElement.scrollLeft = on.offsetLeft - (on.parentElement.clientWidth - on.offsetWidth) / 2; return }
  const on = $('.combo .on', ui), top = $('.combo', ui) ?? $('#bud', ui), h = ui.clientHeight || innerHeight
  stage.between((top.offsetTop + top.offsetHeight) / h, $('.setbar', ui).offsetTop / h)
  if (on) on.parentElement.scrollLeft = on.offsetLeft - (on.parentElement.clientWidth - on.offsetWidth) / 2
}
function playLive() {
  if (plain()) return
  const L = me().draft.live, k = L.list[L.i]
  // Friends take the other exercises of this section, the next one first.
  stage.play(k.ex, S.amount(k), [...L.list.slice(L.i + 1), ...L.list.slice(0, L.i)].map((x) => x.ex)); tire()
}
/** The further into the sets, the harder it looks. */
function tire() { if (plain()) return; const L = me().draft?.live; if (!L) return; const q = L.list[L.i].sets; stage.effort(q[L.s]?.fail ? 1 : L.s / Math.max(3, q.length - 1)) }
let from = null
const colorFor = { home: '#18a0ff', weights: '#f4431f', calendar: '#1fb8a6', crew: '#ffc62b', person: '#ffc62b', creator: '#f4431f', pick: '#18a0ff', setup: '#f4431f', live: '#ffc62b', review: '#1fb8a6', gallery: '#1fb8a6', replay: '#ffc62b' }
/** The look and light or dark, for the whole app and the room. */
function theme() {
  const root = document.documentElement, dark = !!state.dark || plain()
  root.dataset.theme = look(); root.toggleAttribute('data-dark', dark)
  if (look() === 'psx') shades2()
  setMotionStyle(look()); stage.psx(look() === 'psx'); setTicketStyle(look()); stage.night(dark)
}
/** Color blends for windows and buttons, made like that console made them: 15 bit color with a 4 x 4 dither. */
function shades2() {
  const D = [-4, 0, -3, 1, 2, -2, 3, -1, -3, 1, -4, 0, 3, -1, 2, -2], root = document.documentElement.style, dark = !!state.dark
  const strip = (name, rows, top, low) => {
    const c = document.createElement('canvas'); c.width = 4; c.height = rows
    const x = c.getContext('2d'), pic = x.createImageData(4, rows), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = rgb(top), b = rgb(low)
    for (let y = 0; y < rows; y++) for (let q = 0; q < 4; q++) { const i = (y * 4 + q) * 4; for (let k = 0; k < 3; k++) pic.data[i + k] = Math.min(31, Math.max(0, Math.floor((a[k] + ((b[k] - a[k]) * y) / (rows - 1) + D[(y & 3) * 4 + q]) / 8))) * 8.226; pic.data[i + 3] = 255 }
    x.putImageData(pic, 0, 0); root.setProperty(`--shade-${name}`, `url(${c.toDataURL()}) 0 0 / 8px 100% repeat-x`)
  }
  strip('card', 128, dark ? '#34347c' : '#5068c8', dark ? '#0a0a28' : '#141c5c'); strip('page', 220, dark ? '#101028' : '#28386c', dark ? '#000008' : '#080c24')
  strip('red', 28, '#e05838', '#70140c'); strip('sun', 28, '#f8d048', '#a86008'); strip('blue', 28, '#5890e8', '#183480'); strip('teal', 28, '#38b8a0', '#0c5048'); strip('gray', 28, '#b0b4c0', '#50545c'); strip('ink', 28, '#585c74', '#1c1c2c')
}
const shade = (c) => (state.dark ? '#' + c.match(/\w\w/g).map((x) => Math.round(parseInt(x, 16) * 0.5).toString(16).padStart(2, '0')).join('') : c)
const go = (next) => { wipe(shade(colorFor[next]), () => show(next), from) }
/** Redraw without replaying the entrance, keeping the scroll position. */
function refresh() {
  const y = $('.scroll', ui)?.scrollTop, title = $('h1', ui)?.textContent
  paint()
  // The title only drops in when it names something new.
  const h1 = $('h1', ui); if (h1 && h1.textContent === title) h1.style.animation = 'none'
  ui.querySelectorAll('.stagger, .in').forEach((e) => e.classList.remove('stagger', 'in'))
  if (y) $('.scroll', ui).scrollTop = y
  layLive()
}
function toast(t) { $('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 1500) }
/** The workout behind a row: a finished one by its id, or the one going on. */
const logged = (where) => (where === 'now' ? me().draft : me().sessions.find((s) => s.id === where))
let fixing = null
function fixSheet(first) {
  const { ex: id, sets } = fixing, ex = BY_ID[id], w = S.hasLb(id, sets), add = !S.isWeighted(id), y = $('.fixes', over)?.scrollTop ?? 0
  const rows = ex.rounds ? `<div class="setbar rounds fixn"><button data-do="fix-less:0" aria-label="One round less" ${sets.length > 1 ? '' : 'disabled'}>−</button><b>${sets.length} ${sets.length === 1 ? 'round' : 'rounds'}</b><button data-do="fix-more" aria-label="One round more">+</button></div>`
    : `<div class="fixes">${sets.map((s, i) => `<div class="fixrow"><span>Set ${i + 1}</span>${w ? `<button class="num" data-do="fix-set:${i}:lb" aria-label="Set ${i + 1} weight">${add ? `+${s.lb || 0}` : s.lb || '?'} <small>lb</small></button>` : ''}<button class="num" data-do="fix-set:${i}:reps" aria-label="Set ${i + 1} ${ex.timed ? 'seconds' : 'reps'}">${s.fail && !s.reps ? '<small>Failure</small>' : `${s.reps} <small>${s.fail ? 'to fail' : ex.timed ? 'sec' : 'reps'}</small>`}</button><button class="cut" data-do="fix-less:${i}" aria-label="Remove set ${i + 1}" ${sets.length > 1 ? '' : 'disabled'}>${icon.x}</button></div>`).join('')}</div><button class="btn small sky wide" style="margin-top:10px" data-do="fix-more">Add a set</button>${add && !w ? '<button class="btn small paper wide" style="margin-top:8px" data-do="fix-add">Add weight</button>' : ''}`
  over.innerHTML = `<div class="sheet"><h2>${ex.name}</h2>${rows}<div class="row" style="margin-top:12px"><button class="btn paper grow" data-do="close">Cancel</button><button class="btn grow" data-do="fix-save">Save</button></div><button class="link" data-do="fix-drop">Remove this exercise</button></div>`
  if (!first) { still('.sheet'); const box = $('.fixes', over); if (box) box.scrollTop = y }
}
function applyFix(sets) {
  const p = me(), w = logged(fixing.where)
  S.amend(p, w, fixing.i, sets); if (!w.items.length && w !== p.draft) S.dropWorkout(p, w)
  fixing = null; save(); over.innerHTML = ''; buzz(20)
  if (view === 'review' && !w.items.length) go('pick'); else refresh()
}
function ask(title, text, yes, act) { over.innerHTML = `<div class="sheet"><h2>${title}</h2><p>${text}</p><div class="row" style="margin-top:16px"><button class="btn paper grow" data-do="close">Keep it</button><button class="btn grow" data-do="${act}">${yes}</button></div></div>` }
const SLOT = { 12: '12 reps', 8: '8 reps', max: 'Max', best: 'Best', add: 'Added' }
const unitOf = (id, slot) => (S.isWeighted(id) || slot === 'add' ? 'lb' : BY_ID[id].timed ? 'sec' : 'reps')
function weightSheet(id) {
  const p = me()
  // Edits start from the numbers as they were when the sheet opened, so tapping down and back up keeps the dates.
  if (sheet?.id !== id) sheet = { id, base: structuredClone(p.w[id]?.hist ?? {}) }
  const slots = S.slotsOf(p, id)
  const top = Math.max(1, ...state.profiles.flatMap((q) => slots.map((s) => S.current(q, id, s) ?? 0)))
  const any = slots.some((s) => S.current(p, id, s))
  over.innerHTML = `<div class="sheet"><h2>${BY_ID[id].name}</h2>${slots.map((s) => `<div class="step"><span>${SLOT[s]}</span><button class="btn sky" data-do="w:${id}:${s}:-1" aria-label="Lower ${SLOT[s]}">−</button><button class="num" data-slot="${s}" data-do="wtype:${id}:${s}" aria-label="Type ${SLOT[s]}">${S.current(p, id, s) ?? '–'} <small>${unitOf(id, s)}</small></button><button class="btn sky" data-do="w:${id}:${s}:1" aria-label="Raise ${SLOT[s]}">+</button></div>`).join('')}
    ${S.isWeighted(id) ? `<button class="check ${p.w[id]?.useMax ? 'on' : ''}" role="switch" aria-checked="${!!p.w[id]?.useMax}" data-do="use-max:${id}"><i>${icon.tick}</i>Track a max</button>` : ''}
    ${any ? `<div class="graph"><div class="bars" style="grid-template-columns:repeat(${slots.length},1fr)">${slots.map((s) => `<button data-do="focus:${id}:${s}" aria-label="Open ${SLOT[s]} progress" ${S.current(p, id, s) ? '' : 'disabled'}><div class="set">${state.profiles.map((q, i) => { const v = S.current(q, id, s) ?? 0; return `<i style="--v:${(v / top) * 82};--c:${BARS[i % 6]};--n:${i}"><span>${v || ''}</span></i>` }).join('')}</div><p>${SLOT[s]}</p></button>`).join('')}</div>${state.profiles.length > 1 ? `<div class="legend">${state.profiles.map((q, i) => `<span><i style="--c:${BARS[i % 6]}"></i>${esc(q.name)}</span>`).join('')}</div>` : ''}<p class="open">Tap a bar to see each step up</p></div>` : ''}
    <button class="btn wide" style="margin-top:16px" data-do="close">Done</button></div>`
}
const BARS = ['#8a7fe0', '#ff9330', '#e0405a', '#1fb8a6', '#18a0ff', '#ffc62b']
/** One tall bar, built like the wall chart: a piece is added on top for every improvement. */
function focusSheet(id, slot, at) {
  const p = me(), slots = S.slotsOf(p, id).filter((s) => S.current(p, id, s))
  slot = slots.includes(slot) ? slot : slots[0]
  const h = S.histOf(p, id, slot), u = unitOf(id, slot), i = at == null ? h.length - 1 : +at, big = Math.max(1, ...h.slice(1).map((x, j) => x.v - h[j].v))
  const cur = h[i], next = h[i + 1], lim = S.dateLimits(p, id, slot, i)
  const say = next ? `You were at <b>${cur.v} ${u}</b> from ${longDate(cur.t)} until ${longDate(next.t)}, when you reached ${next.v} ${u}.` : `You reached <b>${cur.v} ${u}</b> on ${longDate(cur.t)}. This is where you are now.`
  over.innerHTML = `<div class="sheet focus"><h2>${BY_ID[id].name}</h2><div class="chips">${slots.map((s) => `<button class="${s === slot ? 'on' : ''}" data-do="focus:${id}:${s}">${SLOT[s]}</button>`).join('')}</div>
    <p class="say" role="status">${say}</p>
    <label class="when">Reached on<input type="date" data-in="date:${id}:${slot}:${i}" value="${S.dayKey(cur.t)}" min="${lim.min}" max="${lim.max}"></label>
    <div class="tower">${h.map((x, j) => `<button class="${j === i ? 'on' : ''} ${j ? '' : 'first'}" style="--c:${BARS[j % 6]};--n:${j};--h:${j ? 40 + ((x.v - h[j - 1].v) / big) * 44 : 110}px" data-do="focus:${id}:${slot}:${j}" aria-pressed="${j === i}"><span class="num">${x.v}</span><small>${j ? `+${Math.round((x.v - h[j - 1].v) * 10) / 10}` : 'start'}</small></button>`).reverse().join('')}</div>
    <button class="btn wide" style="margin-top:14px" data-do="weight:${id}">Back</button></div>`
}
const longDate = (t) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
/** Number pad. done(value) gets null when left empty; back() runs either way. */
function askNumber(title, unit, value, done, back, other) { pad = { title, unit, other, text: value == null ? '' : String(value), fresh: true, done, back }; drawPad(true) }
function drawPad(first) {
  over.innerHTML = `<div class="sheet"><h2>${pad.title}</h2><div class="readout num">${pad.text || '–'} <small>${pad.unit}</small></div><div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) => `<button class="btn paper" data-do="key:${k}" ${k === 'del' ? 'aria-label="Delete"' : ''}>${k === 'del' ? icon.back : k}</button>`).join('')}</div>${pad.other ? `<button class="btn small sun wide" style="margin-top:10px" data-do="pad-other">${pad.other[0]}</button>` : ''}<div class="row" style="margin-top:10px"><button class="btn ink grow" data-do="close">Cancel</button><button class="btn grow" data-do="pad-ok">Set</button></div></div>`
  if (!first) still('.sheet')
}
const still = (sel) => over.querySelectorAll(sel).forEach((e) => (e.style.animation = 'none'))

/** A workout held up to the light: large, and still swipeable. */
function holdUp(id, canPick) {
  const t = S.lastDone(me(), id), done = t ? `Last done ${longDate(t)} (${S.ago(t).toLowerCase()})` : 'Not done yet'
  if (BY_ID[id].dare) return holdCard(id, canPick, done)
  const [main, help] = muscles(id), names = (l) => l.map((m) => MUSCLES[m]).join(', '), on = canPick && me().draft?.picks.includes(id)
  over.innerHTML = `<div class="zoom" style="--g:${g(id)}"><div class="flip" data-id="${id}"><div class="face"><canvas data-ex="b:${id}"></canvas></div><div class="face rear"><canvas data-ex="b:${rear(id)}"></canvas></div></div>
    <h2>${BY_ID[id].name}</h2><p><i style="--c:#f0230f"></i>${names(main)}${help.length ? `<br><i style="--c:#ff9c8a"></i>${names(help)}` : ''}</p><p class="tip">${done}<br>Swipe to turn it over</p>
    <div class="row"><button class="btn paper grow" data-do="close">Close</button>${canPick ? `<button class="btn grow" data-do="zoompick:${id}">${on ? 'Remove' : 'Select'}</button>` : ''}</div></div>`
  mountTickets(over); buzz(25)
}
/** A Darebee workout held up: their own page, card and muscle chart included, in a window over ours. */
function holdCard(id, canPick, done) {
  const m = BY_ID[id].dare, on = canPick && me().draft?.picks.includes(id)
  over.innerHTML = `<div class="zoom page" style="--g:${g(id)}"><div class="row"><h2 class="grow">${BY_ID[id].name}</h2><button class="copy" data-do="copy-link:${id}">Copy link</button></div><p class="tip">${dareLine(m)} · ${GEAR[m.e]}<br>${done}</p>
    <div class="hole" role="status">${globalThis.Native?.card ? 'Getting the card from darebee.com…' : `<a href="${dareUrl(id)}" target="_blank" rel="noopener">Open the card on darebee.com</a>`}</div>
    <div class="row"><button class="btn paper grow" data-do="close">Close</button>${canPick ? `<button class="btn grow" data-do="zoompick:${id}">${on ? 'Remove' : 'Select'}</button>` : ''}</div></div>`
  buzz(25)
  const hole = $('.hole', over)
  hole.show = () => { if (!hole.isConnected || !globalThis.Native?.card) return; const r = hole.getBoundingClientRect(); Native.card(m.u, r.x, r.y, r.width, r.height) }
  // The window opens once the ticket has stopped bouncing.
  Promise.allSettled($('.zoom', over).getAnimations().map((a) => a.finished)).then(hole.show)
}
window.cardState = (s) => { const h = $('.hole', over); if (h && s === 'failed') { globalThis.Native?.hideCard?.(); h.innerHTML = '<span>Could not reach darebee.com.<br><button class="btn small paper" style="margin-top:12px" data-do="card-again">Try again</button></span>' } }
// Whatever takes the ticket away takes their page with it.
new MutationObserver(() => { if (!$('.hole', over)) globalThis.Native?.hideCard?.() }).observe(over, { childList: true })
addEventListener('resize', () => $('.hole', over)?.show())

// ---------------------------------------------------------------- runs, from Strava by way of Health Connect
const phone = () => typeof globalThis.Native?.runs === 'function'
function stravaCard() {
  const p = me(); if (!phone()) return ''
  return p.strava ? `<div class="card row"><span class="grow">Strava is connected</span><button class="btn small sky" data-do="runs">Refresh</button></div>` : '<button class="btn small sun wide" data-do="strava">Connect Strava</button>'
}
const miles = (m) => (m ? `${(m / 1609.344).toFixed(2)} mi` : '')
const pace = (r) => { if (r.type !== 'Run' || !(r.metres > 200)) return ''; const s = Math.round((r.end - r.start) / 1000 / (r.metres / 1609.344)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} /mi` }
let runsAsked = 0, runsLoud = false
/** Called by the phone with recent activities, or with a reason why not. */
window.gotRuns = (r) => {
  const p = me(), loud = runsLoud; runsLoud = false; if (!p) return
  if (r.error) {
    if (loud) toast({ missing: 'Install Health Connect first', denied: 'Access was not allowed' }[r.error] ?? 'Could not read activities')
    if (r.error === 'denied' && p.strava) { p.strava = false; save(); if (view === 'calendar') refresh() }
    return
  }
  const before = JSON.stringify(p.runs), first = !p.strava
  p.strava = true; S.mergeRuns(p, r.list, r.since); save()
  if (loud) toast(p.runs.length ? `${p.runs.length} ${p.runs.length === 1 ? 'activity' : 'activities'} on your calendar` : 'Connected. No activities yet')
  if ((first || JSON.stringify(p.runs) !== before) && ['calendar', 'home'].includes(view) && !over.innerHTML) refresh()
}
const syncRuns = () => { if (phone() && me()?.strava && Date.now() - runsAsked > 60000) { runsAsked = Date.now(); Native.runs(false) } }

// ---------------------------------------------------------------- workout buddies
let link = null, buds = {}
const FRESH = 3 * 36e5
/** Everyone linked with you, with their character once their phone has sent it. */
const friends = () => { const b = me()?.buddy; return b ? Object.keys(b.people).map((id) => ({ id, look: safeLook(b.looks?.[id]) })) : [] }
const latest = () => Object.values(buds).filter((b) => b.now && Date.now() - b.now.t < FRESH).sort((a, b) => b.now.t - a.now.t)[0]
const buddyButton = () => `<button class="who bud ${me().buddy ? 'on' : ''}" data-do="buddy" aria-label="Workout buddies">${icon.buddy}</button>`
function buddyStrip() {
  const b = me()?.buddy && latest(); if (!b) return ''
  const what = b.now.list.map((k) => BY_ID[k.ex].name).join(' + ')
  return `<div class="strip"><span class="grow"><b>${esc(b.name)}</b> ${b.now.lifting ? 'is doing' : 'picked'} ${what}</span>${view === 'live' ? '' : `<button data-do="join:${esc(b.id)}">Join</button>`}</div>`
}
function connect() {
  link?.close(); link = null; buds = {}
  const p = me(); if (!p?.buddy) return
  link = new Link(p.buddy.code, (m) => {
    if (!p.buddy || m.id === p.id) return
    const isNew = !p.buddy.people[m.id], live = Date.now() - m.t < 60000, b = (buds[m.id] ??= { id: m.id }), kind = m.k === 'hi' ? 'met' : 't'
    // Greetings and workouts are kept apart by the broker, so each has its own latest.
    if (m.t <= (b[kind] ?? 0)) return
    if (m.k === 'hi' && b.left > m.t) return
    b[kind] = m.t; b.name = m.name
    if (m.look && m.k !== 'bye') (p.buddy.looks ??= {})[m.id] = m.look
    if (m.k === 'bye') { delete p.buddy.people[m.id]; delete p.buddy.looks?.[m.id]; buds[m.id] = { id: m.id, t: m.t, left: m.t } } else p.buddy.people[m.id] = m.name
    if (m.k === 'now') b.now = m
    if (m.k === 'done') b.now = null
    save()
    if (isNew && m.k === 'hi' && live) tell({ k: 'hi' })
    if (live) {
      if (m.k === 'now' && view === 'live') { toast(`${m.name}: ${BY_ID[m.list[0].ex].name}`); buzz(20) }
      if (m.k === 'done') toast(`${m.name} finished`)
      if (isNew && m.k !== 'bye') { toast(`${m.name} is connected`); buzz(40) }
    }
    drawBuddy()
  }, drawBuddy)
  tell({ k: 'hi' })
}
function drawBuddy() { const box = $('#bud', ui); if (box) { box.innerHTML = buddyStrip(); layLive() } if ($('.buddies', over)) buddySheet(true); gather() }
/** Friends appear, change or leave while you are looking. */
function gather() { if (plain() || !['home', 'crew', 'live'].includes(view) || !stage.invite(friends())) return; if (view === 'live') { const a = stage.angle; playLive(); stage.angle = a; layLive() } else stage.welcome() }
const tell = (m) => { const p = me(); return p?.buddy && link ? link.send({ ...m, id: p.id, name: p.name, look: p.char }) : false }
const tellNow = (list, section, lifting) => tell({ k: 'now', section, lifting, list: list.map((k) => ({ ex: k.ex, n: k.n ?? k.sets.length, reps: k.reps ?? k.sets[0].reps, ...(BY_ID[k.ex].dare ? { dare: BY_ID[k.ex].dare } : {}) })) })
function buddySheet(quiet) {
  const b = me().buddy, people = b ? Object.values(b.people) : []
  const typed = $('#code')?.value ?? ''
  over.innerHTML = b ? `<div class="sheet buddies"><h2>Workout buddies</h2><p>Your friend opens this same button on their phone and enters this code.</p><div class="row copyrow"><div class="readout num grow">${showCode(b.code)}</div><button class="btn small sky" data-do="copy-code">Copy</button></div>
      <p>${people.length ? `Connected with <b>${people.map(esc).join(', ')}</b>.` : 'Waiting for your friend.'} ${link?.up ? '' : 'Trying to get online.'}</p><p style="margin-top:8px">When either of you picks a workout, the other sees it and can tap Join. Your characters also train together in the gym. Weights stay private.</p>
      <button class="btn wide" style="margin-top:16px" data-do="close">Done</button><button class="link" data-do="unbuddy">Disconnect</button></div>`
    : `<div class="sheet buddies"><h2>Workout buddies</h2><p>Link phones with a friend to see each other's workouts as you pick them. Weights stay private.</p><button class="btn wide" style="margin:16px 0 6px" data-do="host">Get a code</button>
      <label for="code">Or type your friend's code</label><div class="row"><input id="code" class="grow" maxlength="14" autocomplete="off" autocapitalize="characters" placeholder="ABCDE-FGHJK" value="${esc(typed)}"><button class="btn small sky" data-do="enter">Link</button></div>
      <p style="margin-top:14px;font-size:14px">Uses the internet through HiveMQ, a free public message service. Your name, character and workout are encrypted with the code before they leave your phone.</p></div>`
  if (quiet) still('.sheet')
}
function pair(code) { me().buddy = { code, people: {} }; save(); connect(); buddySheet(true) }

// ---------------------------------------------------------------- actions
/** Puts text on the clipboard. The button itself says so, since the Darebee page would cover a message. */
async function copy(text, el) {
  let ok = true
  try { if (globalThis.Native?.copy) Native.copy(text); else await navigator.clipboard.writeText(text) } catch { ok = false }
  const was = (el.was ??= el.textContent); el.textContent = ok ? 'Copied' : 'Try again'; buzz(15)
  clearTimeout(el.back); el.back = setTimeout(() => (el.textContent = was), 1800)
}
const LOOKS = [['poly', 'Low poly', 'Aa'], ['psx', 'PS1', 'Aa'], ['plain', 'Plain', 'Aa']]
const actions = {
  themes() { over.innerHTML = `<div class="sheet"><h2>Theme</h2><div class="themes" role="group">${LOOKS.map(([k, name, pic]) => `<button class="${look() === k ? 'on' : ''}" aria-pressed="${look() === k}" data-do="wear:${k}"><i class="t-${k}" aria-hidden="true">${pic}</i>${name}</button>`).join('')}</div><button class="btn wide" data-do="close">Done</button></div>` },
  wear(k) { if (k === look()) return actions.close(); wipe('#1b1e2e', () => { state.theme = k; save(); theme(); over.innerHTML = ''; show(view) }, from); buzz(20) },
  'copy-code': (_, __, el) => copy(showCode(me().buddy.code), el),
  'copy-link': (id, _, el) => copy(dareUrl(id), el),
  buddy: () => buddySheet(),
  dark(el) { wipe(state.dark ? '#ffc62b' : '#0f1220', () => { state.dark = !state.dark; save(); theme(); refresh() }, from); buzz(15) },
  host: () => pair(newCode()),
  enter() { const c = cleanCode($('#code').value); if (!c) { thump($('#code')); toast('Check the code'); return } document.activeElement?.blur(); pair(c) },
  unbuddy() { const old = link; tell({ k: 'bye' }); link = null; me().buddy = null; buds = {}; save(); setTimeout(() => old?.close(), 3000); over.innerHTML = ''; refresh() },
  join(id) {
    const p = me(), now = buds[id]?.now; if (!now) return
    p.draft ??= S.newDraft()
    const d = p.draft, root = (k) => BY_ID[k.ex].of ?? k.ex
    d.extra = Math.max(d.extra ?? 0, +(/^extra(\d)$/.exec(now.section)?.[1] ?? 0)); now.list.forEach((k) => S.keepDare(state, k.ex))
    d.section = now.section; d.picks = [...new Set(now.list.map(root))]
    setup = now.list.map((k) => ({ ...S.makePick(p, k.ex, k.n, true), n: k.n, reps: k.reps, lb: S.suggest(p, k.ex, k.reps) }))
    filter = 'all'; query = ''; save(); go('setup')
  },
  strava() { over.innerHTML = `<div class="sheet"><h2>Connect Strava</h2><p>Strava shares your runs with your phone's Health Connect, and this app reads them from there. It's free and needs no password.</p><ol><li>In the Strava app, open Settings and connect <b>Health Connect</b>.</li><li>Come back, tap the button below and allow exercise and distance.</li></ol><button class="btn wide" style="margin-top:16px" data-do="runs">Allow access</button><button class="link" data-do="close">Not now</button></div>` },
  runs() { over.innerHTML = ''; runsLoud = true; runsAsked = Date.now(); Native.runs(true) },
  go: (v) => { if (v !== view) go(v) },
  start() { const p = me(); p.draft = S.newDraft(); filter = 'all'; query = ''; save(); go('pick') },
  resume() { const d = me().draft; go(d.live ? 'live' : S.sections(d).every((s) => d.done.includes(s.id)) ? 'review' : 'pick') },
  'ask-discard': () => ask('Discard workout?', 'What you did in it so far will not be saved.', 'Discard', 'discard'),
  discard() { tell({ k: 'done' }); S.dropWorkout(me(), me().draft); save(); over.innerHTML = ''; refresh() },
  close() { dropBig(); const back = pad?.back; pad = null; over.innerHTML = ''; if (back) return back(); sheet = null; if (view === 'weights') refresh() },
  key(k) {
    if (pad.fresh && k !== 'del') pad.text = ''
    pad.fresh = false
    if (k === 'del') pad.text = pad.text.slice(0, -1); else if (pad.text.length < 5 && !(k === '.' && pad.text.includes('.'))) pad.text += k
    buzz(8); drawPad(); thump($('.readout'), 0.4)
  },
  'pad-other'() { const { other, back } = pad; pad = null; over.innerHTML = ''; other[1](); save(); back?.() },
  'pad-ok'() { const v = parseFloat(pad.text), { done, back } = pad; pad = null; over.innerHTML = ''; done(Number.isFinite(v) ? v : null); save(); back?.() },
  dare() { dare = !dare; query = ''; shown = 40; $('.find', ui).value = ''; $('#filters').innerHTML = filters(); $('#filters .chips').scrollLeft = 0; $('.scroll', ui).scrollTop = 0; relist(); buzz(15) },
  'card-again'() { const h = $('.hole', over); h.textContent = 'Getting the card from darebee.com…'; h.show() },
  'dare-again'() { relist() },
  'dare-more'() { dareSheet() },
  want(k, v) {
    want[k] = v === 'all' ? [] : want[k].includes(v) ? want[k].filter((x) => x !== v) : [...want[k], v]
    shown = 40; const x = $('#filters .chips').scrollLeft
    $('#filters').innerHTML = filters(); $('#filters .chips').scrollLeft = x; $('.scroll', ui).scrollTop = 0; relist(); buzz(8)
    if (k !== 'f') { const y = $('.sheet', over).scrollTop; dareSheet(); still('.sheet'); $('.sheet', over).scrollTop = y }
  },
  card(id) { holdUp(id, false) },
  peek(id) { holdUp(id, true) },
  'add-section'() { const d = me().draft; if (!S.addSection(d)) return toast('That is plenty'); filter = 'all'; query = ''; shown = 40; save(); paint(); const row = $('.sections'); row.scrollLeft = row.scrollWidth; thump($('.sections .on')); buzz(20) },
  'drop-section'() { S.dropSection(me().draft); filter = 'all'; query = ''; save(); paint(); buzz(12) },
  section(id) { const d = me().draft; if (d.section === id) return; d.section = id; d.picks = []; filter = 'all'; query = ''; shown = 40; const x = $('.sections').scrollLeft; save(); paint(); $('.sections').scrollLeft = x },
  filter(k) { filter = k; query = ''; swapChips(k); relist() },
  wfilter(k) { wfilter = k; wquery = ''; swapChips(k); relist() },
  fav(id) {
    const p = me(), sec = secName(p.draft.section)
    S.toggleFav(p, sec.id, id); S.keepDare(state, id); save(); buzz(15); relist()
    const on = S.isFav(p, sec.id, id); toast(on ? `Favorite for ${sec.name}` : 'Removed from favorites')
    if (on) burst($(`.ticket[data-id="${id}"] .fav`), ['#ffc62b', '#ffffff'], 10)
  },
  zoompick(id) { actions.close(); actions.pick(id, null, $(`.ticket[data-id="${id}"]`)) },
  unpick(id) { actions.pick(id) },
  pick(id, _, el) {
    const d = me().draft
    S.togglePick(d, id); S.keepDare(state, id); save()
    ui.querySelectorAll('.ticket').forEach((t) => {
      const at = d.picks.indexOf(t.dataset.id); t.classList.toggle('on', at >= 0); $('.tk', t).setAttribute('aria-pressed', at >= 0)
    })
    const c = $('#confirm'); c.disabled = !d.picks.length; c.textContent = confirmText(d.picks.length)
    if (!d.picks.includes(id)) { unstick(id); buzz(12) } else { stick(id, $('.face:not(.rear)', el)); buzz(18); thump(c); burst($('.pic', el) ?? el, [g(id), '#ffc62b', '#ffffff'], 10) }
  },
  confirm() { const p = me(), sec = secName(p.draft.section); setup = p.draft.picks.map((id) => S.makePick(p, id, sec.sets)); tellNow(setup, sec.id, false); go('setup') },
  reps(i, r) { const k = setup[i]; k.reps = +r; if (S.isWeighted(k.ex)) k.lb = S.suggest(me(), k.ex, k.reps) ?? k.lb; recard(+i) },
  kind(i, id) { setup[i] = { ...S.makePick(me(), id, setup[i].n, true), n: setup[i].n }; recard(+i) },
  set(i, f, dir) {
    const k = setup[i]
    if (f === 'lb' && k.lb == null) return actions.type(i, f)
    change(k, f, k[f] + dir * (f === 'lb' ? S.STEP : f === 'reps' && BY_ID[k.ex].timed ? 5 : 1)); recard(+i, f)
  },
  type(i, f) { const k = setup[i]; askNumber({ lb: S.isWeighted(k.ex) ? 'Weight' : 'Added weight', reps: BY_ID[k.ex].timed ? 'Time' : 'Reps', n: 'Sets' }[f], { lb: 'lb', reps: BY_ID[k.ex].timed ? 'sec' : 'reps', n: 'sets' }[f], k[f] || null, (v) => change(k, f, v), () => recard(+i, f)) },
  live() { tellNow(setup, me().draft.section, true); S.startLive(me(), setup); save(); buzz(30); go('live') },
  show(i) { const L = me().draft.live; L.i = +i; toOpenSet(L); save(); playLive(); stage.pop(); refresh() },
  cell(i, f) {
    const L = me().draft.live, k = L.list[L.i], timed = BY_ID[k.ex].timed
    askNumber(`Set ${+i + 1}`, f === 'lb' ? 'lb' : timed ? 'sec' : 'reps', k.sets[i][f] || null, (v) => S.editSet(k, +i, f, v), () => { refresh(); stage.label(S.amount(k)) },
      f === 'reps' && [k.sets[i].fail ? 'Not to failure' : 'Until failure', () => S.setFail(me(), k, +i)])
  },
  addlb() { actions.cell(me().draft.live.s, 'lb') },
  tick(i) {
    const L = me().draft.live, was = L.i, q = L.list[L.i].sets[i]
    if (q.done) { q.done = false; L.s = +i; save(); refresh(); return }
    L.s = +i
    const more = S.tick(L); save(); buzz(20)
    burst(ui.querySelectorAll('.tick')[i], ['#1fb8a6', '#ffc62b', '#ffffff'], 12)
    if (L.i !== was) { playLive(); stage.pop() } else tire()
    refresh()
    if (more) $('.sets .now')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); else { thump($('[data-do=finish]')); toast('All sets done') }
  },
  /** The clock keeps running on top. Tapping it, or the middle of the screen, opens a fresh stopwatch, and another tap puts that away. */
  watch() {
    const L = me().draft.live
    if (L.watch) { delete L.watch; $('#watch')?.remove() } else { L.watch = Date.now(); $('#lap').innerHTML = WATCH; thump($('#watch'), 0.8) }
    save(); buzz(18)
  },
  sets(dir) {
    const L = me().draft.live; if (!S.resize(L, +dir)) return
    save(); refresh(); stage.label(S.amount(L.list[L.i])); buzz(15); thump($('.setbar b'), 0.8)
    if (+dir > 0) { const row = $('.sets', ui), el = row.lastElementChild; row.scrollLeft = row.scrollWidth; thump(el, 0.8) }
  },
  nudge(dir) {
    const L = me().draft.live, k = L.list[L.i]; if (BY_ID[k.ex].rounds) return actions.sets(dir)
    const q = k.sets[L.s], f = S.isWeighted(k.ex) || q.lb > 0 ? 'lb' : 'reps', step = f === 'lb' ? S.STEP : BY_ID[k.ex].timed ? 5 : 1
    if (q[f] == null || (f === 'reps' && !q.reps)) return actions.cell(L.s, f)
    const was = q[f]
    S.editSet(k, L.s, f, was + dir * step); save()
    if (q[f] === was) return
    refresh(); stage.label(S.amount(k)); buzz(20)
    const el = ui.querySelectorAll(`[data-do^="cell"][data-do$="${f}"]`)[L.s]; if (el) thump(el, 1.4)
    stage.react(+dir > 0 ? 'up' : 'down')
    if (+dir > 0) { stage.pop(); if (el) burst(el, ['#1fb8a6', '#ffc62b', '#ffffff']) }
  },
  quit() {
    const L = me().draft.live, n = S.ticked(L), name = secName(L.section).name
    over.innerHTML = `<div class="sheet"><h2>Not feeling it?</h2><p>${n ? `Your ${n} ticked ${n === 1 ? 'set' : 'sets'} here will not be saved.` : 'Nothing here is saved yet.'} Sections you already finished stay.</p>
      ${L.list.length > 1 ? `<button class="btn sun wide" style="margin-top:16px" data-do="quit-move">Drop ${BY_ID[L.list[L.i].ex].name}</button>` : ''}<button class="btn wide" style="margin-top:10px" data-do="quit-all">Discard ${name}</button><button class="btn paper wide" style="margin-top:10px" data-do="close">Keep going</button></div>`
  },
  'quit-move'() { const d = me().draft; if (!S.dropMove(d)) return actions['quit-all'](); save(); over.innerHTML = ''; buzz(25); tellNow(d.live.list, d.live.section, true); playLive(); stage.pop(); refresh() },
  'quit-all'() { const d = me().draft, name = secName(d.live.section).name; d.section = d.live.section; S.dropLive(d); filter = 'all'; query = ''; shown = 40; save(); over.innerHTML = ''; buzz(25); go('pick'); toast(`${name} discarded`) },
  // Changing something already logged: a copy is edited, and only Save puts it back.
  fix(where, i) { const w = logged(where), k = w.items[i]; fixing = { where, i: +i, ex: k.ex, sets: structuredClone(k.sets) }; fixSheet(true) },
  'fix-set'(i, f) {
    const s = fixing.sets[i], timed = BY_ID[fixing.ex].timed
    askNumber(`Set ${+i + 1}`, f === 'lb' ? 'lb' : timed ? 'sec' : 'reps', s[f] || null, (v) => { s[f] = f === 'lb' ? Math.max(0, Math.min(1500, Math.round((v || 0) * 10) / 10)) : Math.max(s.fail ? 0 : 1, Math.min(3600, Math.round(v || 0))) }, () => fixSheet(),
      f === 'reps' && [s.fail ? 'Not to failure' : 'Until failure', () => S.setFail(me(), fixing, +i)])
  },
  'fix-add'() { askNumber('Added weight', 'lb', null, (v) => fixing.sets.forEach((s) => (s.lb = Math.max(0, Math.min(1500, Math.round((v || 0) * 10) / 10)))), () => fixSheet()) },
  'fix-less'(i) { fixing.sets.splice(+i, 1); buzz(12); fixSheet() },
  'fix-more'() { if (fixing.sets.length < S.MANY) fixing.sets.push({ ...fixing.sets.at(-1) }); buzz(12); fixSheet() },
  'fix-save'() { applyFix(fixing.sets); toast('Saved') },
  'fix-drop'() { applyFix([]); toast('Removed') },
  finish() {
    const L = me().draft.live, on = S.ticked(L), off = S.unticked(L)
    if (!on || !off) return actions.done('all')
    over.innerHTML = `<div class="sheet"><h2>${off} ${off === 1 ? 'set' : 'sets'} not ticked</h2><p>Did you do ${off === 1 ? 'it' : 'them'} too?</p><div class="row" style="margin-top:16px"><button class="btn paper grow" data-do="done:some">Leave out</button><button class="btn grow" data-do="done:all">Count all</button></div></div>`
  },
  done(which) { const next = S.finishLive(me(), which === 'all'); over.innerHTML = ''; filter = 'all'; query = ''; save(); buzz(40); burst($('[data-do=finish]'), undefined, 22); setTimeout(() => go(next ? 'pick' : 'review'), 160) },
  review: () => go('review'),
  replay(k) { if (!me().seen[k]) return; replaying = k; go('replay') },
  more() { const d = me().draft; const next = S.sections(d).find((s) => !d.done.includes(s.id)); if (next) d.section = next.id; else S.addSection(d); d.picks = []; filter = 'all'; query = ''; save(); go('pick') },
  complete(_, __, el) { const s = S.completeWorkout(me(), Date.now(), showing); tell({ k: 'done' }); save(); buzz(70); burst(el, undefined, 30); month = null; day = s && S.dayKey(s.start); if (s) { const d = new Date(s.start); month = [d.getFullYear(), d.getMonth()] } setTimeout(() => { go('calendar'); toast('Workout saved') }, 260) },
  month(d) { const x = new Date(month[0], month[1] + +d, 1); month = [x.getFullYear(), x.getMonth()]; refresh(); thump($('.cal'), 0.35) },
  day(k) { day = k; ui.querySelectorAll('.day').forEach((b) => b.classList.toggle('sel', b.dataset.do === 'day:' + k)); const box = $('#day'); box.innerHTML = dayCards(S.byDay(me())); mountTickets(box); thump(box, 0.25) },
  'ask-drop': (id) => ask('Delete this session?', 'It leaves your calendar for good, and so does any progress it added to Weights.', 'Delete', 'drop:' + id),
  drop(id) { const p = me(); S.dropWorkout(p, p.sessions.find((s) => s.id === id)); save(); over.innerHTML = ''; refresh() },
  weight(id) { weightSheet(id) },
  w(id, slot, dir) {
    const v = S.current(me(), id, slot)
    if (v == null) return actions.wtype(id, slot)
    setWeight(id, slot, Math.max(1, v + dir * (unitOf(id, slot) === 'lb' ? S.STEP : BY_ID[id].timed ? 5 : 1)))
    save(); weightSheet(id); still('.sheet, .bars i'); thump($(`[data-slot="${slot}"]`), 0.8); buzz(8)
  },
  wtype(id, slot) { askNumber(SLOT[slot], unitOf(id, slot), S.current(me(), id, slot), (v) => setWeight(id, slot, v), () => { weightSheet(id); still('.sheet') }) },
  'use-max'(id) { const p = me(), w = (p.w[id] ??= {}); w.useMax = !w.useMax; save(); weightSheet(id); still('.sheet, .bars i'); buzz(12) },
  focus(id, slot, at) { const open = !!$('.focus', over); focusSheet(id, slot, typeof at === 'string' ? at : null); if (open) still('.sheet, .tower button'); if (typeof at === 'string') { thump($('.tower .on'), 0.6); buzz(10) } },
  be(id) { state.active = id; save(); connect(); runsAsked = 0; syncRuns(); setTicketLook(me().char); stage.setLook(me().char); stage.pop(); refresh(); toast(`${me().name} is up`) },
  'new-person'() { form = { name: '', char: { ...GRAY }, tones: {} }; go('person') },
  edit(id) { const p = state.profiles.find((x) => x.id === id); form = { id, name: p.name, char: { ...p.char }, tones: {} }; go('person') },
  creator() { if (!named()) return; part = 'head'; go('creator') },
  part(k) { part = k; ui.querySelectorAll('.maker > .chips button').forEach((b) => b.classList.toggle('on', b.dataset.do === 'part:' + k)); $('#maker').innerHTML = makerPart(); aim(); stage.pop() },
  tint(f, c) { form.char[f] = c; remake(f) },
  style(f, i) { form.char[f] = +i; remake(f); stage.pop() },
  'save-person'() {
    if (!named()) return
    const { id, name, char } = form
    if (id) Object.assign(state.profiles.find((p) => p.id === id), { name: name.trim(), char })
    else { const p = S.newProfile(name, char); state.profiles.push(p); state.active = p.id }
    save(); setTicketLook(me().char); if (id === state.active) tell({ k: 'hi' }); if (!id) connect(); go(id ? 'crew' : 'home')
  },
  'ask-remove': (id) => ask('Delete this person?', 'Their weights and every saved workout go with them.', 'Delete', 'remove:' + id),
  remove(id) { state.profiles = state.profiles.filter((p) => p.id !== id); if (state.active === id) state.active = state.profiles[0].id; save(); connect(); setTicketLook(me().char); over.innerHTML = ''; go('crew') },
}
function named() { if (form.name.trim()) { document.activeElement?.blur(); return true } thump($('#name')); $('#name')?.focus(); return false }
function remake() { const top = $('#maker').scrollTop, y = [...ui.querySelectorAll('#maker .chips')].map((c) => c.scrollLeft); $('#maker').innerHTML = makerPart(); ui.querySelectorAll('#maker .chips').forEach((c, i) => (c.scrollLeft = y[i])); $('#maker').scrollTop = top; relook(); buzz(8) }
function change(k, f, v) {
  if (v == null) { if (f === 'lb') k.lb = S.isWeighted(k.ex) ? null : 0; return }
  if (f === 'n') k.n = Math.max(1, Math.min(S.MANY, Math.round(v)))
  if (f === 'lb') k.lb = Math.max(0, Math.min(1500, v))
  if (f === 'reps') { const was = S.slotFor(k.reps); k.reps = Math.max(1, Math.min(3600, Math.round(v))); if (S.isWeighted(k.ex) && S.slotFor(k.reps) !== was) k.lb = S.suggest(me(), k.ex, k.reps) ?? k.lb }
}
function setWeight(id, slot, v) {
  const w = (me().w[id] ??= {}); w.hist ??= {}
  w.hist[slot] = structuredClone(sheet?.id === id ? sheet.base[slot] ?? [] : w.hist[slot] ?? [])
  S.setCurrent(me(), id, slot, v)
}
function toOpenSet(L) { const q = L.list[L.i].sets, i = q.findIndex((x) => !x.done); L.s = i < 0 ? q.length - 1 : i }
function relist() { const box = $('#list'); box.classList.remove('stagger'); box.innerHTML = view === 'pick' ? ticketList() : weightList(); mountTickets(box) }
function swapChips(k) { const f = $('.find', ui); f.value = ''; ui.querySelectorAll('.chips.slide button').forEach((b) => b.classList.toggle('on', b.dataset.do.endsWith(':' + k))); $('.scroll', ui).scrollTop = 0 }
/** Turns a picture the way the finger went. */
function turnOver(el, dir) { el.turn = (el.turn ?? 0) + dir * 180; el.style.setProperty('--turn', el.turn + 'deg'); buzz(12) }
function recard(i, f) {
  const card = ui.querySelectorAll('.scroll > .card')[i]
  $('.scroll', ui).classList.remove('stagger')
  card.outerHTML = setupCard(setup[i], i)
  const fresh = ui.querySelectorAll('.scroll > .card')[i]
  mountTickets(fresh); buzz(8)
  thump(fresh.querySelectorAll('.step .num')[{ reps: 0, n: 1, lb: 2 }[f] ?? 2], 0.9)
}

// Hold an exercise at the top of a running workout and they all start to shake: now they can be dragged into another order.
let sorting = false, drag = null
/** Shaking stops with a tap. Before the first set is done, a new order also starts from its first exercise. */
function settleOrder() {
  sorting = false; drag = null; $('.combo', ui)?.classList.remove('shake')
  const L = me().draft?.live; if (!L || view !== 'live') return
  if (moved && !S.ticked(L) && L.i) actions.show(0); else layLive()
  moved = false
}
let moved = false
function grab(el, x) { const r = el.getBoundingClientRect(); drag = { el, x, by: x - r.left, went: false }; el.classList.add('grab') }
/** Where the first exercise in the row starts and the last one ends, wherever the one in hand is drawn. */
const ends = (row) => [row.firstElementChild.offsetLeft, row.lastElementChild.offsetLeft + row.lastElementChild.offsetWidth]
function dragTo(x) {
  const { el, by } = drag, row = el.parentElement; if (!row) { drag = null; return }
  drag.x = x
  // Never past either end: a button hanging out there would make the row longer, and it would scroll on forever.
  const [least, most] = ends(row), far = most - el.offsetWidth, at = Math.max(least, Math.min(far, x - row.getBoundingClientRect().left + row.scrollLeft - by)), mid = at + el.offsetWidth / 2
  // Held against an end it takes that place, even when it is wider than the one there.
  for (;;) {
    const a = el.previousElementSibling, b = el.nextElementSibling
    const past = a && (at < least + 14 || mid < a.offsetLeft + a.offsetWidth / 2) ? a : b && (at > far - 14 || mid > b.offsetLeft + b.offsetWidth / 2) ? b : null
    if (!past) break
    const from = past.offsetLeft
    past === a ? el.after(past) : el.before(past)
    past.animate([{ translate: `${from - past.offsetLeft}px` }, { translate: '0px' }], { duration: 260, easing: 'cubic-bezier(.2,1.5,.4,1)' }); buzz(10)
  }
  el.style.translate = `${at - el.offsetLeft}px -3px`
}
function drop() {
  const { el } = drag, row = el.parentElement; drag = null
  el.classList.remove('grab'); el.animate([{ translate: el.style.translate }, { translate: '0px 0px' }], { duration: 240, easing: 'cubic-bezier(.2,1.5,.4,1)' }); el.style.translate = ''
  if (!row) return
  const order = [...row.children].map((b) => +b.dataset.do.split(':')[1])
  if (order.some((v, i) => v !== i) && S.reorder(me().draft.live, order)) { moved = true; [...row.children].forEach((b, i) => { b.dataset.do = 'show:' + i }); save() }
}
// Once one is in hand, the finger moves it and not the row underneath.
document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault() }, { passive: false })

// Swipe a picture sideways to turn it over.
let swipe = null, swiped = 0, hold = 0, held = false
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.flip'), card = e.target.closest('.ticket, .thumb, .wrow[data-do], .item[data-id]')
  held = false; clearTimeout(hold); swipe = null
  const move = view === 'live' && !over.innerHTML && e.target.closest('.combo button')
  if (move) {
    if (sorting) return grab(move, e.clientX)
    swipe = { x: e.clientX, y: e.clientY }
    hold = setTimeout(() => { held = true; swipe = null; sorting = true; moved = false; move.parentElement.classList.add('shake'); grab(move, e.clientX); drag.went = true; dragTo(e.clientX); buzz(30) }, 420)
    return
  }
  if (e.target.closest('.fav')) return
  if (el || card) swipe = { el, x: e.clientX, y: e.clientY }
  // Hold a workout to lift it up for a closer look.
  if (card && !over.innerHTML) hold = setTimeout(() => { held = true; swipe = null; holdUp($('.flip', card)?.dataset.id ?? card.dataset.id ?? card.dataset.do.split(':')[1], !!card.closest('.ticket')) }, 420)
})
document.addEventListener('pointermove', (e) => { if (drag) { if (!drag.went && Math.abs(e.clientX - drag.x) < 7) return; drag.went = held = true; return dragTo(e.clientX) } if (swipe && Math.hypot(e.clientX - swipe.x, e.clientY - swipe.y) > 12) clearTimeout(hold) })
document.addEventListener('pointercancel', () => { clearTimeout(hold); swipe = null; if (drag) drop() })
// More Darebee tickets appear as the end comes near.
document.addEventListener('scroll', (e) => {
  const s = e.target; if (view !== 'pick' || !dare || !s.classList?.contains('picking') || !$('.more', s) || s.scrollHeight - s.scrollTop - s.clientHeight > 700) return
  shown += 40; relist()
}, true)
document.addEventListener('contextmenu', (e) => { if (!e.target.matches('input')) e.preventDefault() })
document.addEventListener('pointerup', (e) => {
  clearTimeout(hold)
  if (drag) return drop()
  if (!swipe?.el) return
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y
  if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped = performance.now(); turnOver(swipe.el, Math.sign(dx)) }
  swipe = null
})
document.addEventListener('change', (e) => {
  const [what, id, slot, i] = (e.target.dataset.in ?? '').split(':')
  if (what !== 'date' || !e.target.value) return
  if (S.setDate(me(), id, slot, +i, e.target.value)) { save(); sheet = null; toast('Date changed') } else toast('Has to fit between its neighbors')
  focusSheet(id, slot, i); still('.sheet, .tower button')
})
document.addEventListener('input', (e) => {
  const [what, f] = (e.target.dataset.in ?? '').split(':'), v = e.target.value
  if (what === 'q') { query = v; shown = 40; relist() }
  if (what === 'wq') { wquery = v; relist() }
  if (what === 'name') form.name = v
  if (what === 'skin') { form.char.skin = skinAt(+v); e.target.style.setProperty('--c', form.char.skin); relook() }
  if (what === 'hue' || what === 'shade') {
    const t = tone(f)
    if (what === 'hue') { t.h = +v; if (t.s < 0.45) t.s = 0.8; t.l = Math.max(0.3, Math.min(0.62, t.l)) } else t.l = +v
    t.hex = form.char[f] = fromHsl(t.h, t.s, t.l); mixed(f)
  }
  if (what === 'size') { form.char[f] = +v; relook() }
})
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur() })
document.addEventListener('click', (e) => {
  if (held || performance.now() - swiped < 350) { held = false; return }
  if (sorting) return settleOrder()
  if (e.target === over) return actions.close()
  if (!plain() && ['home', 'crew'].includes(view) && !e.target.closest('button, .card, #tabs, #over') && stage.poke(e.clientX, e.clientY)) return buzz(25)
  const el = e.target.closest('[data-do]'); if (!el || el.disabled) return
  from = { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 }
  const [name, ...args] = el.dataset.do.split(':')
  while (args.length < 2) args.push(undefined)
  actions[name](...args, el)
})
/** Android's back button. Returns true when the app handled it. */
window.goBack = () => {
  from = null
  if (sorting) settleOrder()
  else if (over.innerHTML) actions.close()
  else if (view === 'person' && !state.profiles.length) return false
  else if (view === 'person' || view === 'gallery') go('crew')
  else if (view === 'replay') go('gallery')
  else if (view === 'creator') go('person')
  else if (view === 'setup') go('pick')
  else if (view === 'home') return false
  else go('home')
  return true
}
window.setInsets = (top, bottom) => { document.documentElement.style.setProperty('--top', top + 'px'); document.documentElement.style.setProperty('--bottom', bottom + 'px') }
if (globalThis.Native) window.setInsets(Native.top(), Native.bottom())

document.addEventListener('visibilitychange', () => { if (!document.hidden) { link?.wake(); syncRuns() } })

function loop(now) {
  requestAnimationFrame(loop)
  if (stageOn) stage.render(now)
  tickTickets(now)
  if (drag?.went) {
    // Near the edge the row moves along, so an exercise can go past the ones in sight.
    const row = drag.el.parentElement, r = row?.getBoundingClientRect(), step = !r ? 0 : drag.x < r.left + 34 ? -5 : drag.x > r.right - 34 ? 5 : 0
    if (step) { row.scrollLeft = Math.max(0, Math.min(ends(row)[1] + ends(row)[0] - row.clientWidth, row.scrollLeft + step)); dragTo(drag.x) }
  }
  if (view === 'live') {
    const L = me().draft.live; if (!L) return
    for (const [id, t0] of [['#clock', L.t0], ['#watch', L.watch]]) {
      const c = t0 && $(id); if (!c) continue
      const s = Math.max(0, Math.floor((Date.now() - t0) / 1000)), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
      if (c.textContent !== t) c.textContent = t
    }
  }
}
theme()
document.fonts.ready.finally(() => {
  if (me()) { setTicketLook(me().char); show('home'); connect(); syncRuns() } else { form = { name: '', char: { ...GRAY }, tones: {} }; show('person') }
  requestAnimationFrame(loop)
})
