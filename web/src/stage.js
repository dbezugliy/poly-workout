// The big view. In 3D: room, lifter, slow orbiting camera, chunky pixels and a fisheye lens.
import * as THREE from 'three'
import { Rig, liveliness, GRAY } from './rig.js'
import { Gear } from './gear.js'
import { BY_ID, GROUPS, clipAt, settle } from './exercises.js'
import { FINISHES } from './finish.js'
import { Marks, MOODS } from './marks.js'
import { buildRoom, STATIONS } from './room.js'
import { Ink } from './ink.js'
import { Painter } from './paint.js'
import { arrange, support, beside, audience, Guest } from './partners.js'

const FPS = 12          // the lifter moves in steps, like hand-timed animation
const PIXEL = 0.62      // rendered pixels per screen point

const IDLE = {
  base: { elbow: [0.6, 0, -0.8] },
  keys: [[0, { hand: [0.2, 0.93, 0.1], handR: [-0.27, 0.86, 0.05], hip: [0.02, 0.89, 0] }], [0.5, { hand: [0.2, 0.95, 0.11], handR: [-0.28, 0.88, 0.07], hip: [0.02, 0.87, 0], pitch: 3, head: 5 }], [1, { hand: [0.2, 0.93, 0.1], handR: [-0.27, 0.86, 0.05], hip: [0.02, 0.89, 0] }]],
}

/** A small boxing ring: four posts and three ropes a side. */
function ring() {
  const g = new THREE.Group(), R = 1.22, bar = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c, flatShading: true })); m.position.set(x, y, z); m.castShadow = true; g.add(m) }
  for (const x of [-R, R]) for (const z of [-R, R]) { bar(0.08, 1.2, 0.08, '#2b2e3a', x, 0.6, z); bar(0.13, 0.22, 0.13, x === z ? '#e2231a' : x > z ? '#ffffff' : '#2563eb', x, 1.02, z) }
  ;[['#2563eb', 0.44], ['#ffffff', 0.74], ['#e2231a', 1.04]].forEach(([c, y]) => { for (const k of [-R, R]) { bar(2 * R, 0.024, 0.024, c, 0, y, k); bar(0.024, 0.024, 2 * R, c, k, y, 0) } })
  return g
}

export class Stage {
  constructor(canvas, page) {
    this.canvas = canvas; this.page = page; this.cuts = new Map()
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' })
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = THREE.BasicShadowMap
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#18a0ff')
    this.scene.fog = new THREE.Fog('#d8b98c', 2.8, 19)   // hazy, sunlit basement air
    this.marks = new Marks(this.scene)
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.05, 40)
    this.sky = new THREE.HemisphereLight('#e3e8ff', '#7d6a8c', 1.95); this.scene.add(this.sky)
    this.guests = []
    this.sun = new THREE.DirectionalLight('#ffdc9e', 2.7)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(512, 512)
    Object.assign(this.sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 9 })
    this.sun.shadow.bias = -0.004
    this.scene.add(this.sun, this.sun.target)
    this.room = buildRoom()
    this.scene.add(this.room.root)
    this.rig = new Rig(GRAY)
    this.scene.add(this.rig.group)
    this.angle = 0
    this.t = 0
    this.last = 0
    this.post()
    this.idle()
  }
  post() {
    this.target = new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    this.cut = this.target.clone()   // the people alone, for the sunset
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, aspect: { value: 1 }, pop: { value: 0 }, dark: { value: 0 }, mask: { value: null }, burn: { value: 0 }, time: { value: 0 }, px: { value: new THREE.Vector2(0.01, 0.01) } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map, mask; uniform float aspect, pop, dark, burn, time; uniform vec2 px; varying vec2 v;
        vec3 hot(vec2 u){ vec3 c = texture2D(map, u).rgb; return c * smoothstep(.62, 1., max(c.r, max(c.g, c.b))); }
        float rnd(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
        float noise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + 1.), f.x), f.y); }
        // Drawn like an anime still: a low sun up on the right tears the picture into streaks, and people throw hatched shadows down them.
        vec3 sunset(vec2 u){
          vec2 asp = vec2(aspect, 1.), d = normalize(vec2(.87, .5)), s = u * asp, step1 = d / asp;
          float along = dot(s, d), across = dot(s, vec2(-d.y, d.x));
          float fine = noise(vec2(along * 1.6 + time * 2.6, across * 130.)), wide = noise(vec2(along * .7 + time * .9, across * 26.)), beam = noise(vec2(along * .2 + time * .12, across * 5.));
          vec3 b = vec3(0.);
          for (int i = -5; i <= 5; i++) b += texture2D(map, u + step1 * (float(i) + rnd(u) - .5) * .022 * (.6 + fine * .8)).rgb;
          float l = pow(dot(b / 11., vec3(.3, .59, .11)), .4545);
          float sun = smoothstep(-.1, 1.25, along + beam * .35 + across * .25);
          float k = l * .62 + sun * .52 + (fine - .5) * .2 + (wide - .5) * .24;
          vec3 c = mix(vec3(.88, .35, .12), vec3(.96, .60, .20), smoothstep(.22, .46, k));
          c = mix(c, vec3(.99, .84, .42), smoothstep(.42, .66, k)); c = mix(c, vec3(1., .97, .84), smoothstep(.66, 1.02, k));
          float shade = 0.;
          float len = .05 + .5 * pow(noise(vec2(along * .5 + time * .5, across * 70.)), 1.7), off = rnd(u + time);   // every streak has its own reach
          for (int i = 0; i < 26; i++) { float t = (float(i) + off) / 26.; shade = max(shade, texture2D(mask, u + step1 * t * len).a * (1. - t)); }
          float cut = smoothstep(.0, .22, shade - fine * .5) * step(.001, shade);
          c = mix(c, mix(vec3(.74, .24, .10), vec3(.36, .06, .06), shade), cut * .88);
          vec4 who = texture2D(mask, u);
          if (who.a > .5) {
            vec3 own = pow(texture2D(map, u).rgb, vec3(.4545)); float o = dot(own, vec3(.3, .59, .11));
            float lit = smoothstep(.2, .62, o + (fine - .5) * .16);
            c = mix(own * vec3(.42, .2, .22) + vec3(.07, .01, .02), mix(own, vec3(1., .93, .7), .42) * vec3(1.06, .98, .8), lit);
            float hatch = smoothstep(.56, .7, fine) * (1. - smoothstep(.45, .8, o)); c = mix(c, vec3(.17, .04, .06), hatch * .55);
            float rim = 1. - texture2D(mask, u + step1 * .008).a; c = mix(c, vec3(1., .98, .82), rim * .85);
          }
          float ink = 0.; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; ink = max(ink, abs(texture2D(mask, u + vec2(cos(a), sin(a)) * px).a - who.a)); }
          c = mix(c, vec3(.2, .05, .05), ink * .8 * (1. - sun * .35));
          c += vec3(.5, .42, .24) * smoothstep(.72, .95, fine * .55 + wide * .5) * (.12 + sun * .22);
          return pow(clamp(c, 0., 1.), vec3(2.2));
        }
        void main(){
          vec2 p = (v - .5) * 2.; vec2 q = p * vec2(min(aspect,1.), min(1./aspect,1.));
          float r = dot(q, q);
          p *= (1. + (.24 + pop * .5) * r) / (1.24 + pop * .5);
          vec2 u = p * .5 + .5;
          if (burn > .5) { gl_FragColor = vec4(sunset(u), 1.);
            #include <colorspace_fragment>
            return; }
          vec3 c = texture2D(map, u).rgb, glow = vec3(0.);
          for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 d = vec2(cos(a), sin(a)) * px; glow += hot(u + d * 3.) * .6 + hot(u + d * 8.) * .4; }
          c += glow * .035 * mix(vec3(1.15, 1., .7), vec3(.85, .9, 1.35), dark);
          float l = dot(c, vec3(.3, .59, .11));
          c = mix(vec3(l), c, 1.28);
          c = mix(c, mix(c * vec3(1.05, 1., .9) + vec3(.03, .015, 0.), c * vec3(.94, .97, 1.1), dark), smoothstep(.35, .9, l));
          c = mix(c, c + vec3(.0, .015, .05), 1. - smoothstep(.0, .35, l));
          c *= 1. - .34 * smoothstep(.45, 1.7, dot(p, p));   // darker corners
          c *= mix(vec3(1.), vec3(.46, .52, .74), dark);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }))
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad)
  }
  /** Low poly 3D, or everything drawn flat by hand. */
  setStyle(flat) {
    if (!!flat === !!this.ink) return
    this.ink = flat ? new Ink() : null; this.painter ??= flat ? new Painter(this.gl) : null
    this.canvas.style.visibility = flat ? 'hidden' : ''; this.page.style.display = flat ? 'block' : 'none'
    this.w = 0; this.recut(); this.tick = null
  }
  /** Back to the first shot, with fresh backgrounds. */
  recut() { this.cuts.clear(); this.shotAge = 0; this.shot = 0; this.trail = new Map() }
  setLook(look) { this.rig.setLook(look); this.tick = null; this.step(true) }
  /** Closer views for the character creator. */
  look(at) {
    const face = at === 'face'
    this.focus.y = face ? 1.57 : 0.95; this.span = face ? [0.3, 0.2] : [0.55, 1.06]; this.near = face ? 0.95 : 2.2
    this.arc = [0, face ? 0.55 : 0.95]; this.lift(face ? 0.24 : 0.2); this.still = true; this.recut()
  }
  place(s) {
    this.still = false; this.recut()
    this.near = 2.2; this.polar = 75 * Math.PI / 180
    this.rig.dress(); this.mate?.rig.dress(); if (this.ropes) this.ropes.visible = false
    this.mate = null; this.quad.material.uniforms.burn.value = 0
    if (this.bag) { this.bag.removeFromParent(); this.bag = null }
    this.rig.gloom(false)
    this.knock = null; this.level = undefined
    this.rig.dizzy(false)
    this.station = s
    this.rig.group.rotation.y = s.turn
    this.rig.group.position.set(s.x, 0, s.z)
    this.focus = new THREE.Vector3(s.x, 1, s.z)
    this.arc = s.arc
    return s
  }
  setGear(gear) {
    if (this.gear) { this.rig.group.remove(this.gear.group); this.gear.dispose() }
    this.gear = gear
    if (gear) { this.rig.group.add(gear.group) }
  }
  /** Standing around, or one of the FINISHES. luck settles who takes which part, so the same workout always ends the same way. */
  idle(kind = 'idle', title = 'Gym', sub = "Let's go", luck = Math.random()) {
    this.room.air.dim(0.8)
    let c = FINISHES[kind]
    // Something for two: you take one part, and one of your friends the other.
    const pair = c?.duo && this.guests.length ? [...c.duo] : null
    if (pair && c.swap && (luck * 97) % 1 < 0.5) pair.reverse()
    if (pair) c = { ...c, ...pair[0] }
    const home = this.place(STATIONS.mats), mate = pair && this.guests[Math.floor(((luck * 31) % 1) * this.guests.length)]
    this.room.drawScreen(title, sub, c ? '#f4431f' : '#18a0ff')
    this.ex = null; this.t = 0; this.clip = c ?? IDLE; this.secs = c?.secs ?? 2.6
    this.arc = c?.arc ?? [0.15, 1.2]; this.setGear(null); this.room.spare.visible = this.room.bands.visible = true
    this.focus.y = c?.y ?? 0.98; this.focus.z += c?.z ?? 0
    this.span = c?.span ?? [0.62, 1.0]; this.polar = (c?.polar ?? 75) * Math.PI / 180
    if (!c) this.stepBack()
    this.rig.dizzy(!!c?.dizzy); this.feel(c ? c.mood : 'music', c?.face, c?.gloom)
    this.guests.forEach((g, i) => { const { at, act } = c ? audience(i, c.watch) : beside(i, IDLE); g.put(this.scene, at, act); if (c?.burn) g.leave() })
    if (c?.ring) { this.ropes ??= ring(); this.ropes.visible = true; this.ropes.position.set(this.focus.x, 0, this.focus.z); this.scene.add(this.ropes) }
    if (pair) {
      const set = (rig, { at: [x, z, turn] }) => { rig.group.position.set(home.x + x, 0, home.z + z); rig.group.rotation.y = turn; this.scene.add(rig.group) }
      const other = pair[1], rig = mate.rig
      mate.leave(); mate.fade(1); this.rig.dress(pair[0].costume); rig.dress(other.costume); set(this.rig, pair[0]); set(rig, other)
      this.mate = { rig, clip: other }; rig.express(other.face ?? null); rig.gloom(!!other.gloom); rig.dizzy(!!other.dizzy)
      if (c.burn) this.burn(pair[0].bag ? this.rig : rig)
    }
    this.step(true)
  }
  /** Turns on the sunset look, with a school bag on the one who kneels. */
  burn(kneeler) {
    const m = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true }), box = (w, h, d, c, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); b.position.set(x, y, z); b.castShadow = true; this.bag.add(b) }
    this.bag = new THREE.Group(); this.kneeler = kneeler
    box(0.3, 0.4, 0.17, '#ffc62b', 0, 0, 0); box(0.24, 0.17, 0.06, '#e8a51f', 0, -0.08, -0.1); box(0.31, 0.05, 0.18, '#7d3b1c', 0, 0.12, 0); for (const x of [-0.1, 0.1]) box(0.035, 0.36, 0.03, '#7d3b1c', x, 0.02, 0.1)
    kneeler.group.add(this.bag)
    for (const r of [this.rig, this.mate.rig]) r.group.traverse((o) => o.layers.enable(1))
    this.scene.traverse((o) => { if (o.isLight) o.layers.enable(1) })   // same lights in both passes, so nothing is recompiled
    this.quad.material.uniforms.burn.value = 1
  }
  /** Evening in the gym, for the dark theme. */
  night(on) {
    this.dark = on; this.cuts.clear(); this.tick = null
    this.quad.material.uniforms.dark.value = on ? 1 : 0; this.room.night(on)
    this.sun.color.set(on ? '#a9b2ff' : '#ffdc9e'); this.sky.color.set(on ? '#c3ccff' : '#e3e8ff'); this.sky.groundColor.set(on ? '#6a62a8' : '#7d6a8c')
    this.scene.fog.color.set(on ? '#7f7fc8' : '#d8b98c')
  }
  /** Friends to show in the gym, as { id, look }. Takes effect with the next idle or play; true when something changed. */
  invite(list) {
    list = list.slice(0, 2)
    const same = list.length === this.guests.length && list.every((x, i) => this.guests[i].id === x.id && this.guests[i].key === JSON.stringify(x.look))
    if (same) return false
    this.guests.forEach((g) => g.leave()); this.guests = list.map((x) => new Guest(x.id, x.look))
    return true
  }
  /** With friends around the camera stands a little further off, so they fit in the picture. */
  stepBack() { this.near = this.guests.length ? 3.1 : 2.2 }
  /** Puts friends on their mats without disturbing you. */
  welcome() { this.stepBack(); this.guests.forEach((g, i) => { const { at, act } = beside(i, IDLE); g.put(this.scene, at, act) }) }
  /** others: the rest of this section, next one first. Friends do those where there is room. */
  play(id, sub, others = []) {
    this.room.air.dim(0.4)
    const ex = BY_ID[id]
    this.ex = ex; this.secs = ex.secs; this.t = 0
    const plan = arrange(id, others, this.guests.length)
    this.place(plan.me)
    this.setGear(new Gear(plan.me.ex, { inRoom: true }))
    this.guests.forEach((g, i) => { const s = plan.guests[i], { at, act } = s ? { at: s, act: { ex: s.ex } } : support(plan.me, i); g.put(this.scene, at, act) })
    this.room.spare.visible = ![plan.me, ...plan.guests].some((s) => s?.ex.gear.bench || s?.ex.gear.cross)
    this.room.bands.visible = !['smith', 'dips'].includes(ex.station) && !STATIONS[ex.station].facing
    // Aim at the middle of the whole movement.
    const box = new THREE.Box3()
    for (let i = 0; i < 12; i++) { this.pose(i / 12); this.rig.group.updateMatrixWorld(); this.rig.points().forEach((p) => box.expandByPoint(this.rig.group.localToWorld(p))) }
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
    this.focus = c
    this.span = [Math.max(0.72, Math.hypot(size.x, size.z) / 2), size.y / 2 + 0.12]
    this.angle = this.arc ? 0 : this.station.turn + (ex.az * Math.PI) / 180
    this.label(sub)
    this.effort(0)
    this.step(true)
  }
  label(sub = '') { this.cuts.clear(); this.tick = null; if (this.ex) this.room.drawScreen(this.ex.name, sub, GROUPS[this.ex.group].color) }
  /** Sets the lasting mood: what floats up around the head, the face, and the blue lines. */
  feel(mood, face = null, gloom = false) { this.marks.clear(); this.mood = MOODS[mood]; this.next = 0.6; this.face = face; this.gloomy = gloom; this.flash = 0; this.rig.express(face); this.rig.gloom(gloom) }
  /** 0 is fresh, 1 is the last set. Sweat and gritted teeth build up. */
  effort(k) { const m = k > 0.6 ? 'strain' : k > 0.25 ? 'work' : null; if (this.level === m && this.mood === MOODS[m]) return; this.level = m; this.feel(m, k > 0.6 ? 'strain' : k > 0.25 ? 'grit' : null) }
  /** A look that passes after a moment. */
  react(kind) {
    if (kind === 'up') this.hit = 5
    const m = this.marks, down = kind === 'down'
    this.flash = down ? 1.3 : 1
    this.rig.express({ up: 'happy', down: 'worried', hit: 'shock', angry: 'angry' }[kind]); this.rig.gloom(down)
    if (kind === 'up') for (const s of [-1, 1]) m.add('spark', { x: s * 0.27, y: 0.14, dx: s * 0.1, life: 0.8, wait: s > 0 ? 0.1 : 0 })
    if (down) m.add('sweat', { x: 0.2, y: 0.14, dx: 0.05, dy: -0.16, life: 1.1, size: 0.17 })
    if (kind === 'hit') { m.add('bang', { x: -0.05, y: 0.36, life: 0.65, size: 0.2, tilt: 0.15 }); m.add('bang', { x: 0.09, y: 0.36, life: 0.65, size: 0.2, tilt: -0.15 }) }
    if (kind === 'angry') m.add('vein', { x: 0.16, y: 0.16, dy: 0, life: 1.2, size: 0.2 })
  }
  /** Tapping the lifter knocks them back a little. Returns false when the tap missed. */
  poke(x, y) {
    const r = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.cam)
    this.rig.group.updateMatrixWorld()
    const box = new THREE.Box3().setFromPoints(this.rig.points().map((p) => this.rig.group.localToWorld(p))).expandByScalar(0.1)
    if (!ray.ray.intersectsBox(box)) return false
    const d = this.cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.rig.group.rotation.y)
    const now = performance.now(); this.pokes = [...(this.pokes ?? []).filter((t) => now - t < 2600), now]
    this.knock = { t: 0, d }; this.react(this.pokes.length > 3 ? 'angry' : 'hit')
    return true
  }
  /** Distance at which the whole movement fits, whatever the screen shape. */
  distance() {
    const v = (this.cam.fov * Math.PI) / 360, h = Math.atan(Math.tan(v) * this.cam.aspect)
    return Math.max(this.near, (this.span[0] * 1.12) / Math.sin(h), (this.span[1] * (this.fit ?? 1.8)) / Math.tan(v) + this.span[0] * 0.5)
  }
  /** Moves the picture up by a share of the screen, to clear the controls. */
  lift(k) { this.up = k; this.w = 0; this.fit = 1.8 }
  /** Fits the lifter between two heights, given as shares of the screen from the top. */
  between(a, b) {
    const up = 0.5 - (a + b) / 2
    if (Math.abs(up - this.up) > 0.004) this.lift(up)
    this.fit = Math.min(3, Math.max(1.8, 1 / Math.max(0.1, b - a)))
  }
  pose(t) {
    const [src, k] = this.ex ? clipAt(this.ex, t) : [this.clip, t]
    const p = src.fn ? src.fn(k) : liveliness(src.base, src.keys, k)
    if (this.knock) {
      const { t: s, d } = this.knock, k = Math.exp(-4.2 * s) * Math.cos(8.5 * s)
      p.hip = [p.hip[0] + d.x * 0.11 * k, p.hip[1] - Math.abs(k) * 0.035, p.hip[2] + d.z * 0.11 * k]
      p.pitch += d.z * 17 * k; p.twist += d.x * 22 * k; p.head += d.z * -20 * k
      for (const [h, x] of [['hand', 1], ['handR', -1]]) p[h] = [p[h][0] + x * 0.1 * Math.abs(k) + d.x * 0.1 * k, p[h][1] + 0.1 * Math.abs(k), p[h][2] + d.z * 0.05 * k]
    }
    this.rig.apply(p, t)
    if (this.mate) { const { clip, rig } = this.mate; const q = clip.fn ? clip.fn(t) : liveliness(clip.base, clip.keys, t); rig.apply(q, t) }
    if (this.bag) {
      const { pt, x, u, f } = this.kneeler.chest
      this.bag.position.copy(pt).addScaledVector(f, -0.21); this.bag.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, u, f))
      this.kneeler.express(this.frame % 4 < 2 ? 'broken' : 'broken2')
    }
    this.gear?.update(this.rig.hands, t, this.rig.joints)
    if (this.ex) settle(this.rig.group, this.station, this.station.ex ?? this.ex, t)
  }
  step(force) {
    const rate = (!this.ex && this.clip.fps) || FPS, f = Math.floor(this.t * rate)
    if (!force && f === this.frame) return
    this.frame = f
    this.pose(this.phase(f / rate))
  }
  /** How far through the clip, 0 to 1. Some only repeat their last part. */
  phase(t) { const k = t / this.secs, from = (!this.ex && this.clip.loop) || 0; return k < 1 ? k : from + ((k - 1) % (1 - from)) }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h || (w === this.w && h === this.h)) return
    this.w = w; this.h = h
    if (this.ink) {
      const k = Math.min(1.6, devicePixelRatio || 1), W = (this.page.width = Math.round(w * k)), H = (this.page.height = Math.round(h * k))
      this.cuts.clear(); this.tick = null
      this.cam.aspect = w / h; this.cam.fov = w < h ? 62 : 50; this.cam.setViewOffset(W, H, 0, Math.round(H * (this.up ?? 0)), W, H); return
    }
    const W = Math.round(w * PIXEL), H = Math.round(h * PIXEL)
    this.gl.setPixelRatio(1); this.gl.setSize(W, H, false)
    this.target.setSize(W, H); this.cut.setSize(W, H)
    this.quad.material.uniforms.px.value.set(1 / W, 1 / H)
    this.quad.material.uniforms.aspect.value = w / h
    this.cam.aspect = w / h
    this.cam.fov = w < h ? 74 : 62
    this.cam.setViewOffset(W, H, 0, Math.round(H * (this.up ?? 0)), W, H)
  }
  pop() { this.popT = 1 }
  render(now) {
    if (now - this.last < 30) return       // about 30 frames a second is plenty for this look
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now
    this.resize()
    if (!this.w) return
    this.t += dt; this.age = (this.age ?? 0) + dt
    if (this.knock && (this.knock.t += dt) > 1.1) this.knock = null
    const was = this.phase(this.t - dt), is = this.phase(this.t)
    this.step(!!this.knock)
    if (this.flash > 0 && (this.flash -= dt) <= 0) { this.rig.express(this.face); this.rig.gloom(this.gloomy) }
    if (this.mood && (this.next -= dt) <= 0) { this.mood.go(this.marks); this.next = this.mood.every * (0.8 + Math.random() * 0.4) }
    if (!this.ex && this.clip.hit && was < this.clip.hit && is >= this.clip.hit) for (const [k, size] of [['burst', 0.62], ['spark', 0.24]]) this.marks.add(k, { x: 0, y: 0, dy: 0, life: 0.42, size, at: new THREE.Vector3(this.focus.x, 1.24, this.focus.z) })
    if (this.ink) return this.draw(dt)
    this.angle += dt * 0.2
    const a = this.arc ? this.arc[0] + Math.sin(this.angle * Math.min(1.2, 1.4 / this.arc[1])) * this.arc[1] : this.angle
    const r = this.distance()
    const y = this.focus.y + r * Math.cos(this.polar)
    this.cam.position.set(this.focus.x + Math.sin(a) * r * Math.sin(this.polar), Math.min(this.room.size.H - 0.3, y), this.focus.z + Math.cos(a) * r * Math.sin(this.polar))
    this.cam.lookAt(this.focus)
    this.cam.updateMatrixWorld()
    this.crowd(dt)
    this.marks.update(dt, this.rig.head.getWorldPosition(new THREE.Vector3()), this.cam)
    this.room.air.drift(this.age, this.focus)
    this.room.cull(this.cam.position)
    this.sun.position.set(this.focus.x + 1.6, 4.4, this.focus.z + 1.9); this.sun.target.position.set(this.focus.x, 0.4, this.focus.z)
    this.popT = Math.max(0, (this.popT ?? 0) - dt * 3)
    this.quad.material.uniforms.pop.value = this.popT * this.popT
    this.gl.setRenderTarget(this.target); this.gl.render(this.scene, this.cam)
    if (this.bag) {
      const sky = this.scene.background, u = this.quad.material.uniforms
      this.scene.background = null; this.gl.shadowMap.autoUpdate = false; this.cam.layers.set(1); this.gl.setClearColor(0, 0)
      this.gl.setRenderTarget(this.cut); this.gl.clear(); this.gl.render(this.scene, this.cam)
      this.scene.background = sky; this.gl.shadowMap.autoUpdate = true; this.cam.layers.set(0)
      u.mask.value = this.cut.texture; u.time.value = Math.floor(this.age * FPS) / FPS % 60
    }
    this.gl.setRenderTarget(null); this.gl.render(this.quadScene, this.quadCam)
  }
  crowd(dt) { for (const g of this.guests) if (g.rig !== this.mate?.rig && g.rig.group.parent) g.update(dt, FPS, this.rig.hands, this.cam.position, this.focus) }

  // ---------------------------------------------------------------- the 2D theme
  /** Camera set-ups for what is going on: [angle, height]. One is held for a while, then it cuts to the next. */
  shots() {
    const p = this.polar
    if (this.still) return [[this.arc[0] + 0.24, p]]
    if (!this.arc) { const a = this.station.turn + ((this.ex?.az ?? 20) * Math.PI) / 180; return [[a, p], [a + 0.95, p + 0.16], [a - 0.75, p - 0.2]] }
    const [mid, wide] = this.arc
    if (!this.ex) return [[mid + wide * 0.18, p + 0.1], [mid - wide * 0.5, p + 0.02], [mid + wide * 0.62, p + 0.14]]
    return [[mid + wide * 0.36, p + 0.05], [mid - wide * 0.55, p + 0.15], [mid + wide * 0.8, p - 0.14]]
  }
  draw(dt) {
    const HOLD = this.ex ? 7 : 9.5, list = this.shots(), n = Math.floor((this.age ?? 0) * FPS)
    this.shotAge += dt; if (list.length > 1 && this.shotAge > HOLD) { this.shotAge = 0; this.shot = (this.shot + 1) % list.length; this.tick = null; this.trail = new Map() }
    if (this.shot >= list.length) this.shot = 0
    this.held = (this.held ?? 0) + dt
    if (n === this.tick) return
    this.popT = Math.max(0, (this.popT ?? 0) - this.held * 3)
    const gone = this.held; this.held = 0; this.tick = n
    const { cam } = this, [a, polar] = list[this.shot], r = this.distance(), sp = Math.sin(polar)
    cam.position.set(this.focus.x + Math.sin(a) * r * sp, Math.max(0.16, Math.min(this.room.size.H - 0.3, this.focus.y + r * Math.cos(polar))), this.focus.z + Math.cos(a) * r * sp)
    cam.lookAt(this.focus); cam.updateMatrixWorld()
    this.crowd(gone); this.scene.updateMatrixWorld()
    this.marks.update(gone, this.rig.head.getWorldPosition(new THREE.Vector3()), cam)
    const W = this.page.width, H = this.page.height, g = this.page.getContext('2d'), burn = !!this.bag
    let bg = this.cuts.get(this.shot)
    if (!bg && !burn) { this.room.cull(cam.position); bg = this.painter.paint(this.room, this.scene, cam, W, H, Math.max(0.6, r - 0.3), this.dark, ['smith', 'cable', 'pullbar'].includes(this.ex?.station)); this.cuts.set(this.shot, bg) }
    // The whole picture creeps in while a shot is held, and never sits perfectly still in the gate.
    const pop = this.popT > 0 ? this.popT ** 2 * 0.07 : 0, z = 1 + (this.still ? 0 : 0.045 * Math.min(1, this.shotAge / HOLD)) + pop, wob = Math.min(1, W / 700), jx = ((n * 7) % 3 - 1) * 0.55 * wob, jy = ((n * 5) % 4 - 1.5) * 0.45 * wob
    const c = this.focus.clone().project(cam), cx = (c.x * 0.5 + 0.5) * W, cy = (0.5 - c.y * 0.5) * H, side = (this.shot % 2 ? -1 : 1) * (this.still ? 0 : 0.008 * W * Math.min(1, this.shotAge / HOLD))
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1
    g.setTransform(z, 0, 0, z, cx * (1 - z) + jx, cy * (1 - z) + jy)
    if (burn) this.dusk(g, W, H, n); else g.drawImage(bg.back, side * 0.4, 0)
    if (this.hit > 0) this.rays(g, W, H, cx, cy, n)
    const night = this.dark && !burn, tone = burn ? glare : night ? moonlit : null
    const ink = this.ink; ink.begin(g, cam, W, H, { line: Math.max(1.3, (H / 760) * Math.min(1.5, Math.sqrt(3 / r))), tone, pen: burn ? '#2b0d10' : INK_LINE, sun: burn ? [0.8, -0.55] : undefined })
    ink.trail = this.ex || !this.still ? this.trail : null; ink.now = this.phase(this.t)
    const cast = [[this.rig, this.gear]]
    if (this.mate) cast.push([this.mate.rig, null])
    for (const f of this.guests) if (f.rig !== this.mate?.rig && f.rig.group.parent && f.see > 0.5) cast.push([f.rig, f.gear, f.bottle])
    for (const [rig] of cast) ink.ground(rig.points().map((p) => rig.group.localToWorld(p)), 0.03, night ? 0.5 : 0.32)
    if (this.ropes?.visible) for (const m of this.ropes.children) { const p = m.position; ink.unit(p.clone(), () => ink.solid(m, 0.7)) }
    const add = ([rig, gear, bottle]) => { if (gear) ink.things(gear.group); if (bottle) ink.unit(bottle.getWorldPosition(new THREE.Vector3()), () => bottle.children.forEach((m) => ink.solid(m, 0.8))); ink.figure(rig, { fists: !!gear?.gripped }) }
    if (this.bag) ink.unit(this.bag.getWorldPosition(new THREE.Vector3()), () => { for (const m of [...this.bag.children].sort((p, q) => ink.at(q.getWorldPosition(new THREE.Vector3()))[2] - ink.at(p.getWorldPosition(new THREE.Vector3()))[2])) ink.solid(m, 0.8) })
    if (cast.some(([, q]) => q?.ex.gear.bench || q?.ex.gear.cross)) {
      // Anyone on a bench is sorted on their own, furthest first.
      const far = ([rig]) => ink.at(rig.group.position)[2]
      for (const x of cast.sort((p, q) => (p[0] === this.rig) - (q[0] === this.rig) || far(q) - far(p))) { add(x); ink.flush() }
    } else { cast.forEach(add); ink.flush() }
    if (bg?.fore) g.drawImage(bg.fore, side, 0)
    ink.marks(this.marks.list)
    if (this.hit > 0) this.hit--
    g.setTransform(1, 0, 0, 1, 0, 0)
    // Old film: brighter towards the window, a touch heavier at the edges.
    if (!burn) { const s = g.createLinearGradient(W, 0, W * 0.2, H * 0.6); s.addColorStop(0, night ? 'rgba(120,130,255,.16)' : 'rgba(255,226,150,.26)'); s.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H) }
    const e = g.createRadialGradient(W / 2, H * 0.45, H * 0.32, W / 2, H * 0.45, H * 0.75); e.addColorStop(0, 'rgba(60,30,30,0)'); e.addColorStop(1, night ? 'rgba(12,10,34,.5)' : 'rgba(70,38,28,.26)'); g.fillStyle = e; g.fillRect(0, 0, W, H)
  }
  /** Focus lines rushing at the lifter, for a few drawings. */
  rays(g, W, H, x, y, n) {
    g.fillStyle = 'rgba(255,248,230,.6)'; g.fillRect(-W, -H, W * 3, H * 3)
    g.fillStyle = '#c9432f'; const R = Math.hypot(W, H)
    for (let i = 0; i < 54; i++) { const a = i * 2.39996 + n, r0 = Math.min(W, H) * (0.42 + ((i * 37 + n * 11) % 23) / 60), b = 0.007 + ((i * 13) % 7) * 0.0035; g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a - b) * R, y + Math.sin(a - b) * R); g.lineTo(x + Math.cos(a + b) * R, y + Math.sin(a + b) * R); g.fill() }
  }
  /** The evening sky behind the sunset celebration, streaming away from the low sun. */
  dusk(g, W, H, n) {
    const sky = g.createLinearGradient(W, 0, 0, H); sky.addColorStop(0, '#fff3c8'); sky.addColorStop(0.3, '#f8cf6a'); sky.addColorStop(0.62, '#ee9b3f'); sky.addColorStop(1, '#c8562b'); g.fillStyle = sky; g.fillRect(-W, -H, W * 3, H * 3)
    const floor = this.ink && new THREE.Vector3(this.focus.x, 0, this.focus.z - 4).project(this.cam), y = floor ? (0.5 - floor.y * 0.5) * H : H * 0.6
    g.fillStyle = '#fff9de'; g.beginPath(); g.arc(W * 0.84, H * 0.16, W * 0.13, 0, 7); g.fill()
    for (let i = 0; i < 46; i++) { const v = (i * 97 + 13) % 101 / 101, q = ((i * 53 + n * 3) % 97) / 97, len = W * (0.35 + v), x = W * (1.5 - q * 2.2), yy = -H * 0.3 + H * 1.7 * ((i * 61) % 89) / 89; g.strokeStyle = i % 3 ? 'rgba(255,244,200,.5)' : 'rgba(196,72,34,.34)'; g.lineWidth = 1 + v * H * 0.006; g.beginPath(); g.moveTo(x, yy); g.lineTo(x - len, yy + len * 0.57); g.stroke() }
    g.fillStyle = 'rgba(122,38,28,.5)'; g.fillRect(-W, y + H * 0.05, W * 3, H * 2)
  }
}
const INK_LINE = '#241c20'
const blend = (hex, to, k) => { const p = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return '#' + p.map((v, i) => Math.max(0, Math.min(255, Math.round(v * (1 - k) + to[i] * k))).toString(16).padStart(2, '0')).join('') }
const toned = (fn) => { const seen = new Map(); return (c, shade) => { const k = c + !!shade; let v = seen.get(k); if (!v) { if (seen.size > 800) seen.clear(); seen.set(k, (v = fn(c, shade))) } return v } }
/** People at night, and people against the setting sun. */
const moonlit = toned((c) => { const p = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) * [0.62, 0.68, 0.92][(i - 1) / 2]); return '#' + p.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') })
const glare = toned((c, shade) => (shade ? blend(c, [92, 22, 26], 0.72) : blend(c, [255, 214, 130], 0.42)))
