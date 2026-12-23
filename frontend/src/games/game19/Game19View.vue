<template>
  <main ref="rootRef" class="brawl" :class="{ frenzy: hud.frenzy }">
    <header class="bar">
      <RouterLink to="/" class="chip">返回遊戲廳</RouterLink>
      <h1>平台爭霸</h1>
      <div class="bar-actions">
        <button type="button" class="chip" :aria-pressed="muted" @click="toggleMute">{{ muted ? '開啟聲音' : '靜音' }}</button>
        <button v-if="canFullscreen" type="button" class="chip" @click="toggleFullscreen">{{ isFull ? '離開全螢幕' : '全螢幕' }}</button>
      </div>
    </header>

    <section ref="stageRef" class="stage">
      <canvas ref="canvasRef" aria-label="平台爭霸對戰畫面" />

      <template v-if="screen !== 'intro' && !error">
        <div v-show="screen !== 'result'" class="clock" :class="{ hurry: hud.frenzy }">{{ hud.sudden ? '驟死' : hud.left }}</div>

        <div v-for="p in 2" v-show="screen !== 'result'" :key="p" class="plate" :class="`plate-${p}`">
          <div class="plate-name">
            {{ p === 2 && vsBot ? '電腦' : `玩家 ${p}` }}
            <span v-if="streak[p - 1] > 1" class="streak">{{ streak[p - 1] }} 連勝</span>
          </div>
          <div :key="hud.bump[p - 1]" class="pct" :class="{ jolt: hud.bump[p - 1] }" :style="{ color: pctColor(hud.dmg[p - 1]) }">
            {{ hud.dmg[p - 1] }}<small>%</small>
          </div>
          <div class="gauge" :class="{ full: hud.gauge[p - 1] >= 100 }" role="meter" aria-label="必殺技能量" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="hud.gauge[p - 1]">
            <i :style="{ transform: `scaleX(${hud.gauge[p - 1] / 100})` }" />
            <span v-if="hud.gauge[p - 1] >= 100">必殺 {{ SUPER_KEYS[p - 1] }}</span>
          </div>
          <div class="lives" :aria-label="`剩餘 ${hud.stocks[p - 1]} 條命`">
            <i v-for="n in RULES.stocks" :key="n" :class="{ gone: n > hud.stocks[p - 1] }" />
          </div>
        </div>

        <div v-if="hud.combo > 1" :key="`c${hud.combo}${hud.comboId}`" class="combo" :class="`combo-${hud.comboId + 1}`">
          {{ hud.combo }} 連擊
        </div>
        <div v-if="cutin.name" :key="`s${cutin.key}`" class="cutin" :class="`cutin-${cutin.id + 1}`">{{ cutin.name }}</div>
        <div v-if="callout.text" :key="callout.key" class="callout" :class="callout.kind">{{ callout.text }}</div>
      </template>

      <div v-if="screen === 'intro' && !error" class="panel">
        <h2>把對手打飛出場</h2>
        <p>傷害 % 越高飛得越遠。每人 {{ RULES.stocks }} 條命，最後留在島上的人獲勝。</p>
        <div class="keys">
          <section v-for="(c, i) in CONTROLS" :key="i" :class="`keys-${i + 1}`">
            <h3>玩家 {{ i + 1 }}</h3>
            <dl>
              <div v-for="row in c" :key="row[1]"><dt><kbd v-for="k in row[0]" :key="k">{{ k }}</kbd></dt><dd>{{ row[1] }}</dd></div>
            </dl>
          </section>
        </div>
        <div class="actions">
          <button type="button" class="go" :disabled="!ready" @click="start(false)">{{ ready ? '雙人對戰' : '載入中' }}</button>
          <button type="button" class="go second" :disabled="!ready" @click="start(true)">單人練習</button>
        </div>
      </div>

      <div v-else-if="screen === 'paused'" class="panel small">
        <h2>暫停中</h2>
        <div class="actions">
          <button ref="resumeRef" type="button" class="go" @click="resume">繼續對戰</button>
          <button type="button" class="go second" @click="start(vsBot)">重新開始</button>
        </div>
      </div>

      <div v-else-if="screen === 'result'" class="panel result" :class="`win-${result.winner + 1}`">
        <h2>{{ result.title }}</h2>
        <table>
          <thead><tr><th scope="col">玩家 1</th><td /><th scope="col">{{ vsBot ? '電腦' : '玩家 2' }}</th></tr></thead>
          <tbody>
            <tr v-for="r in result.rows" :key="r.label">
              <td :class="{ best: r.a > r.b }">{{ r.a }}</td><th scope="row">{{ r.label }}</th><td :class="{ best: r.b > r.a }">{{ r.b }}</td>
            </tr>
          </tbody>
        </table>
        <div class="actions">
          <button ref="againRef" type="button" class="go" @click="start(vsBot)">再戰一場</button>
          <button type="button" class="go second" @click="toIntro">操作說明</button>
        </div>
      </div>

      <div v-if="error" class="panel small">
        <h2>無法啟動 3D 畫面</h2>
        <p>{{ error }}</p>
      </div>
    </section>

    <section class="below">
      <div>
        <h2>打贏的訣竅</h2>
        <ul>
          <li>對手揮拳的瞬間按「下」是<strong>完美格擋</strong>，會讓對手暈眩。</li>
          <li>蓄滿的重拳能打破防禦，但蓄力時容易被快拳打斷。</li>
          <li>打人和挨打都會累積能量，集滿後同時按攻擊和重拳放<strong>必殺技</strong>。能量在掉命後會保留。</li>
          <li>掉到島邊會<strong>抓住邊緣</strong>：往內推爬上去，按跳躍跳上去，按「下」放手。</li>
          <li>飛得更遠時，用二段跳加重拳往上衝回來。掉到畫面底部就少一條命，再從雲朵上重新登場。</li>
        </ul>
      </div>
      <div>
        <div class="rec-head">
          <h2>最近戰績</h2>
          <button v-if="records.length" type="button" class="chip" @click="onClearRecords">清除</button>
        </div>
        <ol v-if="records.length">
          <li v-for="(r, i) in records" :key="i"><span>{{ r.winner }}</span><b>{{ r.scoreP1 }} : {{ r.scoreP2 }}</b><time>{{ formatDate(r.date) }}</time></li>
        </ol>
        <p v-else>打完第一場雙人對戰後，戰績會出現在這裡。</p>
      </div>
    </section>
  </main>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { clearGame19Records, fetchGame19Store, saveGame19Record } from './game19Storage'
import { recordGameResult } from '@/data/lobbyScore'
import { createLoop } from '@/shared/arcade/loop'
import { createInput } from '@/shared/arcade/input'
import { createAudio } from '@/shared/arcade/audio'
import { createSim, kosOf, RULES } from './sim'
import { createBot } from './bot'
import { createScene, loadThree } from './render/scene'

const BINDINGS = [
  { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], jump: ['KeyW'], attack: ['KeyF'], power: ['KeyG'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], jump: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'] }
]
const CONTROLS = [
  [[['A', 'D'], '移動'], [['W'], '跳躍，空中可再跳一次'], [['F'], '攻擊，連按三下是連段'], [['G'], '按住蓄力，放開出重拳'], [['S'], '防禦'], [['S', 'F'], '地面上勾拳，空中下踩'], [['S', 'G'], '地面衝擊波'], [['F', 'G'], '能量滿時同時按：必殺技']],
  [[['←', '→'], '移動'], [['↑'], '跳躍，空中可再跳一次'], [['.'], '攻擊，連按三下是連段'], [['/'], '按住蓄力，放開出重拳'], [['↓'], '防禦'], [['↓', '.'], '地面上勾拳，空中下踩'], [['↓', '/'], '地面衝擊波'], [['.', '/'], '能量滿時同時按：必殺技']]
]

const SUPER_KEYS = ['F+G', '.+/']
const SUPER_NAMES = ['櫻花百裂拳', '蒼雷光砲']

const rootRef = ref(null)
const stageRef = ref(null)
const canvasRef = ref(null)
const resumeRef = ref(null)
const againRef = ref(null)
const screen = ref('intro') // intro | playing | paused | result
const ready = ref(false)
const error = ref('')
const vsBot = ref(false)
const muted = ref(false)
const isFull = ref(false)
const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled
const records = ref([])
const streak = reactive([0, 0])
const result = reactive({ winner: -1, title: '', rows: [] })
const cutin = reactive({ name: '', id: 0, key: 0 })
const callout = reactive({ text: '', kind: '', key: 0 })
const freshHud = () => ({ left: RULES.seconds, frenzy: false, sudden: false, dmg: [0, 0], stocks: [RULES.stocks, RULES.stocks], gauge: [0, 0], bump: [0, 0], combo: 0, comboId: 0 })
const hud = reactive(freshHud())

let sim = createSim()
let view = null
let input = null
let loop = null
let observer = null
let alive = true
let bots = [createBot(0, { level: 0.5 }), createBot(1, { level: 0.5 })]
const audio = createAudio()
const timers = new Set()

function later(fn, ms) {
  const t = setTimeout(() => { timers.delete(t); fn() }, ms)
  timers.add(t)
}

function say(text, kind = '', ms = 900) {
  callout.text = text
  callout.kind = kind
  callout.key += 1
  const key = callout.key
  later(() => { if (callout.key === key) callout.text = '' }, ms)
}

function start(bot) {
  timers.forEach(clearTimeout)
  timers.clear()
  if (bot !== vsBot.value) streak.splice(0, 2, 0, 0)
  vsBot.value = bot
  audio.unlock()
  sim = createSim({ seed: Math.floor(Math.random() * 1e9) })
  bots = [null, bot ? createBot(1, { level: 0.55 }) : null]
  Object.assign(hud, freshHud())
  callout.text = ''
  cutin.name = ''
  input.clear()
  loop.reset()
  loop.paused = false
  screen.value = 'playing'
  document.activeElement?.blur?.()
  audio.setHot(false)
  audio.stopMusic()
  audio.startMusic()
  say('3', 'count', 780)
  audio.sfx.tick()
}

function toIntro() {
  audio.stopMusic()
  sim = createSim()
  bots = [createBot(0, { level: 0.5 }), createBot(1, { level: 0.5 })]
  screen.value = 'intro'
}

function pause() {
  if (screen.value !== 'playing' || sim.phase === 'over') return
  loop.paused = true
  audio.stopMusic()
  screen.value = 'paused'
  nextTick(() => resumeRef.value?.focus())
}

function resume() {
  input.clear()
  loop.reset()
  loop.paused = false
  audio.unlock()
  audio.startMusic()
  screen.value = 'playing'
  document.activeElement?.blur?.()
}

// 特效音量與手把震動都依打擊強度變化
function handle(e) {
  view.event(e, sim)
  if (screen.value !== 'playing') return
  const s = audio.sfx
  switch (e.type) {
    case 'count': say(String(e.n), 'count', 780); s.tick(); break
    case 'go': say('開打！', 'start'); s.go(); break
    case 'jump': e.air ? s.doubleJump() : s.jump(); break
    case 'land': s.land(); break
    case 'swing': e.move === 'smash' || e.move === 'jab3' ? s.bigSwing() : s.swing(); break
    case 'charge': s.charge(e.lv); break
    case 'hit':
      s.hit(e.k)
      hud.bump[e.id] += 1
      if (e.by >= 0) {
        hud.combo = e.combo
        hud.comboId = e.by
        const n = hud.bump[e.id]
        later(() => { if (hud.bump[e.id] === n) hud.combo = 0 }, 1100)
      }
      input.rumble(e.id, 0.3 + e.k * 0.7, 80 + e.k * 260)
      break
    case 'guard': s.guard(); break
    case 'parry': s.parry(); loop.slowMo(0.3, 0.35); break
    case 'clash': s.clash(); input.rumble(0, 0.7, 150); input.rumble(1, 0.7, 150); break
    case 'guardBreak': s.guardBreak(); break
    case 'bombHit': s.hit(0.4); break
    case 'boom': s.boom(); break
    case 'item': s.item(); break
    case 'glove': s.item(); break
    case 'slam': case 'bounce': s.hit(0.3); break
    case 'frenzy': say('狂熱時間！', 'hot', 1500); audio.setHot(true); s.go(); break
    case 'sudden': say('驟死戰！', 'hot', 1700); s.go(); break
    case 'super': {
      s.superStart()
      cutin.name = SUPER_NAMES[e.id]
      cutin.id = e.id
      cutin.key += 1
      const key = cutin.key
      later(() => { if (cutin.key === key) cutin.name = '' }, 1000)
      break
    }
    case 'superTick':
      s.rush(e.n)
      hud.bump[e.id] += 1
      hud.combo = e.combo
      hud.comboId = e.by
      break
    case 'beam': s.beam(); break
    case 'gaugeFull': s.full(); break
    case 'wave': s.bigSwing(); s.hit(0.2); break
    case 'hang': s.grab(); break
    case 'armor': s.guard(); break
    case 'downed': s.hit(0.25); break
    case 'ko':
      if (!e.last) say(e.fell ? '掉出場外！' : '擊飛出場！', 'lost', 1000)
      if (e.fell) s.fall()
      s.ko()
      input.rumble(e.id, 1, 500)
      if (e.last) loop.slowMo(0.22, 1.3)
      else loop.slowMo(0.45, 0.35)
      break
    case 'over': finish(); break
    default:
  }
}

function finish() {
  const w = sim.winner
  say(w < 0 ? '平手！' : 'K.O.！', 'start', 1900)
  const names = ['玩家 1', vsBot.value ? '電腦' : '玩家 2']
  const [a, b] = sim.fighters.map((f) => f.stats)
  const scores = [kosOf(sim, 0), kosOf(sim, 1)]
  result.winner = w
  result.title = w < 0 ? '平手' : `${names[w]} 獲勝`
  result.rows = [
    { label: '擊落', a: scores[0], b: scores[1] },
    { label: '總傷害', a: Math.round(a.dealt), b: Math.round(b.dealt) },
    { label: '最長連擊', a: a.maxCombo, b: b.maxCombo },
    { label: '完美格擋', a: a.parries, b: b.parries },
    { label: '必殺技', a: a.supers, b: b.supers }
  ]
  if (w >= 0) {
    streak[w] += 1
    streak[1 - w] = 0
  }
  const finished = sim
  later(() => { audio.stopMusic(); audio.sfx.win() }, 900)
  later(() => {
    if (sim !== finished) return
    screen.value = 'result'
    nextTick(() => againRef.value?.focus({ preventScroll: true }))
  }, 2600)
  // 練習不列入大廳比分與戰績
  if (!vsBot.value) save(w, scores)
}

async function save(w, scores) {
  recordGameResult('/game19', w === 0 ? 'p1' : w === 1 ? 'p2' : 'draw')
  try {
    const store = await saveGame19Record({
      winner: w === 0 ? '玩家 1 獲勝' : w === 1 ? '玩家 2 獲勝' : '平手',
      scoreP1: scores[0], scoreP2: scores[1], date: new Date().toISOString()
    })
    records.value = store.records
  } catch (err) {
    console.warn('戰績儲存失敗', err)
  }
}

function step() {
  const player = input.read()
  sim.step(player.map((p, i) => (bots[i] ? bots[i](sim) : p)))
  if (sim.events.length) {
    const list = sim.events
    sim.events = []
    list.forEach(handle)
  }
  // 首頁背景的示範對戰會一直循環
  if (screen.value === 'intro' && sim.phase === 'over') sim = createSim({ seed: Math.floor(Math.random() * 1e9) })
}

function frame(dt, alpha, real) {
  view.frame(sim, dt, alpha, real)
  if (screen.value !== 'playing') return
  // Vue 只會在數值真的改變時更新 DOM
  hud.left = Math.ceil(sim.left)
  hud.frenzy = sim.frenzy
  hud.sudden = sim.sudden
  sim.fighters.forEach((f, i) => {
    hud.dmg[i] = Math.round(f.damage)
    hud.gauge[i] = Math.floor(f.gauge)
    hud.stocks[i] = Math.max(0, f.stocks)
  })
}

function pctColor(d) {
  const stops = [[255, 248, 238], [255, 210, 74], [255, 122, 60], [235, 40, 72]]
  const t = Math.min(2.999, d / 50)
  const i = Math.floor(t)
  return `rgb(${stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * (t - i))).join(' ')})`
}

function toggleMute() {
  muted.value = !muted.value
  audio.setMuted(muted.value)
}
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else rootRef.value.requestFullscreen?.()
}
const onFull = () => { isFull.value = !!document.fullscreenElement }
function onKey(e) {
  if (e.code !== 'KeyP' && e.code !== 'Escape') return
  if (screen.value === 'playing') pause()
  else if (screen.value === 'paused') resume()
}

async function onClearRecords() {
  records.value = (await clearGame19Records()).records
}
function formatDate(iso) {
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

onMounted(async () => {
  muted.value = audio.muted
  document.addEventListener('fullscreenchange', onFull)
  window.addEventListener('keydown', onKey)
  fetchGame19Store().then((s) => { records.value = s.records }).catch((err) => console.warn('戰績讀取失敗', err))
  try {
    const THREE = await loadThree()
    if (!alive) return
    view = createScene(THREE, canvasRef.value, { calm: matchMedia('(prefers-reduced-motion: reduce)').matches })
  } catch (err) {
    console.error(err)
    error.value = '請確認瀏覽器已開啟 WebGL（硬體加速），再重新整理頁面。'
    return
  }
  const fit = () => {
    const { clientWidth: w, clientHeight: h } = stageRef.value
    if (w && h) view.resize(w, h, Math.min(window.devicePixelRatio || 1, 2))
  }
  observer = new ResizeObserver(fit)
  observer.observe(stageRef.value)
  fit()
  input = createInput(BINDINGS, { onBlur: pause })
  loop = createLoop({ onStep: step, onFrame: frame })
  loop.start()
  ready.value = true
  if (import.meta.env.DEV) window.__game19 = { get sim() { return sim }, view, loop, start, setBots: (b) => { bots = b }, createBot, tick(n) { for (let i = 0; i < n; i += 1) step(); frame(n / 120, 1, n / 120) } }
})

onBeforeUnmount(() => {
  alive = false
  timers.forEach(clearTimeout)
  loop?.stop()
  input?.dispose()
  observer?.disconnect()
  audio.dispose()
  view?.dispose()
  document.removeEventListener('fullscreenchange', onFull)
  window.removeEventListener('keydown', onKey)
})
</script>

<style scoped>
.brawl {
  --ink: #3a2440;
  --paper: #fff8ee;
  --p1: #ff5f93;
  --p2: #3f9dff;
  --gold: #ffd24a;
  min-height: 100vh;
  padding: 14px clamp(12px, 2vw, 28px) 40px;
  background: #56407e;
  color: var(--paper);
  font-family: 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', system-ui, sans-serif;
}
.brawl:fullscreen { overflow: auto; }
.bar { display: flex; align-items: center; gap: 16px; max-width: 1500px; margin: 0 auto 12px; }
.bar h1 { margin: 0; font-size: 24px; font-weight: 900; letter-spacing: 0.04em; }
.bar-actions { margin-left: auto; display: flex; gap: 8px; }
.chip {
  padding: 7px 14px; border: 2px solid var(--ink); border-radius: 10px; background: #7a62ab; color: var(--paper);
  font-family: inherit; font-weight: 700; font-size: 14px; line-height: 1.2; text-decoration: none; cursor: pointer;
}
.chip:hover { background: #8f77c2; }
:is(.chip, .go):focus-visible { outline: 4px solid var(--gold); outline-offset: 2px; }

.stage {
  position: relative; overflow: hidden; max-width: 1500px; margin: 0 auto; aspect-ratio: 16 / 9; max-height: calc(100vh - 84px); width: 100%;
  border: 4px solid var(--ink); border-radius: 18px; background: #6b4f9c; container-type: size;
}
canvas { display: block; width: 100%; height: 100%; }

/* HUD 用墨線貼紙風格，尺寸跟著舞台縮放 */
.clock, .pct, .callout, .combo, .plate-name { -webkit-text-stroke: var(--w, 0.9cqh) var(--ink); paint-order: stroke fill; font-weight: 900; line-height: 1; }
.clock { position: absolute; top: 3cqh; left: 50%; transform: translateX(-50%); font-size: 8.5cqh; font-variant-numeric: tabular-nums; --w: 1.6cqh; }
.clock.hurry { color: var(--gold); animation: throb 0.5s infinite alternate; }
.plate { position: absolute; bottom: 3cqh; display: grid; justify-items: center; gap: 0.6cqh; min-width: 26cqh; }
.plate-1 { left: 15%; --c: var(--p1); }
.plate-2 { right: 15%; --c: var(--p2); }
.plate-name { font-size: 3.4cqh; color: var(--c); filter: brightness(1.15); }
.streak { color: var(--gold); margin-left: 0.4em; }
.pct { font-size: 14cqh; letter-spacing: -0.03em; font-style: italic; font-variant-numeric: tabular-nums; --w: 2.2cqh; }
.pct small { font-size: 0.45em; margin-left: 0.08em; }
.pct.jolt { animation: jolt 0.32s cubic-bezier(0.2, 1.6, 0.4, 1); }
.gauge { position: relative; width: 25cqh; height: 2.6cqh; border: 0.6cqh solid var(--ink); border-radius: 2cqh; background: #6d5a80; overflow: hidden; }
.gauge i { position: absolute; inset: 0; background: var(--c); transform-origin: left; transition: transform 0.15s; }
.plate-2 .gauge i { transform-origin: right; }
.gauge.full { height: 4.4cqh; animation: ready 0.45s infinite alternate; }
.gauge.full i { background: var(--gold); }
.gauge span { position: relative; display: block; text-align: center; font-size: 2.7cqh; line-height: 3.2cqh; font-weight: 900; color: var(--ink); }
.cutin {
  position: absolute; left: -10%; right: -10%; top: 9%; padding: 1.5cqh 0; text-align: center; font-size: 13cqh; line-height: 1.1; font-weight: 900; font-style: italic; letter-spacing: 0.08em;
  color: var(--paper); -webkit-text-stroke: 2cqh var(--ink); paint-order: stroke fill; border-block: 1cqh solid var(--ink); transform: rotate(-4deg); pointer-events: none; animation: cutin 1s both cubic-bezier(0.1, 0.9, 0.2, 1);
}
.cutin-1 { background: var(--p1); --from: -100%; }
.cutin-2 { background: var(--p2); --from: 100%; }
.lives { display: flex; gap: 1cqh; }
.lives i { width: 3cqh; height: 3cqh; border-radius: 50%; background: var(--c); border: 0.6cqh solid var(--ink); transition: transform 0.3s, background 0.3s; }
.lives i.gone { background: #6d5a80; transform: scale(0.65); }
.combo { position: absolute; top: 24cqh; font-size: 6cqh; color: var(--gold); font-style: italic; --w: 1.4cqh; animation: jolt 0.25s; }
.combo-1 { left: 4%; }
.combo-2 { right: 4%; }
.callout { position: absolute; inset: 0; display: grid; place-items: center; padding-bottom: 22cqh; font-size: 17cqh; --w: 2.6cqh; pointer-events: none; animation: slam 0.35s cubic-bezier(0.2, 1.4, 0.4, 1); }
.callout.count { font-size: 24cqh; }
.callout.start { color: var(--gold); }
.callout.lost { font-size: 9cqh; }
.callout.hot { color: #ff8a3c; }

.panel {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(780px, 92%); max-height: 96%; overflow: auto;
  padding: 24px 28px; text-align: center; color: var(--ink); background: var(--paper); border: 4px solid var(--ink); border-radius: 22px; box-shadow: 0 8px 0 var(--ink);
}
.panel.small { width: min(420px, 90%); }
.panel h2 { margin: 0 0 6px; font-size: 32px; font-weight: 900; }
.panel p { margin: 0 0 16px; line-height: 1.6; }
.keys { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; text-align: left; }
.keys section { padding: 12px 14px; border-radius: 14px; }
.keys-1 { background: #ffd7e3; }
.keys-2 { background: #d3e8ff; }
.keys h3 { margin: 0 0 8px; font-size: 17px; font-weight: 900; }
.keys dl { margin: 0; display: grid; gap: 4px; }
.keys dl div { display: grid; grid-template-columns: 72px 1fr; align-items: center; gap: 8px; }
.keys dt { display: flex; gap: 3px; }
.keys dd { margin: 0; font-size: 14px; }
kbd { min-width: 26px; padding: 3px 6px; text-align: center; font-family: inherit; font-weight: 700; font-size: 13px; line-height: 1.2; background: #fff; border: 2px solid var(--ink); border-bottom-width: 4px; border-radius: 7px; }
.actions { display: flex; justify-content: center; gap: 12px; margin-top: 18px; }
.go {
  padding: 12px 26px; font-family: inherit; font-weight: 900; font-size: 18px; line-height: 1.2; color: var(--ink); background: var(--gold); cursor: pointer;
  border: 3px solid var(--ink); border-radius: 14px; box-shadow: 0 5px 0 var(--ink); transition: transform 0.08s, box-shadow 0.08s;
}
.go:hover:not(:disabled) { filter: brightness(1.06); }
.go:active:not(:disabled) { transform: translateY(4px); box-shadow: 0 1px 0 var(--ink); }
.go:disabled { opacity: 0.55; cursor: progress; }
.go.second { background: #e6dcf5; }

.result { width: min(430px, 92%); left: auto; right: 5%; transform: translateY(-50%); padding: 20px 24px 24px; }
.result h2 { font-size: 34px; }
.win-1 h2 { color: #d62f69; }
.win-2 h2 { color: #1c6fd4; }
.result table { width: 100%; border-collapse: collapse; }
.result :is(td, th) { padding: 3px 0; width: 33%; font-size: 15px; }
.result tbody th { font-weight: 500; }
.result tbody td { font-size: 19px; font-weight: 700; opacity: 0.6; font-variant-numeric: tabular-nums; }
.result tbody td.best { opacity: 1; font-weight: 900; }

.below { max-width: 1500px; margin: 22px auto 0; display: grid; grid-template-columns: 1.4fr 1fr; gap: 40px; }
.below h2 { margin: 0 0 10px; font-size: 18px; font-weight: 900; }
.below :is(ul, ol) { margin: 0; padding: 0 0 0 20px; line-height: 1.8; }
.below strong { color: var(--gold); }
.below ol { list-style: none; padding: 0; }
.below ol li { display: grid; grid-template-columns: 1fr auto 6.5em; gap: 14px; }
.below time { text-align: right; opacity: 0.8; }
.rec-head { display: flex; justify-content: space-between; align-items: start; }

@keyframes jolt { 0% { transform: scale(1.55) rotate(-7deg); } 40% { transform: scale(0.94) rotate(3deg); } }
@keyframes slam { 0% { transform: scale(2.4); opacity: 0; } }
@keyframes ready { to { filter: brightness(1.25); } }
@keyframes cutin { 0% { transform: translateX(var(--from)) rotate(-4deg); } 25%, 80% { transform: rotate(-4deg); opacity: 1; } 100% { transform: rotate(-4deg) scaleY(0.2); opacity: 0; } }
@keyframes throb { to { transform: translateX(-50%) scale(1.12); } }
@media (max-width: 760px) {
  .below, .keys { grid-template-columns: 1fr; }
  .stage { aspect-ratio: auto; height: calc(100vh - 84px); }
  .panel { padding: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .pct.jolt, .callout, .combo, .clock.hurry, .cutin, .gauge.full { animation: none; }
}
</style>
