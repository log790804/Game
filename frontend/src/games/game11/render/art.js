// 暫代美術：沿用這款遊戲原有的像素素材。畫風確定後，整個檔案換掉即可，
// 規則（sim.js）、鏡頭與特效（scene.js、fx.js）都不需要跟著改。
import { assetUrl } from '@/utils/assetUrl'
import { COLS, FIELD_H, FIELD_W, TILE } from '../maps.js'

export const TEAMS = [
  { main: '#ff8fa8', light: '#ffd0d8', deep: '#8c2450', glow: '#ff8db3', ink: '#4a2338' },
  { main: '#6cc7bd', light: '#c4f0e8', deep: '#17605a', glow: '#7cf0e0', ink: '#1d3b46' }
]
// wash：整張底圖疊上的色調，用來區分地圖
export const THEMES = {
  meadow: { wash: null, edge: '#5f8062', dust: '#d8c79a', brick: ['#dd6058', '#ff9a86', '#6a3038'] },
  ice: { wash: '#e3f0ff', edge: '#6f8fae', dust: '#ffffff', brick: ['#dd6058', '#ff9a86', '#6a3038'] },
  desert: { wash: '#ffd9a0', edge: '#a07a50', dust: '#f7e0ad', brick: ['#dd6058', '#ff9a86', '#6a3038'] },
  night: { wash: '#8f8fd8', edge: '#45457a', dust: '#b7b2ea', brick: ['#dd6058', '#ff9a86', '#6a3038'] }
}
export const ITEM_COLORS = { triple: '#ff9a3c', pierce: '#b06cff', homing: '#ff5a6e', mine: '#5fcf6b', shield: '#3cc8f0', repair: '#ffd24a' }
const ITEM_TEXT = { triple: '散', pierce: '貫', homing: '追', mine: '雷', shield: '盾', repair: '修' }

const img = {}
export function loadArt() {
  for (const name of ['bg-battlefield', 'tank-p1', 'tank-p2', 'base-p1', 'base-p2', 'base-destroyed', 'tile-brick', 'tile-steel', 'tile-bush', 'tile-ice', 'tile-water-1', 'tile-water-2']) {
    if (img[name]) continue
    img[name] = new Image()
    img[name].src = assetUrl(`/assets/G11/${name}.png`)
  }
}
export const artReady = () => Object.values(img).every((i) => i.complete)
const put = (g, name, x, y, w, h = w) => { if (img[name].naturalWidth) g.drawImage(img[name], x, y, w, h) }

const each = (level, ch, fn) => level.grid0.forEach((v, i) => { if (v === ch) fn((i % COLS) * TILE, Math.floor(i / COLS) * TILE) })
const shadow = (g, x, y, rx, ry) => { g.fillStyle = 'rgba(40,20,60,.24)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill() }
const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }

// 不會動的底層，只在換地圖或改變大小時重畫
export function paintGround(g, level, viewW, viewH, ox, oy) {
  const th = THEMES[level.theme]
  g.imageSmoothingEnabled = false
  g.fillStyle = th.edge
  g.fillRect(0, 0, viewW, viewH)
  g.translate(ox, oy)
  g.fillStyle = '#4a3a4e'
  box(g, -10, -10, FIELD_W + 20, FIELD_H + 20, 8); g.fill()
  g.fillStyle = '#8a7a8e'
  box(g, -6, -6, FIELD_W + 12, FIELD_H + 12, 5); g.fill()
  g.save()
  g.beginPath(); g.rect(0, 0, FIELD_W, FIELD_H); g.clip()
  put(g, 'bg-battlefield', 0, 0, FIELD_W, FIELD_W * 0.5625)
  if (th.wash) {
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = th.wash
    g.fillRect(0, 0, FIELD_W, FIELD_H)
    g.globalCompositeOperation = 'source-over'
  }
  each(level, '_', (x, y) => put(g, 'tile-ice', x, y, TILE))
  g.restore()
}

export function drawWater(g, level, now) {
  const name = Math.floor(now * 2) % 2 ? 'tile-water-1' : 'tile-water-2'
  each(level, '~', (x, y) => {
    put(g, name, x, y, TILE)
    g.fillStyle = 'rgba(30,70,170,.22)'
    g.fillRect(x, y, TILE, TILE)
  })
}

// kind：'#' 磚牆、'S' 鋼牆、'*' 草叢
export function drawTile(g, kind, x, y, cracked) {
  if (kind === '*') {
    put(g, 'tile-bush', x - 2, y - 2, TILE + 4)
    g.fillStyle = 'rgba(24,96,58,.42)'
    g.fillRect(x - 2, y - 2, TILE + 4, TILE + 4)
    return
  }
  g.fillStyle = 'rgba(40,20,60,.28)'
  g.fillRect(x + 3, y + 5, TILE, TILE)
  put(g, kind === '#' ? 'tile-brick' : 'tile-steel', x, y, TILE)
  if (cracked) {
    g.strokeStyle = '#4a2338'
    g.lineWidth = 4
    g.beginPath(); g.moveTo(x + 8, y); g.lineTo(x + 20, y + 16); g.lineTo(x + 14, y + 30); g.lineTo(x + 32, y + 48); g.moveTo(x + 20, y + 16); g.lineTo(x + 44, y + 12); g.stroke()
  }
}

// pose：{ hull 車頭角度, squash 擠壓, kick 後座力, flash 受擊閃白 }
export function drawTank(g, t, pose) {
  shadow(g, t.x + 2, t.y + 7, 25, 22)
  g.save()
  g.translate(t.x - Math.cos(pose.hull) * pose.kick * 5, t.y - Math.sin(pose.hull) * pose.kick * 5)
  g.rotate(pose.hull + Math.PI / 2)
  g.scale(1 - pose.squash, 1 + pose.squash)
  if (pose.flash) g.filter = 'brightness(3)'
  put(g, `tank-p${t.id + 1}`, -27, -29, 54)
  g.restore()
}

export function drawBase(g, b, hitAge) {
  const jolt = hitAge < 0.25 ? Math.sin(hitAge * 80) * 4 * (1 - hitAge * 4) : 0
  shadow(g, b.x + 3, b.y + 8, 26, 22)
  put(g, b.hp <= 0 ? 'base-destroyed' : `base-p${b.id + 1}`, b.x - 25 + jolt, b.y - 25, 50)
}

export function drawBarrel(g, b, now) {
  const hot = b.fuse >= 0
  shadow(g, b.x + 2, b.y + 7, 18, 15)
  const s = hot ? 19 + Math.sin(now * 70) * 2 : 17
  for (const [r, c] of [[s, '#4a2338'], [s - 3, hot ? '#fff' : '#d8434a'], [s - 8, hot ? '#ffd24a' : '#ff8a80'], [s - 12, '#4a2338']]) { g.fillStyle = c; g.beginPath(); g.arc(b.x, b.y, r, 0, 7); g.fill() }
}

export function drawMine(g, m, now) {
  const on = m.arm <= 0 && Math.sin(now * 9) > 0
  for (const [r, c] of [[11, TEAMS[m.owner].ink], [8.5, TEAMS[m.owner].main], [4, on ? '#fff2a0' : '#ff3d5a']]) { g.fillStyle = c; g.beginPath(); g.arc(m.x, m.y, r, 0, 7); g.fill() }
}

export function drawCrate(g, c, now) {
  const color = ITEM_COLORS[c.kind]
  const k = Math.max(0, c.fall / 2)
  if (!k && c.ttl < 4 && Math.floor(c.ttl * 6) % 2) return
  shadow(g, c.x, c.y + 10, 18, 9)
  if (k) {
    g.strokeStyle = color
    g.lineWidth = 4
    g.beginPath(); g.arc(c.x, c.y, 22 + k * 24, 0, 7); g.stroke()
  }
  const y = c.y - k * 300 + (k ? 0 : Math.sin(now * 4) * 3)
  g.fillStyle = '#4a3a4e'
  box(g, c.x - 20, y - 20, 40, 40, 6); g.fill()
  g.fillStyle = color
  box(g, c.x - 17, y - 17, 34, 34, 4); g.fill()
  g.fillStyle = '#fff'
  g.font = "900 23px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif"
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(ITEM_TEXT[c.kind], c.x, y + 1.5)
}
