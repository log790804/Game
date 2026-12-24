// 操作提示：角色頭上的「該按什麼」、球上收縮的時機圈，以及教學時的大字說明。
import { ACTS, EASY, LESSONS } from '../assist'

const FONT = '"Arial Black","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif'
const { abs, ceil, max, min, sin } = Math

export function createPrompts(stage, quad) {
  const { THREE, ppm } = stage
  const cache = new Map()
  // 按鍵方塊加動作名稱，畫成一張小圖
  function label(key, text, hot, big) {
    const id = `${key}|${text}|${hot}|${big}`
    if (cache.has(id)) return cache.get(id)
    const size = big ? 26 : hot ? 21 : 16
    const c = document.createElement('canvas')
    const g = c.getContext('2d')
    const font = `900 ${size}px ${FONT}`
    g.font = font
    const kw = key ? max(size + 8, ceil(g.measureText(key).width) + 12) : 0
    const tw = ceil(g.measureText(text).width)
    const h = size + 16
    c.width = kw + tw + 18 + (kw ? 6 : 0)
    c.height = h
    g.fillStyle = '#120a24'
    g.fillRect(0, 0, c.width, h)
    g.fillStyle = hot ? '#ffc83a' : '#4a3a86'
    g.fillRect(3, 3, c.width - 6, h - 6)
    g.font = font
    g.textBaseline = 'middle'
    if (kw) {
      g.fillStyle = '#120a24'
      g.fillRect(6, 5, kw, h - 10)
      g.fillStyle = '#fff4e0'
      g.fillRect(8, 7, kw - 4, h - 16)
      g.fillStyle = '#120a24'
      g.textAlign = 'center'
      g.fillText(key, 6 + kw / 2, h / 2)
    }
    g.fillStyle = hot ? '#120a24' : '#fff4e0'
    g.textAlign = 'left'
    g.fillText(text, kw + (kw ? 14 : 9), h / 2 + 1)
    const tex = stage.prepare(new THREE.CanvasTexture(c))
    const r = { tex, w: c.width, h }
    cache.set(id, r)
    return r
  }
  const blank = label('', ' ', false, false)
  const got = label('', '收到！', false, false)
  // 先把會用到的字都畫好，比賽中才不會卡一下
  const warm = (keys, full) => {
    for (const { text, key } of Object.values(ACTS)) for (const i of [0, 1]) {
      const cap = keys ? (full ? '空白鍵' : keys[i][key]) : ''
      label(cap, text, false, false)
      label(cap, `${text}！`, true, false)
    }
  }
  let warmed = null
  const tag = (z) => quad(10, 10, z, { map: blank.tex }, 'void main(){ gl_FragColor = texture2D(map, p/s + .5); }')
  const tags = [0, 1].map(() => tag(40))
  const title = tag(41)
  const body = tag(41)
  const ring = [0, 1].map(() => quad(180, 180, 39, { r: 30, hot: 0 }, `
    void main(){ float d = abs(length(floor(p)) - r); if (d > 4.) discard; vec3 k = mix(vec3(1., .96, .88), vec3(1., .78, .23), hot); gl_FragColor = d > 2.4 ? vec4(.07, .04, .14, .9) : vec4(k, 1.); }`))
  // 教學時把背景壓暗，只留人、球和說明
  const shade = quad(1300, 800, 12, {}, 'void main(){ gl_FragColor = vec4(.04, .02, .12, .62)*a; gl_FragColor.rgb *= .62; }')

  function show(m, pic, x, y, k = 1) {
    m.u.map.value = pic.tex
    m.u.s.value.set(pic.w, pic.h)
    m.scale.set((pic.w * k) / ppm, (pic.h * k) / ppm, 1)
    const half = (pic.w * k) / 2 / ppm
    const edge = stage.vw / 2 / ppm - 0.2
    const cx = stage.cam.x
    m.position.set(stage.snap(max(cx - edge + half, min(cx + edge - half, x))), stage.snap(y), 0)
    m.visible = true
  }
  let dim = 0
  return {
    update(sim, models, ball, real, clock) {
      const { guide } = sim
      if (guide && warmed !== guide) { warmed = guide; warm(guide.keys, guide.full) }
      const coach = guide?.coach?.act ? guide.coach : null
      const tips = guide && sim.phase === 'fight' ? guide.tips() : []
      dim += ((coach ? 1 : 0) - dim) * min(1, real * 10)
      shade.visible = dim > 0.03
      shade.u.a.value = dim
      shade.position.set(stage.cam.x, stage.cam.y, 0)
      for (let i = 0; i < 2; i += 1) {
        const a = tips[i]
        // 已經按過：打勾讓玩家知道有收到，不用再按
        if (a?.got) { show(tags[i], got, models[i].x, max(models[i].y + 2.95, 3)); ring[i].visible = false; continue }
        const on = !!a?.act && (a.now || a.t < 1.1)
        tags[i].visible = false
        ring[i].visible = false
        if (!on) continue
        const { text, key } = ACTS[a.act]
        const cap = guide.keys ? (guide.full ? '空白鍵' : guide.keys[i][key]) : ''
        const now = a.now
        const y = max(models[i].y + 2.95, 3) + (now ? abs(sin(clock * 9)) * 0.14 : 0)
        show(tags[i], label(cap, now ? `${text}！` : text, now, !!coach), models[i].x, y)
        // 圈縮到貼住球的時候，就是該按的時候
        if (a.act === 'arm' || a.why === 'block') continue
        ring[i].visible = true
        ring[i].u.r.value = 24 + min(1, a.t) * 58
        ring[i].u.hot.value = now ? 1 : 0
        ring[i].position.set(stage.snap(ball.x), stage.snap(ball.y), 0)
      }
      title.visible = body.visible = false
      if (coach) {
        const [head, what] = (guide.full && EASY[coach.act]) || LESSONS[coach.act]
        const cap = guide.keys && (guide.full ? '空白鍵或點滑鼠' : guide.keys[0][ACTS[coach.act].key])
        const top = stage.cam.y + stage.vh / 2 / ppm
        show(title, label('', head, true, true), stage.cam.x, top - 2.9)
        show(body, label('', `${cap ? `按 ${cap}` : guide.full ? '點右半邊畫面' : '按亮起的按鈕'}，${what}`, false, true), stage.cam.x, top - 4)
      }
    }
  }
}
