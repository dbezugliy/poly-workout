// The big 3D view: room, lifter, slow orbiting camera, chunky pixels and a fisheye lens.
import * as THREE from 'three'
import { Rig, liveliness, GRAY } from './rig.js'
import { Gear } from './gear.js'
import { BY_ID, GROUPS, clipAt } from './exercises.js'
import { FINISHES } from './finish.js'
import { buildRoom, STATIONS } from './room.js'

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
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.05, 40)
    this.scene.add(new THREE.HemisphereLight('#f4f7ff', '#8f8fc0', 2.5))
    this.sun = new THREE.DirectionalLight('#ffeec0', 2.0)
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
      uniforms: { map: { value: this.target.texture }, aspect: { value: 1 }, pop: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float aspect, pop; varying vec2 v;
        void main(){
          vec2 p = (v - .5) * 2.; vec2 q = p * vec2(min(aspect,1.), min(1./aspect,1.));
          float r = dot(q, q);
          p *= (1. + (.24 + pop * .5) * r) / (1.24 + pop * .5);
          vec3 c = texture2D(map, p * .5 + .5).rgb;
          float l = dot(c, vec3(.3, .59, .11));
          c = mix(vec3(l), c, 1.28);
          c = mix(c, c * vec3(1.05, 1., .9) + vec3(.03, .015, 0.), smoothstep(.35, .9, l));
          c = mix(c, c + vec3(.0, .015, .05), 1. - smoothstep(.0, .35, l));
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
  place(station, dz = 0, side = 0) {
    this.near = 2.2; this.polar = 75 * Math.PI / 180
    if (this.ghost) this.scene.remove(this.ghost.group)
    this.rig.dizzy(false)
    const s = STATIONS[station]
    this.station = s
    this.rig.group.rotation.y = s.turn
    // For cable work the lifter faces the machine, so step back until the pulley meets the column.
    this.rig.group.position.set(s.x + dz, 0, s.z + side)
    this.focus = new THREE.Vector3(s.x + dz, 1, s.z + side)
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
    const c = FINISHES[kind], home = this.place('mats')
    this.room.drawScreen(title, sub, c ? '#f4431f' : '#18a0ff')
    this.ex = null; this.t = 0; this.clip = c ?? IDLE; this.secs = c?.secs ?? 2.6
    this.arc = c?.arc ?? [0.15, 1.2]; this.setGear(null); this.room.spare.visible = this.room.bands.visible = true
    this.focus.y = c?.y ?? 0.98; this.focus.z += c?.z ?? 0
    this.span = c?.span ?? [0.62, 1.0]; this.polar = (c?.polar ?? 75) * Math.PI / 180
    this.rig.dizzy(!!c?.dizzy)
    if (c?.ghost) {
      this.ghost ??= new Rig(GHOST, 0.5)
      this.ghost.group.position.set(home.x, 0, home.z + c.ghost); this.ghost.group.rotation.y = Math.PI
      this.scene.add(this.ghost.group)
    }
    this.step(true)
  }
  play(id, sub) {
    const ex = BY_ID[id]
    this.ex = ex; this.secs = ex.secs; this.t = 0
    this.place(ex.station, STATIONS[ex.station].facing ? ex.gear.cable.z + 0.02 : 0,
      // A single cable runs from one side column, so stand in front of that one.
      ex.gear.cable && (ex.gear.cable.mid || ex.gear.cable.one || ex.gear.cable.split) ? 0.72 - ex.gear.cable.x : 0)
    this.setGear(new Gear(ex, { inRoom: true }))
    this.room.spare.visible = !(ex.gear.bench || ex.gear.cross)
    this.room.bands.visible = ex.station !== 'smith' && !STATIONS[ex.station].facing
    // Aim at the middle of the whole movement.
    const box = new THREE.Box3()
    for (let i = 0; i < 12; i++) { this.pose(i / 12); this.rig.points().forEach((p) => box.expandByPoint(p)) }
    this.rig.group.updateMatrixWorld()
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
    this.focus = this.rig.group.localToWorld(c)
    this.span = [Math.max(0.72, Math.hypot(size.x, size.z) / 2), size.y / 2 + 0.12]
    this.angle = this.arc ? 0 : this.station.turn + (ex.az * Math.PI) / 180
    this.label(sub)
    this.step(true)
  }
  label(sub = '') { if (this.ex) this.room.drawScreen(this.ex.name, sub, GROUPS[this.ex.group].color) }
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
    this.rig.apply(p, t)
    if (this.ghost?.group.parent) this.ghost.apply(p)
    this.gear?.update(this.rig.hands, t)
  }
  step(force) {
    const f = Math.floor(this.t * FPS)
    if (!force && f === this.frame) return
    this.frame = f
    this.pose(((f / FPS) / this.secs) % 1)
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h || (w === this.w && h === this.h)) return
    this.w = w; this.h = h
    const W = Math.round(w * PIXEL), H = Math.round(h * PIXEL)
    this.gl.setPixelRatio(1); this.gl.setSize(W, H, false)
    this.target.setSize(W, H)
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
    this.t += dt
    this.step()
    this.angle += dt * 0.2
    const a = this.arc ? this.arc[0] + Math.sin(this.angle * 1.2) * this.arc[1] : this.angle
    const r = this.distance()
    const y = this.focus.y + r * Math.cos(this.polar)
    this.cam.position.set(this.focus.x + Math.sin(a) * r * Math.sin(this.polar), Math.min(this.room.size.H - 0.3, y), this.focus.z + Math.cos(a) * r * Math.sin(this.polar))
    this.cam.lookAt(this.focus)
    this.room.cull(this.cam.position)
    this.sun.position.set(this.focus.x + 1.6, 4.4, this.focus.z + 1.9); this.sun.target.position.set(this.focus.x, 0.4, this.focus.z)
    this.popT = Math.max(0, (this.popT ?? 0) - dt * 3)
    this.quad.material.uniforms.pop.value = this.popT * this.popT
    this.gl.setRenderTarget(this.target); this.gl.render(this.scene, this.cam)
    this.gl.setRenderTarget(null); this.gl.render(this.quadScene, this.quadCam)
  }
}
