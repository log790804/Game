// 戰場：地面、水與冰、履帶痕與焦痕、磚牆鋼牆草叢、兩座基地。
import { assetUrl } from '@/utils/assetUrl'
import { COLS, FIELD_H, FIELD_W, ROWS, TILE } from '../maps.js'
import { createPool, mx, my, TEAMS } from './kit'
import tileData from './tiles.json'
import baseData1 from './base1.json'
import baseData2 from './base2.json'

const art = (n) => assetUrl(`/assets/G11/pixel/${n}.png`)
export const THEMES = {
  meadow: { ambient: [1, 1, 1], dust: 'dust', brick: ['#d8d0f0', '#9a90c0', '#5d5682', '#2c2648'], mote: 'leaf' },
  ice: { ambient: [0.94, 0.98, 1.06], dust: ['#ffffff', '#d8ecff', '#9ab8e8', '#6a80c0'], brick: ['#e8f0ff', '#a0a8d0', '#686a9a', '#343058'], mote: 'white' },
  desert: { ambient: [1.05, 0.97, 0.94], dust: ['#f0d0b0', '#c89880', '#8a6070', '#5a3e58'], brick: ['#ffd8a8', '#c88a60', '#8a5058', '#44263c'], mote: 'gold' },
  night: { ambient: [0.84, 0.84, 0.98], dust: 'dust', brick: ['#d0c0f0', '#8a7ab8', '#544a80', '#2a2248'], mote: 'ice' }
}
const PX = 40
const W = COLS * PX
const H = ROWS * PX

export function createWorld(kit, stage, quad) {
  const { THREE } = stage
  const grounds = Object.fromEntries(Object.keys(THEMES).map((k) => [k, kit.image(art(`ground-${k}`), 1100, 640, { z: 0, normal: true }).at(mx(FIELD_W / 2), my(FIELD_H / 2)).show(false)]))
  const tileSheet = kit.sheet(art('tiles'), tileData)
  const tiles = createPool(() => kit.sprite(tileSheet))
  const bases = [baseData1, baseData2].map((d, i) => kit.sprite(kit.sheet(art(`base${i + 1}`), d)))
  const baseShadow = [0, 1].map(() => shadow(58, 34))

  function shadow(w, h) {
    return quad(w, h, 3, 'void main(){ float d = length(p/s)*2.; if (d > 1.) discard; float k = d > .8 ? step(0., bayer(gl_FragCoord.xy)) : 1.; gl_FragColor = vec4(vec3(.05,.02,.14)*.45*a*k, .45*a*k); }')
  }

  // 水與冰：一格一個像素的遮罩，紅＝水、綠＝冰
  const cells = new Uint8Array(COLS * ROWS * 4)
  const mask = stage.prepare(new THREE.DataTexture(cells, COLS, ROWS))
  const liquid = quad(W, H, 1, `
    vec2 cell(vec2 q){ if (q.x < 0. || q.y < 0. || q.x >= ${W}. || q.y >= ${H}.) return cellAt(clamp(q, vec2(0.), vec2(${W - 1}., ${H - 1}.))); return cellAt(q); }
    void main(){ vec2 q = floor(vec2(p.x + ${W / 2}., ${H / 2}. - p.y)); vec2 me = cell(q); if (me.x + me.y < .5) discard;
      vec2 wob = vec2(sin(q.y*.35 + t*1.3), cos(q.x*.3 + t))*1.4;
      if (me.x > .5) {
        float up = 1. - cell(q - vec2(0., 9.)).x; float e = 9.;
        for (int i = 2; i < 9; i++){ float f = float(i); vec2 z = q + wob; if (cell(z + vec2(f,0.)).x + cell(z - vec2(f,0.)).x + cell(z + vec2(0.,f)).x + cell(z - vec2(0.,f)).x < 3.5) { e = f; break; } }
        float n = fbm(q*vec2(.035,.07) + vec2(t*.25, t*.1)); float r = ditherStep(n*1.1, 4.);
        vec3 k = mix(vec3(.07,.10,.36), vec3(.12,.34,.66), r); float g = step(.80, vnoise(q*vec2(.07,.22) + vec2(t*.7, -t*.3)));
        k = mix(k, vec3(.42,.80,.95), g*.75); k *= 1. - up*.45; if (e < 4.) k = vec3(.72,.94,1.); else if (e < 6.) k = mix(k, vec3(.30,.62,.86), .7);
        gl_FragColor = vec4(k, 1.); return; }
      float n = fbm(q*.045 + 9.); float sh = step(.93, fract((q.x + q.y*.6)*.0085 + n*.12 - t*.03)); float cr = step(abs(vnoise(q*.055 + 3.) - .5), .012);
      vec3 k = mix(vec3(.46,.62,.88), vec3(.68,.86,.98), ditherStep(n*1.2 - .1, 4.)); k = mix(k, vec3(.94,.99,1.), sh*.7 + cr*.55);
      float edge = cell(q + vec2(2.,0.)).y*cell(q - vec2(2.,0.)).y*cell(q + vec2(0.,2.)).y*cell(q - vec2(0.,2.)).y; if (edge < .5) k = vec3(.88,.96,1.);
      gl_FragColor = vec4(k, 1.); }`, { mask }).at(mx(FIELD_W / 2), my(FIELD_H / 2)).show(true)
  liquid.m.material.fragmentShader = liquid.m.material.fragmentShader.replace('vec2 cell(', `vec2 cellAt(vec2 q){ return texture2D(mask, (floor(q/${PX}.) + .5)/vec2(${COLS}., ${ROWS}.)).rg; }\n vec2 cell(`)

  // 履帶痕與焦痕：畫在一張小畫布，隨時間以抖色淡出
  const board = document.createElement('canvas')
  board.width = W
  board.height = H
  const g = board.getContext('2d')
  const boardTex = stage.prepare(new THREE.CanvasTexture(board))
  const decals = quad(W, H, 2, 'void main(){ vec4 k = texture2D(map, p/s + .5); float v = ditherStep(k.a, 4.); if (v <= 0.) discard; gl_FragColor = vec4(vec3(.07,.03,.13)*v, v)*.72; }', { map: boardTex }).at(mx(FIELD_W / 2), my(FIELD_H / 2)).show(true)
  let dirty = false
  let upload = 0
  let fade = 0
  const px = (v) => Math.round((v / TILE) * PX)

  let level = null
  let walls = []
  let now = 0
  const jolts = new Map()
  const rustle = new Map()
  const hit = [9, 9]

  return {
    get theme() { return THEMES[level.theme] },
    shadow,
    setup(sim) {
      level = sim.level
      for (const [k, s] of Object.entries(grounds)) s.show(k === level.theme)
      walls = []
      level.cells.forEach((ch, i) => {
        cells[i * 4] = ch === '~' ? 255 : 0
        cells[i * 4 + 1] = ch === '_' ? 255 : 0
        cells[i * 4 + 3] = 255
        if ('#S*'.includes(ch)) walls.push(i)
      })
      mask.needsUpdate = true
      liquid.show(level.cells.some((ch) => ch === '~' || ch === '_'))
      g.clearRect(0, 0, W, H)
      dirty = true
      jolts.clear()
      rustle.clear()
      hit.fill(9)
    },
    jolt(c, r) { jolts.set(r * COLS + c, 0.16) },
    baseHit(id) { hit[id] = 0 },
    track(x, y, ang) {
      g.fillStyle = 'rgba(0,0,0,.42)'
      const c = Math.cos(ang)
      const s = Math.sin(ang)
      for (const side of [-15, -12, 12, 15]) for (const k of [-2, 0]) g.fillRect(px(x) + Math.round(c * k - s * side), px(y) + Math.round(s * k + c * side) + 2, 2, 2)
      dirty = true
    },
    scorch(x, y, r) {
      const R = px(r)
      for (let j = -R; j <= R; j += 2) for (let i = -R; i <= R; i += 2) {
        const d = Math.hypot(i, j * 1.15) / R
        const a = Math.atan2(j, i)
        const k = 0.72 + Math.sin(a * 7 + x) * 0.14 + Math.sin(a * 3 + y) * 0.12
        if (d > k) continue
        g.fillStyle = `rgba(0,0,0,${d < k * 0.6 ? 0.62 : 0.3})`
        g.fillRect(px(x) + i, px(y) + j, 2, 2)
      }
      dirty = true
    },
    update(sim, dt, time) {
      now = time
      liquid.u.t.value = now
      for (const m of [jolts, rustle]) for (const [k, v] of m) { if (v <= dt) m.delete(k); else m.set(k, v - dt) }
      fade += dt
      upload += dt
      if (fade > 0.8) {
        fade = 0
        g.globalCompositeOperation = 'destination-out'
        g.fillStyle = 'rgba(0,0,0,.05)'
        g.fillRect(0, 0, W, H)
        g.globalCompositeOperation = 'source-over'
        dirty = true
      }
      if (dirty && upload > 0.09) { dirty = false; upload = 0; boardTex.needsUpdate = true }

      const near = sim.tanks.map((t) => (t.alive ? t : null))
      for (const t of near) if (t && Math.hypot(t.vx, t.vy) > 40) rustle.set(Math.floor(t.y / TILE) * COLS + Math.floor(t.x / TILE), 0.35)
      tiles.begin()
      for (const i of walls) {
        const ch = sim.grid[i]
        if (!'#S*'.includes(ch)) continue
        const c = i % COLS
        const r = (i - c) / COLS
        const x = (c + 0.5) * TILE
        const y = (r + 0.5) * TILE
        const s = tiles.take()
        const j = jolts.get(i) ?? 0
        s.at(mx(x) + (j ? Math.sin(j * 90) * 0.05 : 0), my(y) - (ch === '*' ? 0 : 0.08))
        s.flash('#ffffff', j > 0.11 ? 0.55 : 0)
        s.u.alpha.value = 1
        if (ch === '*') {
          const w = rustle.has(i) ? Math.floor(now * 14) : Math.floor(now * 1.6 + c * 0.7 + r)
          s.u.flip.value = (c + r) % 2 ? -1 : 1
          s.frame(`${level.theme}-bush`, [0, 1, 0, 2][w & 3])
          // 坦克在草叢裡移動時讓草變稀疏，看得到自己
          if (near.some((t) => t && !t.hidden && Math.abs(t.x - x) < 38 && Math.abs(t.y - y) < 38)) s.u.alpha.value = 0.55
          s.mesh.renderOrder = 20 + y + 14
        } else {
          s.u.flip.value = 1
          s.frame(`${level.theme}-${ch === 'S' ? 'steel' : sim.brick[i] < 2 ? 'crack' : 'brick'}`, (c * 7 + r * 3) % 2)
          s.mesh.renderOrder = 20 + y + 4
        }
      }
      tiles.end()

      sim.bases.forEach((b, i) => {
        hit[i] += dt
        const k = hit[i] < 0.25 ? Math.sin(hit[i] * 80) * 0.08 * (1 - hit[i] * 4) : 0
        const s = bases[i].frame(b.hp <= 0 ? 'down' : b.hp < 50 ? 'hurt' : 'idle').at(mx(b.x) + k, my(b.y))
        s.flash('#ffffff', hit[i] < 0.07 ? 0.7 : 0)
        s.mesh.renderOrder = 20 + b.y + 6
        baseShadow[i].at(mx(b.x) + 0.08, my(b.y) - 0.18).show(true)
        if (b.hp > 0) stage.light(mx(b.x), my(b.y) + 0.4, TEAMS[i].light, 2.6, 0.45 + Math.sin(now * 2.4 + i * 2) * 0.1)
      })
    }
  }
}
