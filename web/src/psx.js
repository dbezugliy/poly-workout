// Draws the same models the way a PlayStation 1 did. What the hardware did, and what is done about it here:
//  - corners land on whole pixels, so shapes tremble as they move            -> snapped in the vertex shader
//  - texture positions run in straight lines across the screen, no depth      -> uv times w, divided again per pixel
//  - no filtering; textures are small pages of 16 shades, tinted by the model -> texelFetch from one 256 x 256 page
//  - light and fog are worked out at the corners and blended between them     -> lit in the vertex shader
//  - color is texel x tint / 128, so a tint can brighten up to twice          -> light runs from 0 to 2
//  - 24 bit color is dithered with a fixed 4 x 4 table, then cut to 15 bit    -> DITHER below, the values from PSX-SPX
//  - see-through is half and half, not any amount                             -> opacity becomes 0, 0.5 or 1
import * as THREE from 'three'

let on = false
export const isPsx = () => on
// Every material ever drawn, to redo them when the look changes. Held weakly, so old ones can go.
const seen = new Set(), known = new WeakSet()
const note = (m) => { if (!known.has(m)) { known.add(m); seen.add(new WeakRef(m)) } }
const share = {
  psx: { value: 0 }, res: { value: new THREE.Vector2(240, 240) }, page: { value: null },
  sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.45) }, sunCol: { value: new THREE.Vector3() }, skyCol: { value: new THREE.Vector3() }, lowCol: { value: new THREE.Vector3() },
  mist: { value: new THREE.Vector3() }, mistAt: { value: new THREE.Vector3(5, 14, 0) },
}
export const psxFlag = share.psx, psxRes = share.res

const LIGHT = {
  day: { sky: [0.74, 0.72, 0.76], low: [0.46, 0.40, 0.44], sun: [0.66, 0.56, 0.36], mist: [0.44, 0.37, 0.31], fog: [4.5, 14, 0.8] },
  night: { sky: [0.42, 0.45, 0.78], low: [0.24, 0.22, 0.42], sun: [0.30, 0.36, 0.60], mist: [0.09, 0.09, 0.22], fog: [3.5, 12, 0.85] },
  ticket: { sky: [0.86, 0.84, 0.88], low: [0.52, 0.46, 0.50], sun: [0.60, 0.54, 0.40], mist: [0, 0, 0], fog: [50, 60, 0] },
}
/** Call before a picture is drawn: which lights, and how many pixels it has. */
export function psxScene(kind, w, h) {
  const l = LIGHT[kind]
  share.skyCol.value.set(...l.sky); share.lowCol.value.set(...l.low); share.sunCol.value.set(...l.sun); share.mist.value.set(...l.mist); share.mistAt.value.set(...l.fog); share.res.value.set(w, h)
}
export const mistOf = (kind) => LIGHT[kind].mist

// ---------------------------------------------------------------- shaders
const DITHER = `
  const float DITHER[16] = float[16](-4., 0., -3., 1.,  2., -2., 3., -1.,  -3., 1., -4., 0.,  3., -1., 2., -2.);
  vec3 toS(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(.41667)) - .055, step(vec3(.0031308), c)); }
  vec3 cut15(vec3 c, float d){ ivec2 p = ivec2(gl_FragCoord.xy) & 3; return floor(clamp(floor(c * 255.) + DITHER[(3 - p.y) * 4 + p.x] * d, 0., 255.) / 8.) / 31.; }`
const VERTEX = (lit) => `
  attribute vec3 tex;
  uniform vec3 diffuse, sunDir, sunCol, skyCol, lowCol, mistAt; uniform vec2 res;
  ${lit ? 'uniform vec3 emissive;' : ''}
  #ifdef USE_MAP
    uniform mat3 mapTransform;
  #endif
  varying vec3 vTint; varying vec3 vWarp; varying float vMist; flat varying float vTile;
  vec3 toS(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(.41667)) - .055, step(vec3(.0031308), c)); }
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.), eye = viewMatrix * world;
    gl_Position = projectionMatrix * eye;
    // Only whole pixels.
    if (gl_Position.w > .06) { vec2 half_ = res * .5; gl_Position.xy = floor(gl_Position.xy / gl_Position.w * half_ + .5) / half_ * gl_Position.w; }
    vec3 c = toS(diffuse);
    #ifdef USE_COLOR
      c *= toS(color);
    #endif
    ${lit ? `
    vec3 n = mat3(modelMatrix) * normal; n = dot(n, n) > .0001 ? normalize(n) : vec3(0., .5, 0.);
    c *= mix(lowCol, skyCol, n.y * .5 + .5) + sunCol * max(0., dot(n, normalize(sunDir))) + step(.001, dot(emissive, vec3(1.))) * .1;` : ''}
    vMist = clamp((-eye.z - mistAt.x) / (mistAt.y - mistAt.x), 0., 1.) * mistAt.z;
    vTint = min(c, vec3(2.));
    vec2 at = tex.xy; vTile = tex.z;
    #ifdef USE_MAP
      at = (mapTransform * vec3(uv, 1.)).xy;
    #endif
    float w = gl_Position.w; vWarp = vec3(at * w, w);
  }`
const FRAGMENT = (fog) => `
  uniform float opacity; uniform sampler2D page; uniform vec3 mist;
  #ifdef USE_MAP
    uniform sampler2D map;
  #endif
  varying vec3 vTint; varying vec3 vWarp; varying float vMist; flat varying float vTile;
  ${DITHER}
  void main(){
    if (opacity < .15) discard;
    float a = opacity < .9 ? .5 : 1.;
    vec2 at = vWarp.xy / vWarp.z; vec3 c = vTint; ${fog ? 'c = mix(c, mist, vMist);' : ''}
    #ifdef USE_MAP
      ivec2 size = textureSize(map, 0); vec4 t = texelFetch(map, ivec2(clamp(at, 0., .9999) * vec2(size)), 0);
      if (t.a < .5) discard;
      c *= toS(t.rgb / t.a);
    #else
      if (vTile > .5) { ivec2 o = ivec2(mod(vTile, 4.), floor(vTile / 4.)) * 64; c *= texelFetch(page, o + (ivec2(floor(at)) & 63), 0).r * 255. / 128.; }
    #endif
    gl_FragColor = vec4(cut15(c, 1.), a);
  }`

function patch(lit) {
  return function (shader) {
    note(this)
    if (!on) return
    Object.assign(shader.uniforms, share)
    shader.vertexShader = VERTEX(lit); shader.fragmentShader = FRAGMENT(this.fog)
  }
}
// Sprites and specks are plain rectangles to that hardware: cut to 15 bit, but never dithered.
function patchFlat(shader) {
  note(this)
  if (on) shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', 'if (gl_FragColor.a < .5) discard; gl_FragColor = vec4(cut15(toS(gl_FragColor.rgb), 0.), 1.);').replace('void main() {', DITHER + '\nvoid main() {')
}
for (const [M, f] of [[THREE.MeshLambertMaterial, patch(true)], [THREE.MeshBasicMaterial, patch(false)], [THREE.SpriteMaterial, patchFlat]]) {
  M.prototype.onBeforeCompile = f
  M.prototype.customProgramCacheKey = function () { return (on ? 'psx' : 'poly') + this.type + (this.fog ? 'f' : '') }
}
export function setPsx(next) {
  if (next === on) return
  on = next; share.psx.value = on ? 1 : 0; if (on) share.page.value ??= drawPage()
  // Dispose, not needsUpdate: three.js would pick up the shader it built last time, but with the other look's settings.
  for (const r of seen) { const m = r.deref(); if (m) m.dispose(); else seen.delete(r) }
}

// ---------------------------------------------------------------- textures
export const TILE = { none: 0, concrete: 1, plaster: 2, wood: 3, rubber: 4, metal: 5, cloth: 6, skin: 7, card: 8, hair: 9, block: 10, pad: 11, plain: 12 }

/** One 256 x 256 page of sixteen 64 x 64 pictures in 16 grays. 128 leaves the model's own color as it is. */
function drawPage() {
  const N = 64, data = new Uint8Array(256 * 256 * 4).fill(255)
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), hash = (x, y, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v) }
  // Soft noise that meets itself at the edges. fx and fy: how many blobs across and down.
  const noise = (x, y, fx, fy, k) => {
    const u = (x / N) * fx, v = (y / N) * fy, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), h = (m, n) => hash(m % fx, n % fy, k)
    return (h(i, j) * (1 - p) + h(i + 1, j) * p) * (1 - q) + (h(i, j + 1) * (1 - p) + h(i + 1, j + 1) * p) * q
  }
  const mix = (x, y, k) => noise(x, y, 4, 4, k) * 0.5 + noise(x, y, 9, 9, k + 1) * 0.3 + noise(x, y, 22, 22, k + 2) * 0.2
  const lines = (n) => Array.from({ length: n }, () => ({ x: rnd() * N, y: rnd() * N, l: 5 + rnd() * 22, d: rnd() < 0.5 ? 1 : -1, s: rnd() }))
  const scratches = lines(7), cracks = lines(3)
  const onLine = (x, y, l, lean) => { const dy = (y - l.y + N) % N; return dy < l.l && Math.abs(((x - l.x - l.d * dy * lean - Math.sin(dy * 0.7) * lean * 2 + N * 2) % N)) < 1 }
  const draw = {
    concrete: (x, y) => 128 + (mix(x, y, 1) - 0.5) * 92 + (hash(x, y, 3) - 0.5) * 22 - (cracks.some((l) => onLine(x, y, l, 0.6)) ? 34 : 0),
    plaster: (x, y) => 130 + (mix(x, y, 11) - 0.5) * 48 - noise(x, y, 7, 1, 12) * 14 + (hash(x, y, 13) - 0.5) * 10,
    wood: (x, y) => { const g = noise(x + noise(x, y, 3, 2, 21) * 9, y, 16, 2, 22), k = Math.hypot((x - 40) / 5, (y - 24) / 9); return 124 + (g - 0.5) * 74 + (Math.sin(x * 0.9 + noise(x, y, 4, 2, 23) * 7) > 0.75 ? -22 : 0) + (k < 1 ? -40 + k * 22 : 0) },
    rubber: (x, y) => 124 + (mix(x, y, 31) - 0.5) * 44 + (hash(x, y, 33) > 0.955 ? 92 : 0) + (x === 0 || y === 0 ? -30 : 0),
    metal: (x, y) => 122 + (noise(x, y, 14, 2, 41) - 0.5) * 56 + (mix(x, y, 42) - 0.5) * 34 + (scratches.some((l) => onLine(x, y, l, 0.15)) ? 46 : 0),
    cloth: (x, y) => 128 + ((x + y) % 2 ? 5 : -5) + (noise(x + y * 0.5, y, 5, 3, 51) - 0.5) * 62 + (noise(x, y, 3, 7, 52) - 0.5) * 26,
    skin: (x, y) => 129 + (noise(x, y, 16, 16, 61) - 0.5) * 18 + (hash(x, y, 63) - 0.5) * 14,
    card: (x, y) => 126 + (y % 4 === 0 ? -10 : 0) + (mix(x, y, 71) - 0.5) * 36 + (x > 27 && x < 37 ? 26 : 0) + (x === 27 || x === 37 ? -26 : 0),
    hair: (x, y) => 122 + (noise(x, y, 26, 2, 81) - 0.5) * 104 + (noise(x, y, 7, 2, 82) - 0.5) * 34,
    block: (x, y) => 124 + (mix(x, y, 91) - 0.5) * 60 + (hash(x, y, 93) - 0.5) * 34,
    pad: (x, y) => 130 + (mix(x, y, 101) - 0.5) * 34 + (x % 32 === 3 && y % 4 < 2 ? 54 : 0) + (x % 32 === 0 ? -44 : 0),
    plain: (x, y) => 128 + (mix(x, y, 111) - 0.5) * 34,
  }
  for (const [name, at] of Object.entries(draw)) {
    const t = TILE[name], ox = (t % 4) * N, oy = Math.floor(t / 4) * N
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      // 16 grays, each a color the 15 bit palette can hold.
      const v = Math.max(0, Math.min(248, Math.round(Math.max(56, Math.min(216, at(x, y))) / 10.667) * 10.667)), i = ((oy + y) * 256 + ox + x) * 4
      data[i] = data[i + 1] = data[i + 2] = Math.round(v / 8) * 8
    }
  }
  const t = new THREE.DataTexture(data, 256, 256); t.needsUpdate = true
  return t
}

const hsl = {}
/** What something of this color is probably made of. */
export function guess(color) {
  new THREE.Color(color).getHSL(hsl); const { h, s, l } = hsl
  if (['#c98d50', '#d49a5c', '#d9a05f', '#b87c40'].includes(color)) return 'card'
  if (s > 0.25 && h > 0.03 && h < 0.13 && l > 0.2 && l < 0.86) return 'wood'
  if (s < 0.3) return l > 0.8 ? 'plaster' : l < 0.27 ? 'rubber' : 'metal'
  return 'plain'
}
/** Lays a picture flat on every side of a shape, its grain along the longer way. m: texels per metre, which are always whole numbers. */
export function texture(g, kind, m = 48) {
  g.computeBoundingBox()
  const p = g.attributes.position, n = g.attributes.normal, tile = TILE[kind], size = g.boundingBox.getSize(new THREE.Vector3()).toArray(), out = new Float32Array(p.count * 3), off = Math.floor((size[0] * 97 + size[1] * 61 + size[2] * 37) * 13) % 64
  const { x: x0, y: y0, z: z0 } = g.boundingBox.min, pos = (i) => [p.getX(i) - x0, p.getY(i) - y0, p.getZ(i) - z0], idx = g.index
  for (let f = 0; f < (idx ? idx.count : p.count); f += 3) {
    const v = [0, 1, 2].map((k) => (idx ? idx.getX(f + k) : f + k)), N = [0, 1, 2].map((a) => Math.abs(v.reduce((q, i) => q + n.getComponent(i, a), 0)))
    const face = N[0] > N[1] && N[0] > N[2] ? 0 : N[1] > N[2] ? 1 : 2; let [a, b] = [[2, 1], [0, 2], [0, 1]][face]
    if (size[a] > size[b]) [a, b] = [b, a]
    for (const i of v) { const q = pos(i); out[i * 3] = Math.round(q[a] * m) + off; out[i * 3 + 1] = Math.round(q[b] * m) + off; out[i * 3 + 2] = tile }
  }
  g.setAttribute('tex', new THREE.BufferAttribute(out, 3))
  return g
}

// ---------------------------------------------------------------- shadows
/** The dark spot under a figure, all the shadow most games could afford. */
export class Blob {
  constructor(scene) {
    this.scene = scene
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.5, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    this.mesh.renderOrder = -1; scene.add(this.mesh)
  }
  under(rig, y = 0.034) {
    const show = on && rig?.group.parent && rig.group.visible; this.mesh.visible = !!show; if (!show) return
    const b = new THREE.Box3(); rig.group.updateMatrixWorld(); for (const p of rig.points()) b.expandByPoint(rig.group.localToWorld(p))
    this.mesh.position.set((b.min.x + b.max.x) / 2, y, (b.min.z + b.max.z) / 2); this.mesh.scale.set((b.max.x - b.min.x) / 2 + 0.06, 1, (b.max.z - b.min.z) / 2 + 0.06)
  }
}
