<template>
  <div class="gift" role="dialog" aria-modal="true" aria-label="交換禮物">
    <header>
      <h2>{{ heading }}</h2>
      <button type="button" class="px-btn small" @click="$emit('close')">{{ done ? '回到成績' : '先離開' }}</button>
    </header>

    <!-- 逐一公布名次 -->
    <div v-if="stage === 'rank'" class="rank">
      <div class="spot" :class="[spot && !drum && `is-${spot.team}`, { drum, first: spot && !drum && spotRank === 0 }]" aria-live="polite">
        <template v-if="drum"><small>第 {{ spotRank + 1 }} 名</small><b>{{ drumName }}</b><p>公布中</p></template>
        <template v-else-if="spot">
          <small>第 {{ spotRank + 1 }} 名</small>
          <b :key="spotRank">{{ nameOf(spot) }}</b>
          <p><strong>{{ spot.points }}</strong> 分<span>{{ recordOf(spot) }}</span></p>
        </template>
        <template v-else><small>全員 {{ n }} 人</small><b>誰是第一名？</b><p>從最後一名開始公布。贏一局 {{ WIN_POINTS }} 分，平手 {{ DRAW_POINTS }} 分</p></template>
      </div>
      <ol class="board" :class="{ dense: boardCols > 3 }" :style="{ '--rows': Math.ceil(n / boardCols), '--cols': boardCols }">
        <li v-for="(p, k) in gift.order" :key="k" :class="isShown(k) ? [`is-${p.team}`, 'on'] : ''">
          <i>{{ k + 1 }}</i>
          <template v-if="isShown(k)"><b>{{ nameOf(p) }}</b><em v-if="p.tied" title="同分而且上場次數一樣，先後由抽籤決定">抽籤</em><span>{{ p.points }} 分</span></template>
          <b v-else>？</b>
        </li>
      </ol>
    </div>

    <!-- 選位置與開獎 -->
    <div v-else-if="stage === 'ladder'" class="scroll">
      <div class="ladder" :class="{ wide: n > 8 }" :style="{ '--n': n, minWidth: `${n * 24}px` }">
        <div class="tops">
          <div v-for="c in n" :key="c" class="top" :class="{ open: winnerAt[c - 1], hit: hitGift === c, out: chance && !chance.has(c - 1) }" :style="{ '--c': winnerAt[c - 1]?.color }">
            <svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path class="k" d="M3 1h4v1h2V1h4v3h2v4h-1v7H2V8H1V4h2z" /><path class="b" d="M2 5h12v2H2zM3 8h10v6H3z" /><path class="r" d="M7 5h2v9H7zM4 2h2v2H4zM10 2h2v2h-2zM6 3h4v2H6z" /></svg>
            <b>{{ c }}</b>
            <span v-if="n <= 8">{{ winnerAt[c - 1]?.name ?? '' }}</span>
          </div>
        </div>
        <div ref="fieldRef" class="field">
          <svg v-if="box.w" :viewBox="`0 0 ${box.w} ${box.h}`" shape-rendering="crispEdges" aria-hidden="true">
            <path class="edge" :d="grid" /><path class="line" :d="grid" />
            <path v-for="t in trails" :key="t.rank" class="trail" :d="t.d" :style="{ stroke: t.color, opacity: focus === -1 || focus === t.rank ? 1 : 0.25 }" />
            <template v-if="live"><path class="trail glow" :d="live.d" /><path class="trail now" :d="live.d" :style="{ stroke: live.color }" /></template>
          </svg>
          <template v-if="box.w && !done">
            <div v-for="t in tiles" :key="t.key" class="tile" :class="{ alt: t.alt, open: cells.has(t.key), next: nextKey === t.key }" :style="t.style" @click="nextKey === t.key && openTile()"><span>？</span></div>
          </template>
          <img v-if="live" class="climber" :src="faces[live.team]" alt="" :style="{ transform: `translate(${live.x}px, ${live.y}px)` }">
          <div v-if="banner" :key="banner.rank" class="banner" :class="`is-${banner.team}`" aria-live="polite"><b>{{ banner.name }}</b><span>拿到</span><strong>{{ banner.gift }}</strong><span>號禮物</span></div>
        </div>
        <div class="bottoms">
          <button
            v-for="c in n" :key="c" type="button" class="slot" :class="slotClass(c - 1)" :style="{ '--c': colorOf(rankAt[c - 1]) }"
            :disabled="rankAt[c - 1] === undefined ? picked : !isOpen(rankAt[c - 1])" :aria-label="slotLabel(c - 1)"
            @click="choose(c - 1)" @mouseenter="hover(c - 1)" @mouseleave="focus = -1" @focus="hover(c - 1)" @blur="focus = -1"
          ><template v-if="rankAt[c - 1] === undefined">選</template><template v-else-if="n <= 8">{{ nameOf(gift.order[rankAt[c - 1]]) }}</template><span v-for="(w, i) in stacked(nameOf(gift.order[rankAt[c - 1]]))" v-else :key="i">{{ w }}</span></button>
        </div>
      </div>
    </div>

    <!-- 領獎名單 -->
    <ol v-else class="list" :style="{ '--rows': Math.ceil(n / listCols), '--cols': listCols }">
      <li v-for="(p, k) in gift.order" :key="k" :class="`is-${p.team}`"><i>第 {{ k + 1 }} 名</i><b>{{ nameOf(p) }}</b><strong>{{ giftOf(gift, k) }}</strong></li>
    </ol>

    <footer>
      <template v-if="stage === 'rank'">
        <button v-if="gift.shown < n || drum" ref="mainRef" type="button" class="px-btn primary big" @click="nextRank" @keydown="noRepeat">{{ drum ? '直接揭曉' : `公布第 ${n - gift.shown} 名` }}</button>
        <button v-else ref="mainRef" type="button" class="px-btn primary big" @click="toLadder" @keydown="noRepeat">開始選位置</button>
      </template>
      <template v-else-if="stage === 'ladder'">
        <template v-if="!picked">
          <button ref="mainRef" type="button" class="px-btn primary big" @click="random" @keydown="noRepeat">隨機選一條</button>
          <button type="button" class="px-btn" @click="randomAll">剩下的全部隨機</button>
        </template>
        <template v-else-if="!done">
          <button ref="mainRef" type="button" class="px-btn primary big" @click="climbing ? openTile() : nextUp()" @keydown="noRepeat">{{ moving ? '往上爬' : climbing ? '打開下一格' : `${nameOf(gift.order[current])} 上場` }}</button>
          <button v-if="climbing" type="button" class="px-btn" @click="skip">直接看結果</button>
        </template>
        <button v-else ref="mainRef" type="button" class="px-btn primary big" @click="stage = 'list'" @keydown="noRepeat">看領獎名單</button>
        <button v-if="gift.picks.length && !gift.opened && !climbing" type="button" class="px-btn" @click="undo">上一位重選</button>
      </template>
      <button v-else ref="mainRef" type="button" class="px-btn" @click="stage = 'ladder'">看格子圖</button>
      <button v-if="canAuto" type="button" class="px-btn" :aria-pressed="auto" @click="toggleAuto">{{ auto ? '停止自動' : '自動播放' }}</button>
    </footer>
    <canvas v-if="party" ref="partyRef" class="party" aria-hidden="true" />
  </div>
</template>

<script setup>
// 競賽結算後的交換禮物：由最後一名開始公布名次，第一名先選線，再逐一爬格子開獎。
// 每一步都先寫進 gift（存檔）才播動畫，中途重新整理不會重抽。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { climb, DRAW_POINTS, giftDone, giftOf, openNext, pickLine, pickRandom, undoPick, WIN_POINTS } from '@/data/giftDraw'
import { createCelebration, playFanfare } from '@/shared/pixel/celebrate'
import { createAudio } from '@/shared/arcade/audio'
import { assetUrl } from '@/utils/assetUrl'

const props = defineProps({ gift: { type: Object, required: true }, players: { type: Object, required: true } })
const emit = defineEmits(['close'])
const gift = props.gift
const n = gift.order.length
const COLORS = ['#ffc83a', '#5fe08a', '#ff7ab8', '#5ad8f0', '#ff8a3a', '#c08aff', '#d8f05a', '#ff6a6a', '#8ab4ff']
const faces = { red: assetUrl('/assets/G19/pixel/face1.png'), blue: assetUrl('/assets/G19/pixel/face2.png') }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const audio = createAudio()
const boardCols = Math.ceil(n / 9)
const listCols = Math.ceil(n / 8)

const nameOf = (p) => props.players[p.team][p.i]
// 線很多時名字直排：一字一行，連續數字放在同一行
const stacked = (name) => name.match(/\d{1,2}|\S/gu) ?? []
const colorOf = (rank) => (rank === undefined ? undefined : COLORS[rank % COLORS.length])
const recordOf = (p) => `${p.wins} 勝${p.draws ? ` ${p.draws} 平` : ''} ${p.losses} 敗`
const noRepeat = (e) => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault() }

const mainRef = ref(null)
const done = computed(() => giftDone(gift))
const picked = computed(() => gift.picks.length === n)
const stage = ref(done.value ? 'list' : gift.picks.length ? 'ladder' : 'rank')
const heading = computed(() => {
  if (stage.value === 'rank') return '個人得分排名'
  if (stage.value === 'list') return '拿著號碼領禮物'
  if (!picked.value) return `第 ${gift.picks.length + 1} 名 ${nameOf(gift.order[gift.picks.length])}，請選一條線`
  if (climbing.value) return `${nameOf(gift.order[current.value])} 往上爬，打開格子找路`
  return done.value ? '全部開獎完畢' : '爬格子抽禮物'
})
const focusMain = () => nextTick(() => mainRef.value?.focus({ preventScroll: true }))

// ---- 公布名次 ----
const drum = ref(false)
const drumName = ref('')
const spotRank = computed(() => n - gift.shown)
const spot = computed(() => gift.order[spotRank.value])
const isShown = (k) => k >= n - gift.shown + (drum.value ? 1 : 0)
let timer = 0

function nextRank() {
  audio.unlock()
  clearTimeout(timer)
  if (drum.value) { reveal(); return }
  if (gift.shown >= n) return
  gift.shown += 1
  if (calm) { reveal(); return }
  drum.value = true
  // 還沒公布的名字快速輪播；前三名鋪陳久一點
  const rest = gift.order.slice(0, spotRank.value + 1)
  const beats = spotRank.value === 0 ? 24 : spotRank.value < 3 ? 17 : 11
  let k = 0
  const beat = () => {
    if (k >= beats) { reveal(); return }
    drumName.value = rest.length > 1 ? nameOf(rest[k % rest.length]) : '？？？'
    audio.hiss({ t: 0.06, v: 0.12 + k * 0.012, f: 420, to: 240 })
    k += 1
    timer = setTimeout(beat, 90)
  }
  beat()
}
function reveal() {
  drum.value = false
  if (spotRank.value === 0) celebrate()
  else { audio.sfx.hit(0.5); audio.sfx.item() }
  focusMain()
  queueAuto()
}
function toLadder() {
  stage.value = 'ladder'
  auto.value = false
  focusMain()
}

// ---- 選位置 ----
const rankAt = computed(() => { const a = Array(n); gift.picks.forEach((c, k) => { a[c] = k }); return a })
function afterPick() {
  audio.unlock()
  audio.sfx.item()
  // 選完後焦點移到開獎按鈕
  if (picked.value) focusMain()
}
function choose(c) { if (pickLine(gift, c)) afterPick() }
function random() { if (pickRandom(gift)) afterPick() }
function randomAll() { while (pickRandom(gift)); afterPick() }
function undo() { undoPick(gift); focusMain() }

// ---- 開獎 ----
const climbing = ref(false)
const progress = ref(0)
const current = computed(() => n - 1 - gift.opened) // 正在爬或下一位上場的名次
const banner = ref(null)
const hitGift = ref(0)
const focus = ref(-1)
let raf = 0
const isOpen = (rank) => rank >= n - gift.opened
const winnerAt = computed(() => {
  const a = Array(n)
  if (picked.value) gift.order.forEach((p, k) => { if (isOpen(k)) a[giftOf(gift, k) - 1] = { name: nameOf(p), color: colorOf(k) } })
  return a
})
const slotClass = (c) => {
  const k = rankAt.value[c]
  return k === undefined ? 'free' : [`is-${gift.order[k].team}`, { now: climbing.value && k === current.value, open: isOpen(k) }]
}
const slotLabel = (c) => {
  const k = rankAt.value[c]
  if (k === undefined) return `選第 ${c + 1} 條線`
  return `第 ${c + 1} 條線，${nameOf(gift.order[k])}${isOpen(k) ? `，${giftOf(gift, k)} 號禮物` : ''}`
}
function hover(c) {
  const k = rankAt.value[c]
  focus.value = k !== undefined && isOpen(k) && !climbing.value ? k : -1
}

// 整張圖用格子蓋住，開過的格子就一直開著，後面的人直接走過去。按一次開一格，走到下一個還蓋著的格子就停下來。
// 路線在選完位置時就決定了，這裡只是逐格揭曉；爬到頂才寫入 gift，中途重新整理會讓同一位重爬一次。
const fresh = ref(new Set()) // 正在爬的人開的格子
const cells = computed(() => {
  const all = new Set(fresh.value)
  if (picked.value && box.value.w) gift.order.forEach((_, rank) => { if (isOpen(rank)) routeOf(rank).stops.forEach((s) => all.add(s.key)) })
  return all
})
const stopAt = ref(0) // 正停在哪一格前面
const moving = ref(false)
const BANDS = n > 20 ? 3 : 4
const nextKey = computed(() => (climbing.value && !moving.value ? route.value?.stops[stopAt.value]?.key : null))

function nextUp() {
  audio.unlock()
  clearTimeout(timer)
  if (climbing.value || done.value || !box.value.w) return
  banner.value = null
  hitGift.value = 0
  focus.value = -1
  fresh.value = new Set()
  stopAt.value = 0
  climbing.value = true
  progress.value = route.value.stops[0].at
  audio.sfx.jump()
  // 腳下那格已經開過就直接出發
  if (cells.value.has(route.value.stops[0].key)) walk()
  else queueAuto(900)
}
function openTile() {
  if (!climbing.value || moving.value) return
  audio.unlock()
  clearTimeout(timer)
  walk()
}
function walk() {
  const { stops } = route.value
  const uncover = (i) => { if (!cells.value.has(stops[i].key)) { fresh.value.add(stops[i].key); audio.sfx.grab() } }
  uncover(stopAt.value)
  // 人多時同一層的格子連著開，只在每一層停下來
  let next = stopAt.value + 1
  const passes = (i) => cells.value.has(stops[i].key) || (n > 8 && stops[i].band === stops[i - 1].band)
  const goal = () => stops[next]?.at ?? 1
  if (stops[stopAt.value].band === BANDS - 1) audio.tone({ f: 180, to: 520, t: 0.5, type: 'sawtooth', v: 0.08 })
  moving.value = true
  let last = 0
  const step = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    progress.value = calm ? goal() : Math.min(goal(), progress.value + dt / (n > 20 ? 2.6 : 4))
    while (progress.value >= goal() && next < stops.length && passes(next)) { uncover(next); next += 1 }
    if (progress.value < goal()) { raf = requestAnimationFrame(step); return }
    moving.value = false
    if (next >= stops.length) { arrive(); return }
    stopAt.value = next
    audio.tone({ f: 330 * 2 ** (Math.min(next, 18) / 12), t: 0.14, type: 'square', v: 0.1 })
    queueAuto(650)
  }
  raf = requestAnimationFrame(step)
}
function skip() {
  route.value.stops.forEach((s) => fresh.value.add(s.key))
  arrive()
}
function arrive() {
  cancelAnimationFrame(raf)
  clearTimeout(timer)
  moving.value = false
  climbing.value = false
  const rank = openNext(gift)
  const p = gift.order[rank]
  hitGift.value = giftOf(gift, rank)
  banner.value = { rank, team: p.team, name: nameOf(p), gift: hitGift.value }
  if (done.value) celebrate()
  else { audio.sfx.hit(0.7); audio.sfx.win() }
  focusMain()
  queueAuto()
}

// ---- 格子圖的繪製 ----
const fieldRef = ref(null)
const box = ref({ w: 0, h: 0 })
const observer = new ResizeObserver(([e]) => { box.value = { w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) } })
watch(fieldRef, (el, old) => { if (old) observer.unobserve(old); if (el) observer.observe(el) })
const px = (c) => Math.round((c + 0.5) * box.value.w / n)
// 橫線高度稍微錯開，看起來像手畫的；錯開幅度小於半列，不會改變順序
const EDGE = 24 // 上下各留一小段不蓋，看得到線頭
const yAt = (row) => Math.round(EDGE + (box.value.h - EDGE * 2) * (1 - row / (gift.rows.length + 1)))
const py = (r, left) => yAt(r + 1 + (((left * 7 + r * 13) % 5) - 2) * 0.12)
// 第 b 層的下緣，落在兩列橫線之間，橫線不會壓在格子邊上
const floorY = (b) => yAt(b <= 0 ? 0 : b >= BANDS ? gift.rows.length + 1 : Math.round((b * gift.rows.length) / BANDS) + 0.5)
const tiles = computed(() => {
  const list = []
  const edge = (c) => Math.round((c * box.value.w) / n)
  for (let b = 0; b < BANDS; b += 1) for (let c = 0; c < n; c += 1) {
    list.push({ key: `${b}-${c}`, alt: (b + c) % 2 === 1, style: { left: `${edge(c)}px`, width: `${edge(c + 1) - edge(c)}px`, top: `${floorY(b + 1)}px`, height: `${floorY(b) - floorY(b + 1)}px` } })
  }
  return list
})

// 完整路線：折線頂點、每個頂點的累計長度比例
function routeOf(rank) {
  const from = gift.picks[rank]
  const { steps, end } = climb(gift.rows, from)
  const pts = [[px(from), box.value.h]]
  steps.forEach((s) => { const y = py(s.r, s.left); pts.push([px(s.from), y], [px(s.to), y]) })
  pts.push([px(end), 0])
  const len = [0]
  for (let i = 1; i < pts.length; i += 1) len.push(len[i - 1] + Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]))
  const all = len.at(-1) || 1
  const at = len.map((v) => v / all)
  // stops：依序進入的格子，以及走到格子邊緣時的長度比例
  const stops = []
  let band = -1
  let col = from
  for (let i = 1; i < pts.length; i += 1) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    if (y0 === y1) {
      col = steps[(i - 2) / 2].to
      stops.push({ key: `${band}-${col}`, band, at: (len[i - 1] + Math.abs(x1 - x0) / 2) / all })
    }
    while (y0 !== y1 && band + 1 < BANDS && y1 < floorY(band + 1)) {
      band += 1
      stops.push({ key: `${band}-${col}`, band, at: (len[i - 1] + y0 - floorY(band)) / all })
    }
  }
  return { pts, at, stops }
}
const toPath = (pts) => `M${pts.map((p) => p.join(' ')).join('L')}`
const trails = computed(() => {
  if (!picked.value || !box.value.w) return []
  return gift.order.map((_, rank) => rank).filter(isOpen).map((rank) => ({ rank, color: colorOf(rank), d: toPath(routeOf(rank).pts) }))
})
const route = computed(() => (climbing.value && box.value.w ? routeOf(current.value) : null))
const live = computed(() => {
  if (!route.value) return null
  const { pts, at } = route.value
  const i = Math.max(1, at.findIndex((v) => v >= progress.value))
  const k = (progress.value - at[i - 1]) / (at[i] - at[i - 1] || 1)
  const head = [0, 1].map((j) => Math.round(pts[i - 1][j] + (pts[i][j] - pts[i - 1][j]) * k))
  const rank = current.value
  return { d: toPath([...pts.slice(0, i), head]), x: head[0], y: head[1], color: colorOf(rank), team: gift.order[rank].team }
})
// 以目前位置和上面剩下的列數推算還搆得到的禮物，搆不到的變暗
const chance = computed(() => {
  if (!live.value) return null
  const { x, y } = live.value
  const left = gift.rows.filter((_, r) => yAt(r + 1.24) <= y).length
  const col = (x * n) / box.value.w - 0.5
  return new Set(gift.order.map((_, g) => g).filter((g) => !winnerAt.value[g] && Math.abs(g - col) <= left + 0.51))
})
const grid = computed(() => {
  const { w, h } = box.value
  if (!w) return ''
  let d = ''
  for (let c = 0; c < n; c += 1) d += `M${px(c)} 0V${h}`
  gift.rows.forEach((row, r) => row.forEach((c) => { d += `M${px(c)} ${py(r, c)}H${px(c + 1)}` }))
  return d
})

// ---- 自動播放與慶祝 ----
const auto = ref(false)
const canAuto = computed(() => (stage.value === 'rank' ? gift.shown < n || drum.value : stage.value === 'ladder' && picked.value && !done.value))
function advance() {
  if (stage.value === 'rank') { if (gift.shown < n) nextRank(); else auto.value = false } else if (climbing.value) openTile(); else if (stage.value === 'ladder' && !done.value) nextUp(); else auto.value = false
}
function queueAuto(wait = 2200) {
  clearTimeout(timer)
  if (auto.value) timer = setTimeout(advance, wait)
}
function toggleAuto() {
  auto.value = !auto.value
  if (drum.value || moving.value) return
  clearTimeout(timer)
  if (auto.value) advance()
}

const party = ref(false)
const partyRef = ref(null)
let show = null
let partyTimer = 0
async function celebrate() {
  playFanfare(audio)
  if (calm) return
  endParty()
  party.value = true
  await nextTick()
  if (!partyRef.value) return
  show = createCelebration(partyRef.value, { winner: -1 })
  partyTimer = setTimeout(endParty, 6500)
}
function endParty() {
  clearTimeout(partyTimer)
  show?.dispose()
  show = null
  party.value = false
}
watch(stage, endParty)

const onKey = (e) => { if (e.key === 'Escape') emit('close') }
onMounted(() => {
  window.addEventListener('keydown', onKey)
  focusMain()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  clearTimeout(timer)
  cancelAnimationFrame(raf)
  observer.disconnect()
  endParty()
  audio.dispose()
})
</script>

<style scoped>
.gift { position: fixed; inset: 0; z-index: 1000; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 20px 28px; background: var(--panel); }
header, footer { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 16px; }
header { justify-content: space-between; flex-wrap: nowrap; }
h2 { font: 900 clamp(24px, 4.4vh, 42px)/1.2 var(--display); color: var(--gold); -webkit-text-stroke: 6px var(--ink); paint-order: stroke fill; }
header .px-btn { flex: none; }
footer { min-height: 60px; }
ol { list-style: none; }

.rank { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 28px; min-height: 0; }
.spot { display: grid; align-content: center; justify-items: center; gap: 2vh; padding: 20px; text-align: center; background: var(--deep, var(--well)); border: 3px solid var(--ink); }
.spot.first { box-shadow: inset 0 0 0 6px var(--gold); }
.spot small { font: 900 clamp(22px, 4.4vh, 40px)/1 var(--display); color: var(--gold); }
.spot b { font: 900 clamp(36px, 5.4vw, 92px)/1.15 var(--display); overflow-wrap: anywhere; -webkit-text-stroke: 10px var(--ink); paint-order: stroke fill; animation: slam 0.3s steps(6); }
.spot.drum b { animation: none; color: var(--dim); }
.spot p { font-size: clamp(16px, 2.6vh, 24px); font-weight: 700; }
.spot strong { font: 900 1.8em/1 var(--display); color: var(--gold); }
.spot span { margin-left: 1em; }
.board, .list { display: grid; grid-auto-flow: column; grid-template-rows: repeat(var(--rows), minmax(0, 1fr)); grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 6px 10px; min-height: 0; }
.board li { display: flex; align-items: center; gap: 0.5em; min-width: 0; max-height: 72px; padding: 0 0.6em 0 0; font: 900 clamp(13px, calc(26px - var(--cols) * 3px), 23px)/1.2 var(--display); color: var(--line); background: var(--well); border: 3px solid var(--ink); }
.board li.on { color: var(--paper); background: var(--deep); animation: rise 0.25s steps(5); }
.board i { align-self: stretch; flex: 0 0 2.1em; display: grid; place-items: center; font-style: normal; color: var(--ink); background: var(--line); }
.board .on i { background: var(--team); }
.board b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.board em { flex: none; padding: 2px 6px; font-style: normal; font-size: 0.65em; color: var(--ink); background: var(--dim); }
.board span { flex: none; color: var(--gold); }
/* 人很多時只留名次與名字，得分看左邊大字 */
.dense { gap: 6px; }
.dense li { gap: 4px; padding: 0; font-size: 12px; }
.dense :is(em, span) { display: none; }
.dense i { flex-basis: 1.9em; }

.scroll { min-height: 0; overflow-x: auto; overflow-y: hidden; }
.ladder { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100%; }
.tops, .bottoms { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); }
.top { position: relative; display: grid; justify-items: center; align-content: start; }
.top svg { width: min(92%, 9.5vh); aspect-ratio: 1; }
.top .k { fill: var(--ink); }
.top .b { fill: #6a4ab0; }
.top .r { fill: #b9a8dc; }
.top.open .b { fill: var(--c); }
.top.open .r { fill: #fff4e0; }
.top b { order: -1; margin-bottom: 4px; font: 900 clamp(13px, min(4.6vh, calc(60vw / var(--n))), 42px)/1 var(--display); -webkit-text-stroke: 0.24em var(--ink); paint-order: stroke fill; }
.top span { height: 1.5em; max-width: 100%; font: 900 clamp(13px, 2.4vh, 20px)/1.5 var(--display); color: var(--c); white-space: nowrap; }
.top.hit svg { animation: bump 0.5s steps(8); }
.field { position: relative; min-height: 0; }
.field svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
path { fill: none; }
.top path { fill: inherit; }
.edge { stroke: var(--ink); stroke-width: 12; stroke-linecap: square; }
.line { stroke: #5d4a94; stroke-width: 6; stroke-linecap: square; }
.trail { stroke-width: 6; stroke-linecap: square; }
.trail.glow { stroke: #fff4e0; stroke-width: 14; }
.trail.now { stroke-width: 8; }
.wide .edge { stroke-width: 8; }
.wide :is(.line, .trail) { stroke-width: 4; }
.wide .trail.glow { stroke-width: 10; }
.climber { z-index: 2; position: absolute; left: -26px; top: -26px; width: 52px; height: 52px; object-fit: contain; image-rendering: pixelated; pointer-events: none; }
.tile { position: absolute; display: grid; place-items: center; background: #3a2870; border: 3px solid var(--ink); box-shadow: inset 0 4px 0 #6a4ab0, inset 0 -4px 0 #251848; transition: transform 0.22s steps(5), opacity 0.22s steps(5); }
.tile.alt { background: #46318a; }
.tile span { font: 900 clamp(12px, min(5vh, calc(40vw / var(--n))), 40px)/1 var(--display); color: #7a5cc4; }
.tile.next { z-index: 1; cursor: pointer; background: var(--gold); box-shadow: inset 0 4px 0 #fff0b8, inset 0 -4px 0 #b8641c; animation: beckon 0.7s steps(1) infinite; }
.tile.next span { color: var(--ink); }
.tile.open { transform: scale(1.25) rotate(8deg); opacity: 0; pointer-events: none; }
.wide .tile { border-width: 2px; }
.top.out { opacity: 0.3; }
.top.open.out { opacity: 0.45; }
.banner { z-index: 3; position: absolute; top: 50%; left: 50%; translate: -50% -50%; display: flex; align-items: center; gap: 0.5em; padding: 0.3em 0.9em; font: 900 clamp(20px, 3.4vh, 34px)/1.3 var(--display); white-space: nowrap; background: var(--deep); border: 4px solid var(--ink); box-shadow: 0 0 0 4px var(--gold); pointer-events: none; animation: slam 0.3s steps(6); }
.banner strong { font-size: 2em; line-height: 1; color: var(--gold); }

.slot { min-width: 0; margin: 0 3px; min-height: 46px; padding: 6px 2px; font: 900 clamp(14px, 2.4vh, 20px)/1.25 var(--display); color: var(--paper); background: var(--deep); border: 3px solid var(--ink); overflow: hidden; overflow-wrap: anywhere; }
.wide .slot { display: grid; place-content: center; justify-items: center; height: 158px; margin: 0 1px; padding: 0; white-space: nowrap; font-size: clamp(12px, calc(46vw / var(--n)), 17px); line-height: 1.12; }
.slot.free { color: var(--ink); background: var(--gold); }
.slot.free:hover:not(:disabled) { filter: brightness(1.15); }
.slot:disabled { cursor: default; }
.slot.open { border-top: 6px solid var(--c); }
.slot.now { color: var(--ink); background: var(--gold); }

.list { align-content: center; padding: 0; }
.list li { display: flex; align-items: center; gap: 0.6em; min-width: 0; max-height: 96px; padding: 0 0 0 0.7em; font: 900 clamp(14px, calc(36px - var(--cols) * 5px), 30px)/1.2 var(--display); background: var(--deep); border: 3px solid var(--ink); }
.list i { flex: none; font-style: normal; font-size: 0.62em; color: var(--team); }
.list b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.list strong { align-self: stretch; flex: 0 0 2.4em; display: grid; place-items: center; font-size: 1.2em; color: var(--ink); background: var(--gold); }
.party { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; pointer-events: none; }

@media (max-width: 860px) {
  .gift { padding: 14px; }
  .rank { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
}
@keyframes slam { from { scale: 2.6; opacity: 0; } 70% { scale: 0.9; } }
@keyframes rise { from { transform: translateY(60%); } }
@keyframes beckon { 50% { filter: brightness(1.25); } }
@keyframes bump { 20% { transform: translateY(-14px) scale(1.25); } 45% { transform: none; } 65% { transform: translateY(-6px); } }
@media (prefers-reduced-motion: reduce) { .gift * { animation: none !important; } }
</style>
