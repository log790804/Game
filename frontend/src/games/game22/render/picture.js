// 一張圖：先在 2D 畫布上把背景和道具疊好，再由著色器加上燈光、霧、熄燈、馬賽克、左右顛倒與開場。
import { GLSL } from '@/shared/pixel/stage'
import { PROPS } from '../data/props'
import { boxOf, PH, PW } from '../puzzle'

const INK = 'rgba(14, 6, 38, 0.5)'

// 道具影子要用的整張剪影，只做一次
export function createPainter(atlas) {
  let shade = null
  const silhouette = () => {
    const c = document.createElement('canvas')
    c.width = atlas.width
    c.height = atlas.height
    const g = c.getContext('2d')
    g.drawImage(atlas, 0, 0)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = INK
    g.fillRect(0, 0, c.width, c.height)
    return c
  }
  function put(g, img, slot, s, ox = 0, oy = 0) {
    const f = PROPS[s.p].f[s.c][s.v]
    const [x, y, w, h] = boxOf(slot, s)
    if (!s.flip) { g.drawImage(img, f[0], f[1], w, h, x + ox, y + oy, w, h); return }
    g.save()
    g.translate(x + ox + w, y + oy)
    g.scale(-1, 1)
    g.drawImage(img, f[0], f[1], w, h, 0, 0, w, h)
    g.restore()
  }
  return function paint(canvas, bg, list) {
    shade ??= silhouette()
    const g = canvas.getContext('2d')
    g.imageSmoothingEnabled = false
    g.drawImage(bg, 0, 0)
    for (const { slot, s } of list) {
      if (!s) continue
      if (slot.kind === 'wall') put(g, shade, slot, s, 3, 3)
      if (slot.kind === 'shelf' || slot.kind === 'floor') {
        const [x, , w] = boxOf(slot, s)
        g.fillStyle = INK
        g.fillRect(x + 1, slot.y - 1, w - 1, 2)
        g.fillRect(x + 4, slot.y + 1, w - 6, 1)
      }
      put(g, atlas, slot, s)
    }
  }
}

const FRAG = `varying vec2 v; uniform sampler2D map, fogMap; uniform float t, open, dark, mosaic, turn, fog, grey, win, lens, fade; uniform vec2 cur; uniform vec3 hint, team; ${GLSL}
  const vec2 S = vec2(${PW}., ${PH}.);
  vec3 cover(vec2 q){ vec2 k = mod(q + vec2(0., t*6.), 32.) - 16.; float d = abs(k.x) + abs(k.y); vec2 c = floor((q + vec2(0., t*6.))/32.);
    vec3 a = mix(vec3(.13,.08,.27), team*.34, .45); vec3 b = a*1.35; vec3 r = d < 13. ? b : a; if (abs(d - 13.) < 1.) r = a*1.9;
    vec2 z = k; bool q1 = (abs(length(z - vec2(0., -3.)) - 4.5) < 1.3 && !(z.x < -1. && z.y > -3.)) || (abs(z.x) < 1.2 && z.y > 0. && z.y < 4.) || length(z - vec2(0., 7.)) < 1.6;
    if (q1 && mod(c.x + c.y, 2.) < 1.) r = team*.85; return r; }
  void main(){ vec2 q = floor(vec2(v.x, 1. - v.y)*S) + .5; vec2 p = q;
    float side = cos(turn*3.14159); if (turn > .001) { p.x = (q.x - S.x*.5)/(abs(side) < .04 ? .04 : side) + S.x*.5; if (p.x < 0. || p.x > S.x) { gl_FragColor = vec4(.05,.03,.12,1.); return; } p.x = floor(p.x) + .5; }
    vec2 s = p; if (mosaic > .01) { float b = floor(1. + 6.*mosaic + .5); s = (floor(p/b) + .5)*b; }
    vec3 c = texture2D(map, vec2(s.x, S.y - s.y)/S).rgb;
    c *= 1. + .05*sin(t*1.7 + s.x*.01) + .03*sin(t*7.3 + s.x*.03);
    for (int i = 0; i < 10; i++){ float f = float(i); vec2 m = vec2(mod(hash(vec2(f, 1.))*S.x + t*(5. + 6.*hash(vec2(f, 2.))) + sin(t*.7 + f)*9., S.x), mod(hash(vec2(f, 3.))*S.y - t*(3. + 5.*hash(vec2(f, 4.))), S.y));
      vec2 d = abs(p - floor(m)); if (max(d.x, d.y) < (mod(f, 3.) < 1. ? 1.1 : .6)) c += vec3(.5,.42,.25)*(.5 + .5*sin(t*2. + f*2.)); }
    if (hint.z > 0.) { float d = length(p - hint.xy); float a = atan(p.y - hint.y, p.x - hint.x); c *= d < hint.z ? 1.16 : .6; if (abs(d - hint.z) < 1.6 && mod(floor(a*7.64 + t*5.), 3.) < 2.) c = vec3(1.,.95,.62); else if (abs(d - hint.z) < 3.) c = c*.35 + vec3(.3,.2,.02); }
    if (dark > 0.) { float d = length((p - cur)*vec2(1., 1.06)); float r = lens + 1.5*sin(t*11.); float l = ditherStep(1. - smoothstep(r*.72, r, d), 4.); vec3 n = c*.045 + vec3(.012,.008,.035); c = mix(c, mix(n, c*vec3(1.12,1.05,.9), l), dark); }
    if (fog > 0.) { float f = texture2D(fogMap, vec2(p.x, p.y)/S).r; float n = fbm(p*.028 + vec2(t*.22, t*.05)); f = clamp(f*1.75 - (1. - f)*n*1.3, 0., 1.)*min(1., fog*3.); f = ditherStep(f, 5.);
      vec3 w = mix(vec3(.50,.54,.74), vec3(.88,.92,1.), floor(n*7. + bayer(gl_FragCoord.xy)*.7)/5.); c = mix(c, w, f*.985); }
    if (grey > 0.) { float g = dot(c, vec3(.3,.55,.15)); c = mix(c, vec3(g)*vec3(.52,.5,.66), grey*.8); }
    if (win > 0.) { float w = fract((q.x + q.y*.6)/(S.x*.55) - t*.8); c += team*.5*win*step(.93, w); c *= 1. + .12*win; }
    if (open < 1.) { vec2 b = floor(q/8.); float k = (b.x/60. + b.y/28.)*.36 + hash(b)*.24; float o = open*1.12 - .06; if (k > o) c = cover(q); else if (k > o - .05 && open > 0.) c = mix(vec3(1.), team, .35); }
    c *= fade;
    gl_FragColor = vec4(c, 1.); }`

export function createPicture(stage, team) {
  const { THREE } = stage
  const canvas = document.createElement('canvas')
  canvas.width = PW
  canvas.height = PH
  const map = stage.prepare(new THREE.CanvasTexture(canvas))
  const u = {
    map: { value: map }, fogMap: { value: null }, t: { value: 0 }, open: { value: 0 }, dark: { value: 0 }, mosaic: { value: 0 }, turn: { value: 0 }, fog: { value: 0 }, grey: { value: 0 }, win: { value: 0 }, lens: { value: 54 }, fade: { value: 1 },
    cur: { value: new THREE.Vector2() }, hint: { value: new THREE.Vector3() }, team: { value: new THREE.Color().setStyle(team, THREE.LinearSRGBColorSpace) }
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PW / stage.ppm, PH / stage.ppm), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: FRAG }))
  mesh.renderOrder = 5
  mesh.frustumCulled = false
  stage.scene.add(mesh)
  return { canvas, map, u, mesh, key: null }
}
