// 像素圖：可翻面、閃白、染色，並以法線圖接受舞台的即時光源。
import { GLSL } from './stage'

const VERT = `uniform vec4 rect; uniform vec2 atlas, origin, scale; uniform float flip, rot, ppm; varying vec2 v, w;
  void main(){ vec2 p = vec2(origin.x + (position.x+.5)*rect.z, origin.y - (.5-position.y)*rect.w);
    p *= scale; p.x *= flip; float s = sin(rot), k = cos(rot); p = vec2(p.x*k - p.y*s, p.x*s + p.y*k);
    vec4 m = modelMatrix*vec4(0.,0.,0.,1.); m.xy = floor(m.xy*ppm + .5)/ppm + p/ppm; w = m.xy;
    v = (rect.xy + vec2(position.x+.5, .5-position.y)*rect.zw)/atlas; v.y = 1. - v.y;
    gl_Position = projectionMatrix*viewMatrix*m; }`
const FRAG = `varying vec2 v, w; uniform sampler2D map, nmap; uniform vec4 flash; uniform vec3 mul; uniform float alpha, flip, lit; uniform vec4 edge;
  uniform vec4 lightPos[8]; uniform vec3 lightCol[8]; uniform vec3 ambient; ${GLSL}
  void main(){ vec4 t = texture2D(map, v); if (t.a < .5) discard;
    vec3 c = t.rgb*mul;
    if (lit > 0.) { vec3 n = texture2D(nmap, v).xyz*2. - 1.; n.x *= flip; vec3 sum = vec3(0.);
      for (int i = 0; i < 8; i++){ vec2 d = lightPos[i].xy - w; float a = max(0., 1. - length(d)/lightPos[i].z); vec3 l = normalize(vec3(d, .45)); sum += lightCol[i]*a*a*(.25 + 1.1*max(0., dot(n, l))); }
      float q = max(sum.r, max(sum.g, sum.b)); if (q > .001) sum *= (floor(min(q, 1.6)*5. + bayer(gl_FragCoord.xy)*.35 + .5)/5.)/q;
      c = c*(ambient + sum*1.25) + sum*.16; }
    if (edge.a > 0. && max(t.r, max(t.g, t.b)) < .17) c = mix(c, edge.rgb, edge.a);
    gl_FragColor = vec4(mix(c, flash.rgb, flash.a), alpha > .99 ? 1. : step(.5 - alpha, bayer(gl_FragCoord.xy) + .0001)); }`

export function createSpriteKit(stage) {
  const { THREE, scene } = stage
  const plane = new THREE.PlaneGeometry(1, 1)
  const color = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)

  // sheet = { map, normal, w, h, anims }；單張圖用 image()
  function sprite(sheet, { z = 0, lit = !!sheet.normal } = {}) {
    const u = {
      map: { value: sheet.map }, nmap: { value: sheet.normal ?? null }, atlas: { value: new THREE.Vector2(sheet.w, sheet.h) }, rect: { value: new THREE.Vector4(0, 0, sheet.w, sheet.h) },
      origin: { value: new THREE.Vector2(-sheet.w / 2, sheet.h / 2) }, scale: { value: new THREE.Vector2(1, 1) }, flip: { value: 1 }, rot: { value: 0 }, ppm: { value: stage.ppm },
      flash: { value: new THREE.Vector4(1, 1, 1, 0) }, mul: { value: new THREE.Vector3(1, 1, 1) }, alpha: { value: 1 }, lit: { value: lit ? 1 : 0 }, edge: { value: new THREE.Vector4(0, 0, 0, 0) }, ...stage.uniforms
    }
    const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))
    mesh.frustumCulled = false
    mesh.renderOrder = z
    scene.add(mesh)
    const api = {
      mesh, u, name: '', index: 0,
      at(x, y) { mesh.position.set(x, y, 0); return api },
      show(v) { mesh.visible = v; return api },
      frame(name, i = 0) {
        const list = sheet.anims[name]
        const f = list[((i % list.length) + list.length) % list.length]
        api.name = name
        api.index = i
        u.rect.value.set(f[0], f[1], f[2], f[3])
        u.origin.value.set(f[4], f[5])
        return api
      },
      count: (name) => sheet.anims[name]?.length ?? 0,
      flash(c, a) { const k = color(c); u.flash.value.set(k.r, k.g, k.b, a); return api },
      edge(c, a) { const k = color(c); u.edge.value.set(k.r, k.g, k.b, a); return api },
      copy(o) { for (const k of ['rect', 'origin', 'scale']) u[k].value.copy(o.u[k].value); u.flip.value = o.u.flip.value; u.rot.value = o.u.rot.value; mesh.position.copy(o.mesh.position); return api }
    }
    return api
  }
  // 載入圖集：base.png、base-n.png（法線）與 JSON
  // flat：不下載法線圖，改用一格朝向鏡頭的法線，光源照樣有亮度，只少了立體明暗
  let level
  const flatNormal = () => { level ??= stage.prepare(new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1)); level.needsUpdate = true; return level }
  const sheet = (url, data, { flat = false } = {}) => ({ ...data, map: stage.texture(url), normal: flat ? flatNormal() : stage.texture(url.replace('.png', '-n.png')) })
  const image = (url, w, h, { normal = false, ...o } = {}) => sprite({ map: stage.texture(url), normal: normal ? stage.texture(url.replace('.png', '-n.png')) : null, w, h, anims: {} }, o)
  return { sprite, sheet, image }
}
