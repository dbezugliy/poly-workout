// The big 3D view: room, lifter, slow orbiting camera, chunky pixels and a fisheye lens.
import * as THREE from 'three'
import { Rig, liveliness, GRAY } from './rig.js'
import { Gear } from './gear.js'
import { BY_ID, GROUPS, clipAt } from './exercises.js'
import { FINISHES } from './finish.js'
import { Marks, MOODS } from './marks.js'
import { buildRoom, STATIONS } from './room.js'
import { arrange, support, beside, audience, Guest } from './partners.js'

const FPS = 12          // the lifter moves in steps, like hand-timed animation
const GHOST = { ...GRAY, skin: '#a9e4ff', top: '#5cc4ff', bottom: '#3a94e8', accent: '#e4f8ff' }
const PIXEL = 0.62      // rendered pixels per screen point

const IDLE = {
  base: { elbow: [0.6, 0, -0.8] },
  keys: [[0, { hand: [0.2, 0.93, 0.1], handR: [-0.27, 0.86, 0.05], hip: [0.02, 0.89, 0] }], [0.5, { hand: [0.2, 0.95, 0.11], handR: [-0.28, 0.88, 0.07], hip: [0.02, 0.87, 0], pitch: 3, head: 5 }], [1, { hand: [0.2, 0.93, 0.1], handR: [-0.27, 0.86, 0.05], hip: [0.02, 0.89, 0] }]],
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas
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
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, aspect: { value: 1 }, pop: { value: 0 }, dark: { value: 0 }, px: { value: new THREE.Vector2(0.01, 0.01) } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float aspect, pop, dark; uniform vec2 px; varying vec2 v;
        vec3 hot(vec2 u){ vec3 c = texture2D(map, u).rgb; return c * smoothstep(.62, 1., max(c.r, max(c.g, c.b))); }
        void main(){
          vec2 p = (v - .5) * 2.; vec2 q = p * vec2(min(aspect,1.), min(1./aspect,1.));
          float r = dot(q, q);
          p *= (1. + (.24 + pop * .5) * r) / (1.24 + pop * .5);
          vec2 u = p * .5 + .5;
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
  setLook(look) { this.rig.setLook(look); this.step(true) }
  /** Closer views for the character creator. */
  look(at) {
    const face = at === 'face'
    this.focus.y = face ? 1.57 : 0.95; this.span = face ? [0.3, 0.2] : [0.55, 1.06]; this.near = face ? 0.95 : 2.2
    this.arc = [0, face ? 0.55 : 0.95]; this.lift(face ? 0.24 : 0.2)
  }
  place(s) {
    this.near = 2.2; this.polar = 75 * Math.PI / 180
    if (this.ghost) this.scene.remove(this.ghost.group)
    this.ghost = null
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
  /** Standing around, or one of the FINISHES. */
  idle(kind = 'idle', title = 'Gym', sub = "Let's go") {
    this.room.air.dim(0.8)
    const c = FINISHES[kind], home = this.place(STATIONS.mats)
    this.room.drawScreen(title, sub, c ? '#f4431f' : '#18a0ff')
    this.ex = null; this.t = 0; this.clip = c ?? IDLE; this.secs = c?.secs ?? 2.6
    this.arc = c?.arc ?? [0.15, 1.2]; this.setGear(null); this.room.spare.visible = this.room.bands.visible = true
    this.focus.y = c?.y ?? 0.98; this.focus.z += c?.z ?? 0
    this.span = c?.span ?? [0.62, 1.0]; this.polar = (c?.polar ?? 75) * Math.PI / 180
    if (!c) this.stepBack()
    this.rig.dizzy(!!c?.dizzy); this.feel(c ? c.mood : 'music', c?.face, c?.gloom)
    this.guests.forEach((g, i) => { const { at, act } = c ? audience(i) : beside(i, IDLE); g.put(this.scene, at, act) })
    if (c?.ghost) {
      // The fist to bump is a friend's when there is one.
      this.guests[0]?.leave()
      this.ghost = this.guests[0]?.rig ?? (this.spirit ??= new Rig(GHOST, 0.5))
      this.guests[0]?.fade(1)
      this.ghost.group.position.set(home.x, 0, home.z + c.ghost); this.ghost.group.rotation.y = Math.PI
      this.scene.add(this.ghost.group)
    }
    this.step(true)
  }
  /** Evening in the gym, for the dark theme. */
  night(on) {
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
    for (let i = 0; i < 12; i++) { this.pose(i / 12); this.rig.points().forEach((p) => box.expandByPoint(p)) }
    this.rig.group.updateMatrixWorld()
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
    this.focus = this.rig.group.localToWorld(c)
    this.span = [Math.max(0.72, Math.hypot(size.x, size.z) / 2), size.y / 2 + 0.12]
    this.angle = this.arc ? 0 : this.station.turn + (ex.az * Math.PI) / 180
    this.label(sub)
    this.effort(0)
    this.step(true)
  }
  label(sub = '') { if (this.ex) this.room.drawScreen(this.ex.name, sub, GROUPS[this.ex.group].color) }
  /** Sets the lasting mood: what floats up around the head, the face, and the blue lines. */
  feel(mood, face = null, gloom = false) { this.marks.clear(); this.mood = MOODS[mood]; this.next = 0.6; this.face = face; this.gloomy = gloom; this.flash = 0; this.rig.express(face); this.rig.gloom(gloom) }
  /** 0 is fresh, 1 is the last set. Sweat and gritted teeth build up. */
  effort(k) { const m = k > 0.6 ? 'strain' : k > 0.25 ? 'work' : null; if (this.level === m && this.mood === MOODS[m]) return; this.level = m; this.feel(m, k > 0.6 ? 'strain' : k > 0.25 ? 'grit' : null) }
  /** A look that passes after a moment. */
  react(kind) {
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
    if (this.ghost?.group.parent) this.ghost.apply(p)
    this.gear?.update(this.rig.hands, t)
  }
  step(force) {
    const rate = (!this.ex && this.clip.fps) || FPS, f = Math.floor(this.t * rate)
    if (!force && f === this.frame) return
    this.frame = f
    this.pose((f / rate / this.secs) % 1)
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h || (w === this.w && h === this.h)) return
    this.w = w; this.h = h
    const W = Math.round(w * PIXEL), H = Math.round(h * PIXEL)
    this.gl.setPixelRatio(1); this.gl.setSize(W, H, false)
    this.target.setSize(W, H)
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
    const was = ((this.t - dt) / this.secs) % 1, is = (this.t / this.secs) % 1
    this.step(!!this.knock)
    if (this.flash > 0 && (this.flash -= dt) <= 0) { this.rig.express(this.face); this.rig.gloom(this.gloomy) }
    if (this.mood && (this.next -= dt) <= 0) { this.mood.go(this.marks); this.next = this.mood.every * (0.8 + Math.random() * 0.4) }
    if (!this.ex && this.clip.hit && was < this.clip.hit && is >= this.clip.hit) for (const [k, size] of [['burst', 0.62], ['spark', 0.24]]) this.marks.add(k, { x: 0, y: 0, dy: 0, life: 0.42, size, at: new THREE.Vector3(this.focus.x, 1.24, this.focus.z) })
    this.angle += dt * 0.2
    const a = this.arc ? this.arc[0] + Math.sin(this.angle * 1.2) * this.arc[1] : this.angle
    const r = this.distance()
    const y = this.focus.y + r * Math.cos(this.polar)
    this.cam.position.set(this.focus.x + Math.sin(a) * r * Math.sin(this.polar), Math.min(this.room.size.H - 0.3, y), this.focus.z + Math.cos(a) * r * Math.sin(this.polar))
    this.cam.lookAt(this.focus)
    this.cam.updateMatrixWorld()
    for (const g of this.guests) if (g.rig !== this.ghost) g.update(dt, FPS, this.rig.hands, this.cam.position, this.focus)
    this.marks.update(dt, this.rig.head.getWorldPosition(new THREE.Vector3()), this.cam)
    this.room.air.drift(this.age, this.focus)
    this.room.cull(this.cam.position)
    this.sun.position.set(this.focus.x + 1.6, 4.4, this.focus.z + 1.9); this.sun.target.position.set(this.focus.x, 0.4, this.focus.z)
    this.popT = Math.max(0, (this.popT ?? 0) - dt * 3)
    this.quad.material.uniforms.pop.value = this.popT * this.popT
    this.gl.setRenderTarget(this.target); this.gl.render(this.scene, this.cam)
    this.gl.setRenderTarget(null); this.gl.render(this.quadScene, this.quadCam)
  }
}
