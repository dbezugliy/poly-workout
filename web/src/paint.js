// Backgrounds for the 2D theme. The gym is painted once for every camera angle and then kept as a still picture, like the
// painted boards behind a cel: washed-out color with a little pigment in it, and a loose brown pen line.
import * as THREE from 'three'

export class Painter {
  constructor(gl) {
    this.gl = gl; this.normals = new THREE.MeshNormalMaterial({ flatShading: true, side: THREE.DoubleSide })
    const rt = (o) => new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 0, ...o })
    this.color = rt({ type: THREE.HalfFloatType }); this.shape = rt({ type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) })
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene()
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, transparent: true, blending: THREE.NoBlending,
      uniforms: { map: { value: this.color.texture }, nrm: { value: this.shape.texture }, dep: { value: this.shape.depthTexture }, px: { value: new THREE.Vector2() }, near: { value: 0.05 }, far: { value: 40 }, dark: { value: 0 }, fore: { value: 0 }, pen: { value: 1.4 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map, nrm, dep; uniform vec2 px; uniform float near, far, dark, fore, pen; varying vec2 v;
        float rnd(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
        float noise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + 1.), f.x), f.y); }
        float deep(vec2 u){ float d = texture2D(dep, u).r; return near * far / (far - d * (far - near)); }
        void main(){
          vec2 at = v / px;
          // the hand shakes a little
          vec2 u = v + (vec2(noise(at * .045), noise(at * .045 + 40.)) - .5) * px * 2.6;
          vec4 raw = texture2D(map, u); float d = deep(u); vec3 n = texture2D(nrm, u).xyz;
          float edge = 0., out1 = 0.;
          for (int i = 0; i < 4; i++) {
            float a = float(i) * 1.5708 + .4; vec2 o = u + vec2(cos(a), sin(a)) * px * pen;
            float e = deep(o); edge = max(edge, smoothstep(.035, .09, abs(e - d) / min(e, d)) * step(d, e + .001)); edge = max(edge, smoothstep(.35, .7, length(texture2D(nrm, o).xyz - n)) * .8);
            out1 = max(out1, texture2D(map, o).a);
          }
          vec3 c = pow(clamp(raw.rgb / max(raw.a, .001), 0., 1.), vec3(.4545));
          float l = dot(c, vec3(.3, .59, .11));
          float wash = noise(at * .012) * .5 + noise(at * .05) * .3 + noise(at * .4) * .2;
          float step1 = (floor(l * 5.5 + (wash - .5) * .7) + .5) / 5.5;       // light comes in a few flat steps, with ragged edges
          c *= mix(1., clamp(step1 / max(l, .02), .75, 1.3), .7);
          c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .68);
          c = mix(c, vec3(.925, .865, .73), .2 + .24 * smoothstep(1.5, 9., d));  // sun-bleached, more so in the distance
          c *= .95 + (wash - .5) * .16; c += (rnd(at) - .5) * .02;
          float dry = .5 + .5 * noise(at * vec2(.11, .13) + 9.);
          c = mix(c, vec3(.2, .15, .16), edge * dry * (1. - .55 * smoothstep(3., 9., d)));
          c = mix(c, c * vec3(.36, .42, .66) + vec3(.015, .02, .05), dark);
          float alpha = 1.;
          if (fore > .5) { alpha = max(step(.5, raw.a), step(.5, out1)); if (raw.a < .5) c = vec3(.16, .12, .13); }
          gl_FragColor = vec4(c * alpha, alpha);
        }`,
    }))
    this.scene.add(this.quad)
  }
  /** Paints what cam sees. split: how far away the lifter is. Returns the picture behind and the one in front of them. */
  paint(room, scene, cam, W, H, split, dark, front) {
    const { gl } = this, u = this.quad.material.uniforms, was = { bg: scene.background, over: scene.overrideMaterial, planes: gl.clippingPlanes }
    gl.setPixelRatio(1); gl.setSize(W, H, false); this.color.setSize(W, H); this.shape.setSize(W, H)
    u.px.value.set(1 / W, 1 / H); u.near.value = cam.near; u.far.value = cam.far; u.dark.value = dark ? 1 : 0; u.pen.value = Math.max(1, H / 900)
    const others = scene.children.filter((o) => o !== room.root && !o.isLight && o.visible); others.forEach((o) => (o.visible = false))
    const air = room.air.group.visible, seen = new Map([...room.set, ...room.props].map((o) => [o, o.visible])); room.air.group.visible = false
    const show = (list, on) => list.forEach((o) => (o.visible = on && seen.get(o)))
    const way = cam.getWorldDirection(new THREE.Vector3()), edge = cam.position.clone().addScaledVector(way, split), cut = (s) => new THREE.Plane().setFromNormalAndCoplanarPoint(way.clone().multiplyScalar(s), edge)
    scene.background = null; gl.setClearColor('#c9b48e', 1)
    const pass = (target, over, passes) => { gl.setRenderTarget(target); gl.clear(); scene.overrideMaterial = over; gl.autoClear = false; for (const [set, props, planes] of passes) { show(room.set, set); show(room.props, props); gl.clippingPlanes = planes; gl.render(scene, cam) } gl.autoClear = true }
    const shot = (passes, fore) => {
      gl.setClearColor('#c9b48e', fore ? 0 : 1); pass(this.color, null, passes); gl.setClearColor('#000000', 0); pass(this.shape, this.normals, passes)
      gl.clippingPlanes = []; u.fore.value = fore ? 1 : 0; gl.setRenderTarget(null); gl.render(this.scene, this.cam)
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(gl.domElement, 0, 0); return c
    }
    const back = shot([[true, false, []], [false, true, [cut(1)]]], false), fore = front ? shot([[false, true, [cut(-1)]]], true) : null
    seen.forEach((on, o) => (o.visible = on)); room.air.group.visible = air; others.forEach((o) => (o.visible = true))
    scene.background = was.bg; scene.overrideMaterial = was.over; gl.clippingPlanes = was.planes; gl.setClearColor(0, 1)
    return { back, fore }
  }
}
