// 左右分割的追車畫面（手機單人時只有一個全寬畫面）：3D 場景先畫到低解析畫布，描上 1 像素外框後以整數倍放大。
import { keyFor } from '@/shared/arcade/solo'
import { openRenderer } from '@/shared/gl/screen'
import { createWorld } from './world.js'
import { createAtlas } from './sprites.js'
import { createHud } from './hud.js'
import { KARTS, TIERS, ITEM_COLORS } from './look.js'
import { assetUrl } from '@/utils/assetUrl'
import { programsReady } from '@/shared/pixel/stage'
import { isTouch } from '@/shared/touch/device'
import { place, inGap } from '../track.js'
import { ITEMS, RULES } from '../sim.js'
import atlasData from './atlas.json'
import fxData from './fx.json'

const NEAR = 0.4
const FAR = 700
const MAX = 1600
const R = (a, b) => a + Math.random() * (b - a)
const lerp = (a, b, t) => a + (b - a) * t
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const FIRE = ['#fffbe0', '#ffd45a', '#ff7a2a', '#c22a3a']
// 手機橫放時畫面很寬，垂直視角要收窄，兩側才不會拉長變形
const WIDE = 11
const DUST = ['#a89ac8', '#7d6ea0', '#564a78']

export function createScene(THREE, canvas, { calm = false, sim: first }) {
  const renderer = openRenderer(THREE, canvas)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.autoClear = false
  const color = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
  const scene = new THREE.Scene()

  // ---- 圖檔 ----
  const loads = []
  const loader = new THREE.TextureLoader()
  const load2 = (name, o = {}) => {
    let t
    loads.push(new Promise((ok, bad) => { t = loader.load(assetUrl(`/assets/G04/pixel/${name}.png`), ok, undefined, () => bad(new Error(`圖片載入失敗：${name}`))) }))
    return Object.assign(t, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace, ...o })
  }
  const tile = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.NearestMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 }
  const far = { wrapS: THREE.MirroredRepeatWrapping }
  const tex = { road: load2('road', tile), grassA: load2('grassA', tile), grassB: load2('grassB', tile), grassC: load2('grassC', tile), wall: load2('wall', tile), sky: load2('sky', far), mid: load2('mid', far) }
  tex.sky.repeat.x = 4
  tex.mid.repeat.x = 5
  const atlasTex = load2('atlas')
  const atlas = createAtlas(THREE, atlasTex, atlasData)
  const actors = atlas.batch(320)
  scene.add(actors.mesh)
  const fxTex = load2('fx')
  const fxAtlas = createAtlas(THREE, fxTex, fxData)
  const fxBatch = fxAtlas.batch(420)
  fxBatch.mesh.renderOrder = 3
  scene.add(fxBatch.mesh)
  let panes = first.solo ? 1 : 2
  let narrow = panes === 1 ? WIDE : 0
  let shape = null // 上次的畫布尺寸，切換單人與雙人時重算
  const hud = createHud(panes)
  const seats = [0, 1].map(() => ({ cam: new THREE.PerspectiveCamera(62, 0.89, NEAR, FAR), yaw: 0, x: 0, y: 0, z: 0, fov: 62, shake: 0, flash: 0, split: 0, kick: 0, dip: 0, lift: 0, fresh: true, tint: [1, 1, 1] }))
  let cams = seats.slice(0, panes)

  // ---- 後製：外框、抖色、整數倍放大 ----
  const target = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  const glow = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }))
  const hudTex = new THREE.CanvasTexture(hud.canvas)
  Object.assign(hudTex, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace, premultiplyAlpha: false })
  const post = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { map: { value: target.texture }, depth: { value: target.depthTexture }, hud: { value: hudTex }, glow: { value: glow[1].texture }, size: { value: new THREE.Vector2(4, 4) }, flashA: { value: new THREE.Vector4() }, flashB: { value: new THREE.Vector4() }, split: { value: new THREE.Vector2() }, panes: { value: panes } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D map, depth, hud, glow; uniform vec2 size, split; uniform float panes; uniform vec4 flashA, flashB;
      float bayer(vec2 p){ vec2 q = floor(mod(p, 4.)); float a = mod(q.x,2.), b = mod(q.y,2.), c = floor(q.x/2.), d = floor(q.y/2.); return (mod(c+d,2.)*2.+d)/16. + (mod(a+b,2.)*2.+b)/4. - .47; }
      float D(vec2 p){ return 1. - texture2D(depth, (p + .5)/size).x; }
      void main(){
        vec2 p = floor(v*size); float right = step(1.5, panes)*step(.5, v.x);
        float s = mix(split.x, split.y, right);
        vec3 c = texture2D(map, (p + .5)/size).rgb;
        if (s > .5) { c.r = texture2D(map, (p + vec2(floor(s), 0.) + .5)/size).r; c.b = texture2D(map, (p - vec2(floor(s), 0.) + .5)/size).b; }
        // 平面在深度緩衝上是線性的，所以二次差分只會在輪廓處變大
        float d = D(p), l = D(p + vec2(-1,0)), r = D(p + vec2(1,0)), u = D(p + vec2(0,1)), b = D(p + vec2(0,-1));
        float near = max(max(l, r), max(u, b));
        float bend = max(l + r - 2.*d, u + b - 2.*d);
        float on = step(.16, bend/near)*smoothstep(${(NEAR / 75).toFixed(5)}, ${(NEAR / 34).toFixed(5)}, near);
        c = mix(c, vec3(.07,.04,.14), on*.88);
        // 光暈與暗角
        c = 1. - (1. - c)*(1. - texture2D(glow, v).rgb*.62);
        vec2 q = vec2(fract(v.x*panes) - .5, v.y - .5); c *= 1. - .42*smoothstep(.16, .6, dot(q, q)*1.5);
        c = floor(c*28. + bayer(p)*.9 + .5)/28.;
        vec4 f = mix(flashA, flashB, right); c = mix(c, f.rgb, f.a);
        vec4 h = texture2D(hud, v); c = mix(c, h.rgb, h.a);
        gl_FragColor = vec4(c, 1.); }`
  })
  const blur = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { map: { value: null }, dir: { value: new THREE.Vector2() }, cut: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D map; uniform vec2 dir; uniform float cut;
      void main(){ vec3 c = vec3(0.); float w = 0.;
        for (int i = -5; i <= 5; i++){ float k = exp(-float(i*i)*.09); vec3 s = texture2D(map, v + dir*float(i)).rgb;
          if (cut > 0.) { float m = max(s.r, max(s.g, s.b)), l = min(s.r, min(s.g, s.b)); s *= smoothstep(cut, 1., m)*(.35 + .65*(m - l)); }
          c += s*k; w += k; }
        gl_FragColor = vec4(c/w, 1.); }`
  })
  const quadGeo = new THREE.PlaneGeometry(2, 2)
  const quad = new THREE.Mesh(quadGeo, post)
  quad.frustumCulled = false
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  // ---- 粒子：方形像素點，依距離縮放 ----
  const pGeo = new THREE.BufferGeometry()
  const pPos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const pCol = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage)
  pGeo.setAttribute('position', pPos)
  pGeo.setAttribute('col', pCol)
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { k: { value: 1 }, top: { value: 14 } },
    vertexShader: 'attribute vec4 col; varying vec4 c; uniform float k, top; void main(){ vec4 m = modelViewMatrix*vec4(position,1.); c = col; gl_PointSize = clamp(floor(abs(col.a)*k/-m.z + .5), 1., col.a < 0. ? top*2.2 : top); gl_Position = projectionMatrix*m; }',
    fragmentShader: 'varying vec4 c; void main(){ if (c.a < 0. && length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(c.rgb, 1.); }'
  })
  const points = new THREE.Points(pGeo, pMat)
  points.frustumCulled = false
  points.renderOrder = 5
  scene.add(points)
  const parts = []
  const shades = new Map()
  const rgb = (c) => { if (!shades.has(c)) { const q = color(c); shades.set(c, [q.r, q.g, q.b]) } return shades.get(c) }
  // ramp：由亮到暗，隨壽命變色；round 為煙塵
  const emit = (x, y, z, vx, vy, vz, life, size, ramp, { g = 0, drag = 0, round = false, grow = 0 } = {}) => {
    if (parts.length >= MAX) parts.splice(0, 40)
    parts.push({ x, y, z, vx, vy, vz, life, max: life, size, ramp: ramp.map(rgb), g, drag, round, grow })
  }
  const burst = (x, y, z, n, speed, ramp, o = {}) => {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * 6.283
      const e = R(0.1, 1.2)
      const s = speed * R(0.4, 1)
      emit(x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, R(0.3, 0.7) * (o.life ?? 1), R(0.14, 0.3) * (o.size ?? 1), ramp, { g: 18, ...o })
    }
  }

  // ---- 衝擊環、命中星、蠶絲、胎痕 ----
  const ringGeo = new THREE.RingGeometry(0.86, 1, 24)
  const starShape = new THREE.Shape(Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 0.42 : 1; const a = i / 16 * 6.283; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r) }))
  const starGeo = new THREE.ShapeGeometry(starShape)
  const pops = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return { m, t: 9, life: 1, r: 1 } })
  let popAt = 0
  const pop = (geo, x, y, z, r, c, life, lay = false) => {
    const p = pops[popAt = (popAt + 1) % pops.length]
    Object.assign(p, { t: 0, life, r, lay, spin: R(0, 6), star: geo === starGeo })
    p.m.geometry = geo
    p.m.material.color.copy(color(c))
    p.m.position.set(x, y, z)
    p.m.visible = true
  }
  const ring = (x, y, z, r, c, life = 0.35, lay = true) => pop(ringGeo, x, y, z, r, c, life, lay)
  const star = (x, y, z, r, c, life = 0.16) => pop(starGeo, x, y, z, r, c, life)

  // ---- 逐格特效：爆炸、震波、法陣、光柱。tie 為跟著移動的車輛編號 ----
  const sheets = []
  const play = (name, x, y, z, o = {}) => {
    if (sheets.length > 150) sheets.shift()
    sheets.push({ name, x, y, z, t: 0, life: 0.5, size: 1, grow: 0, tint: null, roll: 0, turn: 0, kind: -1, near: 1.6, tie: -1, back: 0, vx: 0, vy: 0, vz: 0, ...o })
  }
  const ground = (e, name, size, c, life, o = {}) => play(name, e.x, e.y + 0.12, e.z, { size, tint: c && rgb(c), life, kind: 1, near: 0.5, ...o })
  const puffs = (e, count, speed, c = '#c8bce0', size = 1.2) => { for (let i = 0; i < count; i += 1) { const a = (i / count) * 6.283 + R(-0.2, 0.2); play('puff', e.x + Math.cos(a), e.y + 0.5, e.z + Math.sin(a), { vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, vy: 0.6, life: R(0.4, 0.6), size: size * R(0.8, 1.2), tint: rgb(c), near: 0.4 }) } }
  const sparkle = (e, count, speed, colors) => { for (let i = 0; i < count; i += 1) { const a = R(0, 6.283); play('twinkle', e.x, e.y + R(0.5, 1.5), e.z, { vx: Math.cos(a) * speed * R(0.4, 1), vz: Math.sin(a) * speed * R(0.4, 1), vy: R(1, 5), life: R(0.4, 0.8), size: R(0.8, 1.6), tint: rgb(colors[i % colors.length]) }) } }
  const RAINBOW = ['#ff8a8a', '#ffe27a', '#8affc0', '#8ac8ff', '#e8a0ff']

  const silk = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: color('#f4fbff'), fog: false }))
  silk.visible = false
  scene.add(silk)

  const SK = 500
  const skGeo = new THREE.BufferGeometry()
  const skPos = new THREE.BufferAttribute(new Float32Array(SK * 12), 3).setUsage(THREE.DynamicDrawUsage)
  skGeo.setAttribute('position', skPos)
  skGeo.setIndex(Array.from({ length: SK }, (_, i) => [0, 1, 2, 1, 3, 2].map((q) => i * 4 + q)).flat())
  const skids = new THREE.Mesh(skGeo, new THREE.MeshBasicMaterial({ color: color('#2a2038'), transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  skids.frustumCulled = false
  scene.add(skids)
  let skAt = 0
  const lastSkid = new Map()
  function skid(key, x, y, z, a) {
    const nx = -Math.sin(a) * 0.17
    const nz = Math.cos(a) * 0.17
    const now = [x - nx, y, z - nz, x + nx, y, z + nz]
    const old = lastSkid.get(key)
    if (old && Math.hypot(old[0] - now[0], old[2] - now[2]) < 0.4) return
    if (old && Math.hypot(old[0] - now[0], old[2] - now[2]) < 3) { skPos.array.set([...old, ...now], skAt * 12); skAt = (skAt + 1) % SK; skPos.needsUpdate = true }
    lastSkid.set(key, now)
  }

  // ---- 車輛的影子與護盾；車身本身是立牌 ----
  const discGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2)
  const ballGeo = new THREE.IcosahedronGeometry(1, 2)
  const shadowMat = new THREE.MeshBasicMaterial({ color: color('#0c0618'), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
  const bubbleMat = new THREE.MeshBasicMaterial({ color: color('#8af0ff'), transparent: true, opacity: 0.3, depthWrite: false, fog: false })
  const karts = KARTS.map(() => {
    const shadow = new THREE.Mesh(discGeo, shadowMat)
    const bubble = new THREE.Mesh(ballGeo, bubbleMat)
    shadow.renderOrder = 1
    bubble.renderOrder = 4
    scene.add(shadow, bubble)
    return { shadow, bubble, tail: [], view: { x: 0, y: 0, z: 0, a: 0, yaw: 0, spin: 0, squash: 0, roll: 0, flip: 0, bite: 0, wing: 0, tumble: 0, puffed: 0, past: [] } }
  })

  let world = null
  let gone = false
  function load(sim) {
    if (world?.track !== sim.track) {
      if (world) { scene.remove(world.group); world.dispose() }
      world = createWorld(THREE, { tex, atlas, color }, sim.track)
      world.track = sim.track
      scene.add(world.group)
      const f = color(world.theme.fog)
      scene.fog = new THREE.Fog(f, 45, 230)
      for (const { uniforms } of [atlas, fxAtlas]) {
        uniforms.fogColor.value.copy(f)
        uniforms.fogNear.value = 45
        uniforms.fogFar.value = 230
      }
      renderer.setClearColor(f)
    }
    parts.length = sheets.length = 0
    skPos.array.fill(0)
    skPos.needsUpdate = true
    lastSkid.clear()
    hud.reset()
    const n = sim.solo ? 1 : 2
    if (n !== panes) {
      panes = n
      narrow = n === 1 ? WIDE : 0
      cams = seats.slice(0, n)
      hud.setPanes(n)
      post.uniforms.panes.value = n
      if (shape) api.resize(...shape)
    }
    cams.forEach((c) => { c.fresh = true; c.shake = c.flash = c.split = 0 })
    karts.forEach((k) => { Object.assign(k.view, { flip: 0, spin: 0, squash: 0, wing: 0, tumble: 0, past: [] }) })
  }

  const shake = (i, k) => { if (cams[i] && !calm) cams[i].shake = Math.min(1, cams[i].shake + k) }
  const flash = (i, k, c) => { if (cams[i] && !calm) { cams[i].flash = k; cams[i].tint = rgb(c) } }

  // ---- 事件特效 ----
  const FX = {
    boost(e) {
      const c = { mini1: TIERS[1], mini2: TIERS[2], mini3: TIERS[3], draft: '#b8f0ff', trick: '#5affa8', recover: '#5affa8', dodge: '#8af0ff' }[e.kind] ?? '#ffd45a'
      ring(e.x, e.y + 0.6, e.z, 3, c, 0.3, false)
      burst(e.x, e.y + 0.4, e.z, 16, 9, ['#ffffff', c, c, '#4a2a6a'])
      ground(e, 'ring', 0.8, c, 0.3)
      if (e.kind === 'mushroom' || e.kind === 'mini3') { play('boom', e.x, e.y + 0.7, e.z, { life: 0.42, size: 0.62, near: -0.6, tie: e.id, back: 1.3 }); if (!calm && cams[e.id]) cams[e.id].kick = 1 }
      if (!calm && cams[e.id]) cams[e.id].split = 2
      const t = { mini1: '甩尾加速', mini2: '強力甩尾', mini3: '極限甩尾！', draft: '氣流加速', trick: '特技加速！', landing: '完美落地', launch: '完美起跑！', recover: '快速回正！', dodge: '完美閃避！' }[e.kind]
      if (t) hud.say(e.id, t, c, { size: ['mini3', 'launch', 'recover'].includes(e.kind) ? 22 : e.kind === 'dodge' ? 28 : 15 })
      karts[e.id].view.squash = 0.3
    },
    tier(e) { burst(e.x, e.y + 0.3, e.z, 12, 7, ['#ffffff', TIERS[e.tier], TIERS[e.tier], '#3a2060']); star(e.x, e.y + 0.4, e.z, 1.2, TIERS[e.tier], 0.12) },
    hop(e) { karts[e.id].view.squash = -0.2 },
    land(e) {
      const v = karts[e.id].view
      v.squash = 0.25 + e.k * (e.big ? 0.6 : 0.35)
      if (!e.ramped) { puffs(e, 5, 3, '#c8bce0', 0.7); return }
      ground(e, 'ring', e.big ? 1.5 : 0.9, '#fff4e0', 0.45)
      puffs(e, e.big ? 14 : 8, e.big ? 9 : 6)
      if (e.big) { play('spark', e.x, e.y + 0.6, e.z, { life: 0.22, size: 1.3, tint: rgb('#ffe27a') }); burst(e.x, e.y + 0.3, e.z, 26, 12, FIRE) }
      shake(e.id, e.big ? 0.75 : 0.35)
      if (cams[e.id]) cams[e.id].dip = e.big ? 1 : 0.5
    },
    ramp(e) {
      play('boom', e.x, e.y + 0.6, e.z, { life: 0.42, size: e.big ? 0.85 : 0.6, near: -0.8, tie: e.id, back: 1.6 })
      puffs(e, 7, 6)
      burst(e.x, e.y, e.z, 20, 10, FIRE)
      karts[e.id].view.squash = -0.45
      if (e.big && cams[e.id] && !calm) { cams[e.id].kick = 1; cams[e.id].split = 2 }
      hud.say(e.id, e.big ? '飛越！' : '起飛！', '#ffc83a', { size: e.big ? 30 : 20, ms: 1000 })
      hud.say(e.id, isTouch ? '按「特技」翻滾' : `按 ${keyFor(e.id, ['G', '/'], '空白鍵')} 做特技`, '#fff4e0', { size: 16, ms: 900 })
    },
    trick(e) {
      const v = karts[e.id].view
      v.flip = 1
      v.way = e.n % 2 ? 1 : -1
      play('spark', e.x, e.y + 0.9, e.z, { life: 0.22, size: 0.9, tint: rgb('#5affa8'), near: -0.6 })
      sparkle(e, 10, 7, RAINBOW)
      hud.say(e.id, ['', '翻滾！', '連續翻滾！', '超級翻滾！'][e.n], '#5affa8', { size: 16 + e.n * 4 })
    },
    dash(e) { ground(e, 'ring', 1.8, KARTS[e.id].light, 0.5); ground(e, 'sigil', 1, KARTS[e.id].light, 0.5, { turn: 5, grow: 0.6, tie: e.id }); play(['boom', 'warp', 'dust', 'warp'][e.id], e.x, e.y + 0.8, e.z, { life: 0.5, size: 0.95, near: -0.8, tie: e.id, back: 1.4 }); if (cams[e.id] && !calm) cams[e.id].kick = 1; ring(e.x, e.y + 0.3, e.z, 7, KARTS[e.id].light, 0.5); star(e.x, e.y + 1, e.z, 4, '#ffffff', 0.14); burst(e.x, e.y + 0.5, e.z, 40, 15, ['#ffffff', KARTS[e.id].light, KARTS[e.id].main, KARTS[e.id].dark]); hud.say(e.id, '狂衝！', '#ffc83a', { size: 28 }); shake(e.id, 0.5); flash(e.id, 0.5, KARTS[e.id].light) },
    hit(e) {
      const big = e.kind === 'beetle'
      const name = { beetle: 'hex', peel: 'dust', snail: 'warp' }[e.kind] ?? 'boom'
      play('spark', e.x, e.y + 1, e.z, { life: 0.24, size: big ? 1.8 : 1.4, tint: rgb('#fff6b8'), near: 2.4 })
      play(name, e.x, e.y + 1.1, e.z, { life: 0.62, size: big ? 1.3 : 0.9, near: 2 })
      if (big) for (let i = 0; i < 4; i += 1) play('boom', e.x + R(-2, 2), e.y + R(0.6, 2.4), e.z + R(-2, 2), { t: -i * 0.07, life: 0.5, size: R(0.5, 0.8) })
      ground(e, 'ring', big ? 1.9 : 1.3, '#ffd45a', 0.45)
      puffs(e, 9, 6)
      burst(e.x, e.y + 1, e.z, 40, 14, FIRE, { size: 1.4 })
      shake(e.id, 1); flash(e.id, 0.6, big ? '#e8a0ff' : '#ffffff'); if (cams[e.id] && !calm) cams[e.id].split = 5
      const mark = { beetle: 'beetle', peel: 'peel' }[e.kind] ?? ''
      const by = { beetle: '被甲蟲炸飛！', peel: '踩到香蕉皮！', snail: '撞到蝸牛！', ram: '被撞飛！' }[e.kind]
      hud.banner(e.id, mark, by, '#ff7a5a')
      if (e.by >= 0 && e.by < 2 && e.by !== e.id) hud.say(e.by, e.id < 2 ? '命中對手！' : '命中！', '#ffc83a', { size: e.id < 2 ? 26 : 16, mark, ms: 1200 })
    },
    block(e) { play('bubblepop', e.x, e.y + 0.9, e.z, { life: 0.4, size: 1.25, grow: 0.5, tie: e.id }); ground(e, 'ring', 1.1, '#8af0ff', 0.4); sparkle(e, 10, 8, ['#ffffff', '#8af0ff']); burst(e.x, e.y + 1, e.z, 24, 11, ['#ffffff', '#8af0ff', '#3a8cff']); if (e.pop) hud.say(e.id, '擋下來了！', '#8af0ff', { size: 24, mark: 'bubble', ms: 1200 }) },
    bump(e) { star(e.x, e.y + 0.7, e.z, 1.2 + e.k, '#fff4e0', 0.12); burst(e.x, e.y + 0.7, e.z, 8 + e.k * 12, 8, FIRE); shake(e.a, 0.2 + e.k * 0.3); shake(e.b, 0.2 + e.k * 0.3) },
    wall(e) { burst(e.x, e.y + 0.6, e.z, 6 + e.k * 14, 7, ['#d8f08a', '#8fc24e', '#25644e']); shake(e.id, e.k * 0.5) },
    bite(e) {
      star(e.x, e.y + 0.8, e.z, 2, '#ffffff', 0.14); burst(e.x, e.y + 0.8, e.z, 20, 9, ['#ffffff', KARTS[e.from].light, KARTS[e.from].main, KARTS[e.from].dark])
      karts[e.id].view.bite = 1
      hud.say(e.id, `咬到尾巴 +${e.n}`, '#5affa8', { size: 18 }); hud.say(e.from, `尾巴被咬走 -${e.n}`, '#ff7a5a', { size: 18 }); shake(e.from, 0.3)
    },
    box(e) { play('spark', e.x, e.y + 1, e.z, { life: 0.22, size: 0.9, tint: rgb('#ffe27a') }); sparkle(e, 6, 6, RAINBOW); burst(e.x, e.y + 1.2, e.z, 18, 8, ['#ffffff', '#ffe27a', '#ffb02a', '#7a2a5a']) },
    leaf(e) { burst(e.x, e.y + 0.8, e.z, e.big ? 14 : 5, 5, ['#fffbe0', '#d8f08a', '#8fc24e']) },
    // 施放：腳下展開法陣，再依道具接上各自的動作
    item(e, sim) {
      const c = ITEM_COLORS[e.item]
      ground(e, 'sigil', 0.75, c, 0.75, { turn: 4, grow: 0.55, tie: e.id })
      ring(e.x, e.y + 0.8, e.z, 4, c, 0.35, false)
      sparkle(e, 8, 6, ['#ffffff', c])
      burst(e.x, e.y + 1, e.z, 20, 9, ['#ffffff', c, c, '#2a1a4a'])
      karts[e.id].view.squash = -0.35
      hud.say(e.id, ITEMS[e.item], c, { size: 22, mark: e.item, ms: 1000 })
      const k = sim.karts[e.id]
      const nose = { x: e.x + Math.cos(k.a) * 2.4, y: e.y, z: e.z + Math.sin(k.a) * 2.4 }
      if (e.item === 'beetle') { play('hex', nose.x, nose.y + 0.8, nose.z, { life: 0.5, size: 0.8 }); if (e.target >= 0) hud.banner(e.target, 'beetle', '甲蟲來襲！', '#d86aff') }
      if (e.item === 'pollen') { play('dust', e.x, e.y + 1.6, e.z, { life: 0.4, size: 0.6 }); if (e.target >= 0) hud.say(e.target, '花粉彈飛來了！', '#ffb02a', { size: 20, mark: 'pollen', ms: 800 }) }
      if (e.item === 'bubble') play('bubblepop', e.x, e.y + 0.9, e.z, { life: 0.3, size: 0.9, grow: 0.5, tie: e.id })
      if (e.item === 'star') { play('pillar', e.x, e.y, e.z, { life: 0.6, size: 1.1, tint: rgb('#ffe27a'), kind: 0, near: -0.6, tie: e.id }); sparkle(e, 16, 9, RAINBOW); flash(e.id, 0.5, '#ffe27a') }
      if (e.item === 'swap') for (const o of sim.karts.slice(0, 2)) ground(o, 'sigil', 0.6, '#5affa8', 0.95, { turn: 9, grow: 0.9, tie: o.id })
    },
    snare(e) {
      play('spark', e.x, e.y + 1, e.z, { t: -0.25, life: 0.25, size: 1.2, tint: rgb('#f4fbff'), tie: e.id })
      hud.banner(e.id, 'silk', '被蠶絲鉤住！', '#d8e8ff')
      hud.say(e.by, '鉤到了！', '#f4fbff', { size: 24, mark: 'silk' })
      shake(e.id, 0.5)
    },
    pollen(e) {
      hud.splat(e.id)
      hud.banner(e.id, 'pollen', '花粉糊臉！', '#ffb02a')
      hud.say(e.id, '衝刺可以甩掉', '#ffe27a', { size: 16, ms: 1500 })
      if (e.by >= 0) hud.say(e.by, '命中對手！', '#ffc83a', { size: 26, mark: 'pollen', ms: 1200 })
      play('spark', e.x, e.y + 1.4, e.z, { life: 0.22, size: 1.4, tint: rgb('#ffe27a') })
      for (let i = 0; i < 4; i += 1) play('dust', e.x + R(-1.4, 1.4), e.y + R(0.8, 2.2), e.z + R(-1.4, 1.4), { t: -i * 0.06, life: 0.6, size: i ? 0.8 : 1.4 })
      ground(e, 'ring', 1.4, '#ffc83a', 0.45)
      burst(e.x, e.y + 1.2, e.z, 40, 9, ['#fffbe0', '#ffe27a', '#ffb02a'], { round: true })
      shake(e.id, 0.7); flash(e.id, 0.5, '#ffc83a')
    },
    pop(e) { play('hex', e.x, e.y + 0.7, e.z, { life: 0.5, size: 0.9 }); ring(e.x, e.y + 0.6, e.z, 3, '#d86aff', 0.3, false); burst(e.x, e.y + 0.6, e.z, 24, 10, ['#ffffff', '#d9a0ff', '#9a5cff', '#4a2a9a']) },
    swap(e, sim) { for (const k of sim.karts.slice(0, 2)) { play('pillar', k.x, k.y, k.z, { life: 0.7, size: 1.3, tint: rgb('#8affc0'), kind: 0, tie: k.id }); play('warp', k.x, k.y + 1, k.z, { life: 0.55, size: 1.2, tie: k.id }); ground(k, 'ring', 1.7, '#5affa8', 0.5) } cams.forEach((c, i) => { c.fresh = true; flash(i, 1, '#5affa8'); if (!calm) c.split = 6; hud.banner(i, 'swap', '位置互換！', '#5affa8') }) },
    // 閃避：車子側翻一圈，留下殘影圈與閃光
    dodge(e) {
      Object.assign(karts[e.id].view, { flip: 1, way: Math.random() < 0.5 ? -1 : 1, squash: -0.4 })
      play('spark', e.x, e.y + 1, e.z, { life: 0.26, size: 1.3, tint: rgb('#8af0ff'), near: -0.6, tie: e.id })
      ground(e, 'ring', 1.6, '#8af0ff', 0.45)
      ring(e.x, e.y + 0.9, e.z, 5, '#ffffff', 0.3, false)
      sparkle(e, 14, 9, ['#ffffff', '#8af0ff', '#ffe27a'])
      flash(e.id, 0.35, '#8af0ff')
      if (cams[e.id] && !calm) cams[e.id].kick = 1
      if (e.by >= 0 && e.by < 2) hud.say(e.by, '被閃掉了！', '#c8b8e8', { size: 18 })
    },
    fumble(e) { hud.say(e.id, '太早按了', '#c8b8e8', { size: 15, ms: 600 }) },
    chain(e) {
      const c = TIERS[Math.min(3, e.n - 1)]
      hud.say(e.id, `連甩 ×${e.n}`, c, { size: 18 + Math.min(4, e.n) * 3 })
      ring(e.x, e.y + 0.6, e.z, 3 + e.n, c, 0.35, false)
      sparkle(e, 4 + e.n * 3, 8, ['#ffffff', c])
    },
    duel(e) { if (e.on) for (const i of [0, 1]) { hud.say(i, '貼身對決 能量加速！', '#ffc83a', { size: 18, ms: 1300 }); flash(i, 0.25, '#ffc83a') } },
    overtake(e) {
      hud.say(e.id, e.last ? '逆轉！' : '超車！', '#ffc83a', { size: e.last ? 32 : 24 })
      hud.say(1 - e.id, '被超車了！', '#ff7a5a', { size: 18 })
      play('spark', e.x, e.y + 1, e.z, { life: 0.24, size: 1.1, tint: rgb('#ffe27a'), near: -0.6, tie: e.id })
      sparkle(e, 10, 8, ['#ffffff', '#ffc83a'])
    },
    sprint() { for (const i of [0, 1]) hud.banner(i, '', '最後 300 公尺！', '#ffc83a') },
    lap(e, sim) { if (e.id < 2) { hud.banner(e.id, '', `第 ${e.lap}／${sim.laps} 圈`, '#ffe27a'); hud.say(e.id, `單圈 ${e.time.toFixed(1)} 秒`, '#fff4e0', { size: 18, ms: 1800 }) } },
    mud(e) { burst(e.x, e.y + 0.3, e.z, 14, 6, ['#a07a6a', '#7a544a', '#5a3a3a']) },
    gaugeFull(e) { hud.say(e.id, isTouch ? '能量滿了，按「狂衝」' : `按 ${keyFor(e.id, ['W', '↑'], 'D')} 狂衝`, '#ffc83a', { size: 17, ms: 1400 }) },
    over(e, sim) {
      const w = e.winner
      if (w < 0) return
      const by = Math.max(0, sim.karts[w].total - sim.karts[1 - w].total)
      hud.banner(w, '', by < 25 ? `驚險獲勝，只差 ${by.toFixed(1)} 公尺！` : `領先 ${Math.round(by)} 公尺！`, '#ffc83a')
      hud.banner(1 - w, '', by < 25 ? `就差 ${by.toFixed(1)} 公尺…` : '下一場討回來！', '#c8b8e8')
      for (let i = 0; i < 160; i += 1) emit(goal.x + R(-8, 8), goal.y + R(2, 9), goal.z + R(-8, 8), R(-2, 2), R(0, 6), R(-2, 2), R(1.5, 3), 0.26, [['#ff5a5a'], ['#4aa8ff'], ['#ffc83a'], ['#5affa8']][i % 4], { g: 4, drag: 1 })
    }
  }
  const goal = { x: 0, y: 0, z: 0 }

  function poseKart(k, v, dt, time, alpha) {
    const s = v.view
    s.x = lerp(k.px, k.x, alpha); s.y = lerp(k.py, k.y, alpha); s.z = lerp(k.pz, k.z, alpha)
    s.a = k.pa + wrapA(k.a - k.pa) * alpha
    s.spin = k.spin > 0 ? s.spin + dt * (k.air ? 9 : 15) : Math.abs(s.spin) > 0.01 ? s.spin - wrapA(s.spin) * Math.min(1, dt * 10) - (s.spin - wrapA(s.spin)) : 0
    s.flip = Math.max(0, s.flip - dt / 0.42)
    s.bite = Math.max(0, s.bite - dt / 0.3)
    s.squash += (0 - s.squash) * Math.min(1, dt * 11)
    s.roll += ((k.drift ? k.drift * 0.1 : k.steer * 0.05) - s.roll) * Math.min(1, dt * 9)
    s.yaw = s.a + k.slip + s.spin
    const fast = Math.min(1, Math.abs(k.v) / 27)
    s.lift = Math.abs(Math.sin(time * 26 + k.id)) * 0.05 * fast * (k.off ? 3 : 1) + (s.flip > 0 ? 0.5 * Math.sin(s.flip * 3.14) : 0) + (s.wing ? Math.sin(time * 9) * 0.12 : 0)
    // 飛越時張開翅膀；被炸上天時翻滾
    s.wing = k.air && k.ramped && k.spin <= 0 ? s.wing + dt : 0
    s.tumble = k.air && k.spin > 0 ? s.tumble + dt * 10 : 0
    s.white = k.spin > 0.95 ? 0.9 : k.inv > 0 && k.spin <= 0 && Math.floor(time * 12) % 2 ? 0.35 : 0
    s.tint = [1, 1, 1]
    if (k.star > 0) s.tint = rgb(['#ff8a8a', '#ffe27a', '#8affc0', '#8ac8ff', '#e8a0ff'][Math.floor(time * 14) % 5]).map((q) => q * 1.5)
    else if (k.dash > 0) s.tint = rgb(KARTS[k.id].light).map((q) => 0.7 + q * 0.7)
    const ground = place(world.track, k.s).y
    v.bubble.visible = false
    s.guard = k.shield > 0 && (k.shield > 1.5 || Math.floor(time * 10) % 2 === 0)
    v.shadow.visible = !inGap(world.track, k.s)
    v.bubble.position.set(s.x, s.y + 0.9, s.z)
    v.bubble.scale.setScalar(1.75 + Math.sin(time * 6) * 0.06)
    v.shadow.position.set(s.x, ground + 0.06, s.z)
    v.shadow.scale.setScalar(Math.max(0.7, 1.5 - (s.y - ground) * 0.18))
    v.tail = k.tail.map((p, j) => {
      const q = k.ptail?.[j] ?? p
      const lead = j ? k.tail[j - 1] : [k.x, k.y, k.z]
      return [lerp(q[0], p[0], alpha), lerp(q[1], p[1], alpha) + Math.max(0, Math.sin(time * 14 - j * 0.9)) * 0.16 * fast, lerp(q[2], p[2], alpha), Math.atan2(lead[2] - p[2], lead[0] - p[0])]
    })

    // 持續特效
    if (!dt) return
    s.puffed -= dt
    const step = s.puffed <= 0
    if (step) s.puffed = 0.06
    if (step) { s.past.unshift([s.x, s.y + s.lift, s.z, s.yaw]); s.past.length = Math.min(4, s.past.length) }
    if (s.wing) for (const q of [-1, 1]) emit(s.x - Math.sin(s.a) * q * 2.1 - Math.cos(s.a) * 0.6, s.y + 1.3 + Math.sin(time * 9) * 0.5, s.z + Math.cos(s.a) * q * 2.1 - Math.sin(s.a) * 0.6, 0, -0.4, 0, 0.55, 0.17, ['#ffffff', KARTS[k.id].light, KARTS[k.id].main])
    if (step && k.star > 0) play('twinkle', s.x + R(-1.3, 1.3), s.y + R(0.2, 2.2), s.z + R(-1.3, 1.3), { life: 0.6, size: R(1, 1.8), tint: rgb(RAINBOW[Math.random() * 5 | 0]), vy: 1 })
    if (step && k.spin > 0) play('puff', s.x + R(-0.5, 0.5), s.y + 0.6, s.z + R(-0.5, 0.5), { life: 0.6, size: 1.1, vy: 1.4, tint: rgb(k.air ? '#7a6a9a' : '#c8bce0'), near: 0 })
    const back = -1.1
    const yaw = s.a + k.slip
    const boosting = k.dash > 0 || k.boost > 0
    const wheel = (side) => [s.x + Math.cos(yaw) * back - Math.sin(yaw) * side, s.z + Math.sin(yaw) * back + Math.cos(yaw) * side]
    const n = dt * 60
    if (k.drift && !k.air) {
      const c = TIERS[k.tier]
      for (const side of [-0.85, 0.85]) {
        const [x, z] = wheel(side)
        skid(k.id * 2 + (side > 0), x, s.y + 0.03, z, s.a)
        if (Math.random() < 0.7 * n) emit(x, s.y + 0.2, z, R(-1, 1), R(0.5, 2), R(-1, 1), R(0.2, 0.4), R(0.2, 0.42), DUST, { drag: 3, round: true, grow: 0.8 })
        if (k.tier) for (let i = 0; i < 1 + k.tier; i += 1) if (Math.random() < 0.6 * n) emit(x, s.y + 0.15, z, -Math.cos(s.a) * R(2, 7) + R(-3, 3), R(2, 6), -Math.sin(s.a) * R(2, 7) + R(-3, 3), R(0.15, 0.35), R(0.1, 0.24), ['#ffffff', c, c], { g: 16 })
      }
    } else { lastSkid.delete(k.id * 2); lastSkid.delete(k.id * 2 + 1) }
    if (k.off && !k.air && k.v > 8 && Math.random() < 0.6 * n) { const [x, z] = wheel(R(-0.9, 0.9)); emit(x, s.y + 0.2, z, R(-2, 2), R(2, 5), R(-2, 2), 0.4, 0.22, ['#d8f08a', '#8fc24e', '#4f9f45'], { g: 16 }) }
    // 排氣管噴火
    if (boosting) {
      for (const side of [-0.36, 0.36]) {
        const [x, z] = wheel(side)
        for (let i = 0; i < 3; i += 1) if (Math.random() < n) emit(x - Math.cos(yaw) * R(0.1, 0.9), s.y + 0.62 + R(-0.08, 0.08), z - Math.sin(yaw) * R(0.1, 0.9), Math.cos(s.a) * k.v * 0.72 + R(-0.7, 0.7), R(-0.3, 0.9), Math.sin(s.a) * k.v * 0.72 + R(-0.7, 0.7), R(0.08, 0.2), k.dash > 0 ? 0.42 : 0.32, k.dash > 0 ? ['#ffffff', KARTS[k.id].light, KARTS[k.id].main] : FIRE)
      }
    }
    if (k.star > 0 && Math.random() < 0.7 * n) emit(s.x + R(-1, 1), s.y + R(0.3, 2), s.z + R(-1, 1), 0, R(0, 2), 0, 0.5, 0.2, [['#ff8a8a'], ['#ffe27a'], ['#8affc0'], ['#8ad0ff']][Math.random() * 4 | 0])
    if (k.blind > 0 && Math.random() < 0.4 * n) emit(s.x + R(-1, 1), s.y + 1.8, s.z + R(-1, 1), 0, 1, 0, 0.5, 0.26, ['#ffe27a', '#ffb02a'], { round: true })
    if (k.draft > 0.25 && Math.random() < 0.8 * n) { const q = R(-1.4, 1.4); emit(s.x + Math.cos(s.a) * 3 - Math.sin(s.a) * q, s.y + R(0.3, 2), s.z + Math.sin(s.a) * 3 + Math.cos(s.a) * q, -Math.cos(s.a) * 12, 0, -Math.sin(s.a) * 12, 0.25, 0.14, ['#ffffff', '#b8f0ff']) }
  }

  function poseCamera(sim, i, dt, real, time) {
    const c = cams[i]
    const k = sim.karts[i]
    const v = karts[i].view
    const over = sim.phase === 'over'
    if (c.fresh) { c.yaw = v.a; c.y = v.y; c.fresh = false }
    const f = (r) => 1 - Math.exp(-real * r)
    if (over) c.yaw += real * 0.5
    else c.yaw += wrapA(v.a + (k.v < -1 ? 0 : k.slip * -0.12) - c.yaw) * f(k.spin > 0 ? 2 : 7.5)
    c.y += (v.y - c.y) * f(k.air ? 7.5 : 11)
    const rush = k.dash > 0 ? 1 : k.boost > 0 ? 0.6 : 0
    c.fov += ((calm ? 62 - narrow : 60 - narrow + Math.min(1, k.v / 27) * 4 + rush * 14 + c.lift * 10 + c.kick * 8) - c.fov) * f(6)
    c.shake = Math.max(0, c.shake - real * 2.4)
    c.flash = Math.max(0, c.flash - real * 5)
    c.split = Math.max(0, c.split - real * 14)
    c.kick = Math.max(0, c.kick - real * 2.2)
    c.dip = Math.max(0, c.dip - real * 3.2)
    // 飛越時鏡頭拉遠、壓低仰望，落地再沉一下
    c.lift += ((!calm && k.air && k.ramped ? (k.big ? 1 : 0.6) : 0) - c.lift) * f(4)
    const s = c.shake ** 2 * 0.6 + (calm ? 0 : rush * 0.02)
    const dist = over ? 8 : 7.9 - rush * 0.8 + c.lift * 2.6
    const { cam } = c
    cam.position.set(v.x - Math.cos(c.yaw) * dist + Math.sin(time * 71) * s, c.y + 4.1 - c.lift * 1.5 - Math.sin(c.dip * 3.14) * 0.9 + Math.sin(time * 83 + 2) * s, v.z - Math.sin(c.yaw) * dist + Math.sin(time * 77 + 1) * s)
    cam.up.set(0, 1, 0)
    cam.lookAt(v.x + Math.cos(c.yaw) * 5.5, c.y + 1.1 - Math.sin(c.dip * 3.14) * 0.5, v.z + Math.sin(c.yaw) * 5.5)
    cam.fov = c.fov
    cam.updateProjectionMatrix()
  }

  // 每個鏡頭各排一次，角度才會正確
  const TAU = Math.PI * 2
  function layActors(sim, cam, own) {
    const c = cam.position
    const face = (x, z, yaw, count) => Math.round((wrapA(yaw - Math.atan2(z - c.z, x - c.x)) / TAU) * count)
    const { put } = actors
    actors.begin()
    sim.boxes.forEach((b, i) => { if (b.off <= 0) put('box', Math.floor(time * 9 + i * 2), b.x, b.y + 0.5 + Math.sin(time * 3 + i) * 0.2, b.z, { sx: 1.6, sy: 1.6, r: 1.1, g: 1.1, b: 1.15 }) })
    sim.leaves.forEach((b, i) => { if (b.off <= 0) put('leaf', Math.floor(time * 10 + i), b.x, b.y + 0.35 + Math.sin(time * 4 + i) * 0.1, b.z, { sx: b.sky ? 1.9 : 1.45, sy: b.sky ? 1.9 : 1.45 }) })
    for (const o of sim.drops) {
      if (o.age > 11 && Math.floor(time * 10) % 2) continue
      const t = Math.min(1, o.age / 0.5)
      put('orb', 0, lerp(o.fx, o.x, t), o.y + Math.sin(t * 3.14) * 3 + (t === 1 ? Math.abs(Math.sin(time * 5)) * 0.35 : 0), lerp(o.fz, o.z, t), { sx: 1.4, sy: 1.4 })
    }
    for (const o of sim.peels) {
      // 從車上拋出、翻滾落地，落地後輕輕彈動
      const t = Math.min(1, o.age / 0.35)
      const wob = t === 1 ? Math.abs(Math.sin(time * 4 + o.s)) * 0.08 : 0
      put('peel', 0, lerp(o.fx, o.x, t), lerp(o.fy, o.y, t) + Math.sin(t * 3.14) * 2.4, lerp(o.fz, o.z, t), { near: 1, sx: 1.7 + wob, sy: 1.7 - wob, roll: (1 - t) * 9 })
    }
    for (const o of sim.bombs) {
      const t = o.t / RULES.bomb
      const to = karts[o.target].view
      put('orb', 0, lerp(o.x, to.x, t), lerp(o.y, to.y + 1.2, t) + Math.sin(t * 3.14) * 6, lerp(o.z, to.z, t), { sx: 2, sy: 2, roll: time * 12, near: 1.5 })
    }
    for (const o of sim.beetles) put('beetle', face(o.x, o.z, o.a, 8), o.x, o.y + 0.15 + Math.abs(Math.sin(time * 20)) * 0.25, o.z, { sx: 1.7, sy: 1.7, near: 1.6 })
    for (const o of sim.snails) put('snail', face(o.x, o.z, o.a + (o.dir * Math.PI) / 2, 8), o.x, o.y, o.z, { sx: 1.4 + Math.sin(time * 5) * 0.08, sy: 1.4, near: 1.2 })
    sim.karts.forEach((k, i) => {
      const v = karts[i]
      const s = v.view
      const [r, g, b] = s.tint
      const o = { r, g, b, white: s.white }
      v.tail.forEach(([x, y, z, a], j) => {
        // 靠鏡頭太近的尾巴不畫，免得擋住自己的視線
        if (Math.hypot(x - c.x, y - c.y, z - c.z) < (i === own ? 4.6 : 3)) return
        put(`seg${i}`, face(x, z, a, 8), x, y, z, { ...o, sx: 1.05 - j * 0.03, sy: 1.05 - j * 0.03, near: 0.7 })
      })
      if (Math.hypot(s.x - c.x, s.z - c.z) < 3) return
      const bite = 1 + s.bite * 0.12
      const size = { sx: (1 + s.squash * 0.35) * bite, sy: (1 - s.squash * 0.45) * bite }
      const roll = -s.roll + s.tumble + (s.flip > 0 ? (1 - s.flip) * TAU * (s.way ?? 1) : 0)
      // 殘影：只畫在對手的畫面，不擋自己的視線
      if (i !== own && (k.dash > 0 || k.star > 0)) s.past.slice(1).forEach(([x, y, z, yaw], j) => put(`kart${i}`, face(x, z, yaw, 32), x, y, z, { r: r * 0.6, g: g * 0.6, b: b * 0.6, white: 0.35 - j * 0.1, near: 0.6 - j * 0.3 }))
      if (s.wing > 0.05) put(`fly${s.wing < 0.2 || Math.sin(time * 9) > -0.2 ? 'A' : 'B'}${i}`, face(s.x, s.z, s.yaw, 16), s.x, s.y + s.lift, s.z, { ...o, ...size, roll, near: 1.5 })
      else put(`kart${i}`, face(s.x, s.z, s.yaw, 32), s.x, s.y + s.lift, s.z, { ...o, ...size, roll, near: 1.5 })
    })
    actors.end()

    fxBatch.begin()
    for (const p of sheets) {
      if (p.t < 0) continue
      const t = p.t / p.life
      const [r, g, b] = p.tint ?? [1, 1, 1]
      const v = p.tie >= 0 ? karts[p.tie].view : p
      const x = v.x - (p.back ? Math.cos(v.a) * p.back : 0)
      const z = v.z - (p.back ? Math.sin(v.a) * p.back : 0)
      // 留在原地的特效不能貼到鏡頭上
      if (p.kind !== 1 && Math.hypot(x - c.x, z - c.z) < (p.tie >= 0 ? 3 : p.name === 'twinkle' ? 4.5 : 6)) continue
      const size = p.size * (1 + p.grow * (1 - (1 - t) ** 3)) * (p.name === 'sigil' ? Math.min(1, t * 6, (1 - t) * 5) : 1)
      const count = fxData.s[p.name].f.length
      fxBatch.put(p.name, p.name === 'twinkle' ? Math.floor(p.t * 14) : Math.min(count - 1, Math.floor(t * count)), x, p.tie >= 0 ? v.y + (p.kind === 1 ? 0.12 : p.kind === 0 ? 0 : 0.9) : p.y, z, { sx: size, sy: size, r, g, b, kind: p.kind, near: p.near, roll: p.roll + p.turn * p.t })
    }
    sim.karts.forEach((k, i) => {
      const s = karts[i].view
      if (Math.hypot(s.x - c.x, s.z - c.z) < 3) return
      const frame = Math.floor(time * 10)
      if (s.guard) fxBatch.put('bubble', frame, s.x, s.y + s.lift + 1, s.z, { sx: 1.15, sy: 1.15, kind: -1, near: 2.2 })
      if (k.star > 0) { const [r, g, b] = rgb(RAINBOW[Math.floor(time * 8) % 5]); fxBatch.put('aura', frame, s.x, s.y + 1.1, s.z, { r, g, b, sx: 1.15, sy: 1.15, kind: -1, near: 0.2 }) }
      if (k.stick > 0 && k.stick < 1.8 - RULES.silkFly) fxBatch.put('web', 0, s.x, s.y + 1, s.z, { sx: 1.15 + Math.sin(time * 18) * 0.06, sy: 1.15, kind: -1, near: 2.2 })
      // 頭上打轉的星星
      if (k.spin > 0 || k.blind > 0) for (let j = 0; j < 4; j += 1) { const a = time * 7 + j * 1.57; fxBatch.put('twinkle', Math.floor(time * 8 + j), s.x + Math.cos(a) * 0.95, s.y + s.lift + 2.4, s.z + Math.sin(a) * 0.95, { r: 1, g: 0.88, b: 0.35, sx: 1.7, sy: 1.7, kind: -1, near: 2 }) }
    })
    for (const o of sim.bombs) { const t = o.t / RULES.bomb; const to = karts[o.target].view; fxBatch.put('sigil', 0, to.x, to.y + 0.12, to.z, { r: 1, g: 0.6, b: 0.1, sx: 1.3 - t * 0.7, sy: 1.3 - t * 0.7, kind: 1, near: 0.5, roll: time * 6 }) }
    fxBatch.end()
  }

  let time = 0
  let hudWait = 0
  let hudDt = 0
  let W = 4
  let H = 4
  const api = {
    event(e, sim) {
      const k = sim.karts[e.winner ?? e.id]
      if (k) Object.assign(goal, { x: k.x, y: k.y, z: k.z })
      FX[e.type]?.(e, sim)
    },
    reset: load,
    // 開跑前先把平常隱藏的特效都畫一次，第一次撞車或用道具時才不會卡住
    async warm() {
      const hidden = []
      scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true } })
      renderer.setRenderTarget(target)
      renderer.compile(scene, cams[0].cam)
      await programsReady(renderer)
      if (!gone) {
        [...Object.values(tex), atlasTex, fxTex].forEach((t) => renderer.initTexture(t))
        renderer.setRenderTarget(target)
        renderer.render(scene, cams[0].cam)
      }
      hidden.forEach((o) => { o.visible = false })
    },
    frame(sim, dt, alpha, real) {
      time += dt
      sim.karts.forEach((k, i) => poseKart(k, karts[i], dt, time, alpha))
      for (let i = sheets.length - 1; i >= 0; i -= 1) {
        const p = sheets[i]
        p.t += dt
        if (p.t >= p.life) { sheets.splice(i, 1); continue }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
        p.vx *= 1 - Math.min(1, dt * 3); p.vz *= 1 - Math.min(1, dt * 3)
      }
      if (dt) for (const o of sim.bombs) { const t = o.t / RULES.bomb; const to = karts[o.target].view; emit(lerp(o.x, to.x, t), lerp(o.y, to.y + 1.2, t) + Math.sin(t * 3.14) * 6 + 0.6, lerp(o.z, to.z, t), R(-1, 1), R(-1, 1), R(-1, 1), 0.5, 0.5, ['#fff6b8', '#ffc83a', '#e89a2a'], { round: true }) }
      if (dt) for (const o of sim.beetles) if (Math.random() < dt * 16) play('puff', o.x, o.y + 0.8, o.z, { life: 0.5, size: 1.2, tint: rgb('#b05aff'), near: 0 })
      for (const o of sim.beetles) if (dt && Math.random() < 0.7) emit(o.x, o.y + 0.6, o.z, R(-1, 1), R(0, 2), R(-1, 1), 0.35, 0.3, ['#fbeaff', '#d9a0ff', '#9a5cff'])
      const puller = sim.karts.find((k) => k.pull > 0)
      silk.visible = !!puller
      if (puller) {
        const a = karts[puller.id].view
        const b = karts[puller.silk].view
        // 絲線先射出去，碰到對手才拉緊
        const t = Math.min(1, (1.8 - puller.pull) / RULES.silkFly)
        const end = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) + 1.2, z: lerp(a.z, b.z, t) }
        const thick = 0.2 + Math.abs(Math.sin(time * 30)) * 0.08
        silk.position.set((a.x + end.x) / 2, (a.y + 1.2 + end.y) / 2, (a.z + end.z) / 2)
        silk.scale.set(thick, thick, Math.hypot(a.x - end.x, a.y + 1.2 - end.y, a.z - end.z))
        silk.lookAt(end.x, end.y, end.z)
        if (dt) play('twinkle', end.x, end.y, end.z, { life: 0.3, size: 1.6, vy: 1 })
      }
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i]
        p.life -= dt
        if (p.life <= 0) { parts[i] = parts.at(-1); parts.pop(); continue }
        const q = Math.exp(-p.drag * dt)
        p.vx *= q; p.vz *= q; p.vy = p.vy * q - p.g * dt
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      }
      parts.forEach((p, i) => {
        const t = 1 - p.life / p.max
        const c = p.ramp[Math.min(p.ramp.length - 1, (t * p.ramp.length) | 0)]
        const size = p.size * (p.grow ? 1 + p.grow * t : 1) * (t > 0.6 ? (1 - t) / 0.4 : 1)
        pPos.setXYZ(i, p.x, p.y, p.z)
        pCol.setXYZW(i, c[0], c[1], c[2], (p.round ? -1 : 1) * Math.max(0.02, size))
      })
      pGeo.setDrawRange(0, parts.length)
      pPos.needsUpdate = pCol.needsUpdate = true
      world.update(time)

      cams.forEach((c, i) => poseCamera(sim, i, dt, real, time))
      // HUD 整張重畫並上傳很花時間，每秒 45 次就足夠順暢
      hudWait -= real
      hudDt += dt
      if (hudWait <= 0) {
        hud.draw(sim, hudDt, time, calm, sim.phase !== 'over')
        hudTex.needsUpdate = true
        hudWait = Math.max(0, hudWait + 1 / 45)
        hudDt = 0
      }

      renderer.setRenderTarget(target)
      target.scissorTest = true
      const hw = W / panes
      cams.forEach((c, i) => {
        target.viewport.set(i * hw, 0, hw, H)
        target.scissor.set(i * hw, 0, hw, H)
        renderer.setRenderTarget(target)
        renderer.clear()
        pMat.uniforms.k.value = H / 2 / Math.tan((c.fov * Math.PI) / 360)
        for (const p of pops) {
          if (i === 0) p.t += dt
          p.m.visible = p.t < p.life && (p.lay || p.m.position.distanceTo(c.cam.position) > 5.5)
          if (!p.m.visible) continue
          const t = p.t / p.life
          p.m.scale.setScalar(p.r * (p.star ? 1 - t * 0.6 : 0.25 + 0.75 * (1 - (1 - t) ** 3)))
          if (p.lay) p.m.rotation.set(-Math.PI / 2, 0, 0)
          else { p.m.quaternion.copy(c.cam.quaternion); if (p.star) p.m.rotateZ(p.spin) }
        }
        world.follow(c.cam.position)
        layActors(sim, c.cam, i)
        renderer.render(scene, c.cam)
        post.uniforms[i ? 'flashB' : 'flashA'].value.set(...c.tint, Math.min(0.8, c.flash))
      })
      post.uniforms.split.value.set(cams[0].split, cams[1]?.split ?? 0)
      quad.material = blur
      blur.uniforms.map.value = target.texture; blur.uniforms.dir.value.set(2.5 / W, 0); blur.uniforms.cut.value = 0.72
      renderer.setRenderTarget(glow[0])
      renderer.render(quad, flat)
      blur.uniforms.map.value = glow[0].texture; blur.uniforms.dir.value.set(0, 2.5 / H); blur.uniforms.cut.value = 0
      renderer.setRenderTarget(glow[1])
      renderer.render(quad, flat)
      quad.material = post
      renderer.setRenderTarget(null)
      renderer.render(quad, flat)
    },
    resize(w, h, ratio) {
      shape = [w, h, ratio]
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
      // 整數倍放大，像素才會一樣大；低解析畫面高約 340～480
      const k = Math.max(1, panes === 1 ? Math.ceil((h * ratio) / 420) : Math.round((h * ratio) / 400))
      W = Math.max(4, Math.ceil((w * ratio) / k / 2) * 2)
      H = Math.max(4, Math.ceil((h * ratio) / k))
      target.setSize(W, H)
      glow.forEach((g) => g.setSize(Math.ceil(W / 4), Math.ceil(H / 4)))
      // 單人的文字要和觸控按鍵對齊，所以用網頁的尺寸排版；電腦的大畫面等比放大
      const s = Math.min(1, 480 / h)
      if (panes === 1) hud.resize(Math.round(w * s), Math.round(h * s), parseFloat(getComputedStyle(canvas).getPropertyValue('--safe-left')) || 0)
      else hud.resize(W, H)
      hudWait = 0
      pMat.uniforms.top.value = Math.max(6, Math.round(H * 0.03))
      hudTex.dispose()
      post.uniforms.size.value.set(W, H)
      cams.forEach((c) => { c.cam.aspect = W / panes / H })
    },
    dispose() {
      gone = true
      world?.dispose()
      actors.dispose()
      fxBatch.dispose()
      fxAtlas.dispose()
      atlas.dispose();
      [...Object.values(tex), atlasTex, fxTex, blur, ...glow, discGeo, ballGeo, shadowMat, bubbleMat, silk.geometry, target.depthTexture, target, hudTex, post, quadGeo, pGeo, pMat, ringGeo, starGeo, skGeo, skids.material, silk.material, ...pops.map((p) => p.m.material)].forEach((d) => d.dispose())
      renderer.dispose()
    }
  }
  load(first)
  api.ready = Promise.all(loads)
  return api
}
