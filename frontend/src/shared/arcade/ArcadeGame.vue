<template>
  <main ref="rootRef" class="brawl" :class="{ pixel: game.theme?.pixel, phone: isTouch, live: screen === 'playing' }" :style="{ '--page': game.theme?.page, '--chip': game.theme?.chip }">
    <header v-if="!isTouch" class="bar">
      <RouterLink to="/" class="chip">{{ match ? '回到賽程' : '返回遊戲廳' }}</RouterLink>
      <h1>{{ game.title }}<small v-if="match" class="match-tag">{{ match.label }}</small></h1>
      <div class="bar-actions">
        <button type="button" class="chip" :aria-pressed="muted" @click="toggleMute">{{ muted ? '開啟聲音' : '靜音' }}</button>
        <button v-if="canFullscreen" type="button" class="chip" @click="toggleFullscreen">{{ isFull ? '離開全螢幕' : '全螢幕' }}</button>
      </div>
    </header>

    <section ref="stageRef" class="stage" :class="{ sides: game.plates === 'sides' }">
      <div ref="hostRef" class="host" />

      <template v-if="screen !== 'intro' && !error">
        <div v-show="screen !== 'result' && hud.clock !== ''" class="clock" :class="{ hurry: hud.hurry }">{{ hud.clock }}</div>

        <div v-for="p in 2" v-show="screen !== 'result'" :key="p" class="plate" :class="`plate-${p}`">
          <img v-if="game.portraits" class="portrait" :src="game.portraits[p - 1]" alt="">
          <div class="plate-name">
            <span class="who">{{ names[p - 1] }}</span>
            <span v-if="streak[p - 1] > 1" class="streak">{{ streak[p - 1] }} 連勝</span>
          </div>
          <div class="pct" :class="shown[p - 1].jolt" :style="{ color: heatColor(hud.plates[p - 1].heat) }">
            {{ shown[p - 1].text }}<small v-if="hud.plates[p - 1].unit">{{ hud.plates[p - 1].unit }}</small>
          </div>
          <HpBar v-if="hud.plates[p - 1].hpMax" :value="hud.plates[p - 1].hp" :max="hud.plates[p - 1].hpMax" :cells="hud.plates[p - 1].hpCells" :flip="p === 2" />
          <div v-if="hud.plates[p - 1].gauge != null" class="gauge" :class="{ full: hud.plates[p - 1].gauge >= 100 && hud.plates[p - 1].ready }" role="meter" :aria-label="game.gaugeName ?? '必殺技能量'" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="hud.plates[p - 1].gauge">
            <i :style="{ transform: `scaleX(${hud.plates[p - 1].gauge / 100})` }" />
            <span v-if="hud.plates[p - 1].gauge >= 100 && hud.plates[p - 1].ready">{{ hud.plates[p - 1].ready }}</span>
          </div>
          <div v-if="hud.plates[p - 1].pipsMax" class="lives" :aria-label="`${hud.plates[p - 1].pips} / ${hud.plates[p - 1].pipsMax}`">
            <i v-for="n in hud.plates[p - 1].pipsMax" :key="n" :class="{ gone: n > hud.plates[p - 1].pips }" />
          </div>
          <div v-if="hud.plates[p - 1].note != null" class="note">{{ hud.plates[p - 1].note }}</div>
        </div>

        <div v-if="combo.n > 1" :key="`c${combo.n}${combo.id}`" class="combo" :class="`combo-${combo.id + 1}`">{{ combo.n }} {{ combo.label }}</div>
        <div v-if="cutin.name" :key="`s${cutin.key}`" class="cutin" :class="`cutin-${cutin.id + 1}`">{{ cutin.name }}</div>
        <div v-if="callout.text" :key="callout.key" class="callout" :class="callout.kind">{{ callout.text }}</div>
      </template>

      <template v-if="isTouch && screen === 'playing'">
        <TouchPad
          v-for="(set, i) in padSets" :id="i" :key="`${vsBot}${i}`" :pad="pad" :buttons="set" :state="padState[i]"
          :stick="game.touch.stick ?? false" :layout="padSets.length > 1 ? game.touch.duo.layout ?? 'side' : game.touch.layout ?? 'solo'" :class="{ shared: !vsBot }"
        />
        <button type="button" class="pause" aria-label="暫停" @click="pause"><i /><i /></button>
      </template>

      <div v-if="reminder && !vsBot && screen === 'playing'" class="duo-basics" :style="game.duoStrip">
        <p v-if="duoGoal">{{ duoGoal }}</p>
        <section v-for="(rows, i) in duoBasics" :key="i" :class="`side-${i + 1}`">
          <b>{{ names[i] }}：{{ i ? '藍色' : '紅色' }}</b>
          <span v-for="[caps, text] in rows" :key="text"><kbd v-for="k in caps" :key="k">{{ k }}</kbd>{{ text }}</span>
        </section>
      </div>

      <div v-else-if="reminder && screen === 'playing'" class="basics" :style="isTouch ? game.touch?.strip : game.solo.strip">
        <p v-if="goal"><b>你是紅色</b>{{ goal }}</p>
        <div v-if="!isTouch"><span v-for="[caps, text] in basics" :key="caps.join()"><kbd v-for="k in caps" :key="k">{{ k }}</kbd>{{ text }}</span></div>
      </div>

      <div v-else-if="cue && screen === 'playing'" class="basics cue" :style="isTouch ? game.touch?.strip : game.solo?.strip"><span><kbd v-if="cue.key">{{ cue.key }}</kbd>{{ cue.text }}</span></div>

      <WinnerBurst v-if="burst" :winner="result.winner" :name="names[result.winner]" :portrait="game.portraits?.[result.winner]" />

      <div v-if="(screen === 'intro' || screen === 'paused') && !error" class="panel">
        <h2>{{ screen === 'paused' ? '暫停中' : game.heading }}</h2>
        <p v-if="screen === 'intro'">{{ blurb }}</p>
        <div v-if="canSolo && screen === 'intro'" class="mode" role="group" aria-label="看哪一種模式的按鍵">
          <button type="button" :aria-pressed="!soloTab" @click="showKeys(false)">雙人按鍵</button>
          <button type="button" :aria-pressed="soloTab" @click="showKeys(true)">單人按鍵</button>
        </div>
        <template v-if="isTouch">
          <ul class="how"><li v-for="[what, text] in game.touch.help" :key="what"><b>{{ what }}</b>{{ text }}</li></ul>
          <div v-if="screen === 'intro' && $slots.options" class="options"><slot name="options" /></div>
        </template>
        <div v-else-if="showSolo" class="keys solo">
          <section v-for="[title, rows] in soloKeys" :key="title">
            <h3>{{ title }}</h3>
            <dl>
              <div v-for="row in rows" :key="row[1]"><dt><kbd v-for="k in row[0]" :key="k">{{ k }}</kbd></dt><dd>{{ row[1] }}</dd></div>
            </dl>
          </section>
          <p v-if="game.solo.note" class="key-note">{{ game.solo.note }}</p>
        </div>
        <div v-else class="keys">
          <section v-for="(c, i) in controls" :key="i" :class="`keys-${i + 1}`">
            <h3>{{ match ? `${names[i]}（玩家 ${i + 1}）` : `玩家 ${i + 1}` }}</h3>
            <dl>
              <div v-for="row in c" :key="row[1]"><dt><kbd v-for="k in row[0]" :key="k">{{ k }}</kbd></dt><dd>{{ row[1] }}</dd></div>
            </dl>
          </section>
        </div>
        <div v-if="!isTouch && screen === 'intro' && $slots['pc-options']" class="options"><slot name="pc-options" /></div>
        <div class="launch">
          <div v-if="screen === 'paused'" class="actions">
            <button ref="resumeRef" type="button" class="go" :disabled="!ready" @click="resume">{{ ready ? '繼續對戰' : '畫面恢復中' }}</button>
            <button type="button" class="go second" :disabled="!ready" @click="start(vsBot)">重新開始</button>
          </div>
          <div v-else-if="isTouch" class="actions">
            <button type="button" class="go" :disabled="!ready" @click="start(true)">{{ ready ? '單人對電腦' : '載入中' }}</button>
            <button v-if="game.touch.duo" type="button" class="go second" :disabled="!ready" @click="start(false)">兩人一起玩</button>
          </div>
          <div v-else class="actions">
            <button type="button" class="go" :disabled="!ready" @click="start(false)">{{ !ready ? '載入中' : match ? '開始比賽' : '雙人對戰' }}</button>
            <button v-if="game.createBot && !match" type="button" class="go second" :disabled="!ready" @click="start(true)">單人練習</button>
          </div>
          <div v-if="hasStrength && (screen === 'intro' || vsBot)" class="mode strength" role="group" aria-label="單人時的電腦強度">
            <span>電腦強度</span>
            <button v-for="[k, name] in STRENGTHS" :key="k" type="button" :aria-pressed="strength === k" @click="setStrength(k)">{{ name }}</button>
          </div>
        </div>
        <p v-if="canInstallHint" class="install">想要全螢幕：在 Safari 按「分享」，選「加入主畫面」，再從主畫面開啟。</p>
        <div v-if="isTouch" class="extras">
          <RouterLink to="/" class="chip">回遊戲廳</RouterLink>
          <button type="button" class="chip" :aria-pressed="muted" @click="toggleMute">{{ muted ? '開啟聲音' : '靜音' }}</button>
          <button v-if="canFullscreen" type="button" class="chip" @click="toggleFullscreen">{{ isFull ? '離開全螢幕' : '全螢幕' }}</button>
        </div>
      </div>

      <div v-else-if="screen === 'result' && !error" class="panel result" :class="`win-${result.winner + 1}`">
        <h2>{{ result.title }}</h2>
        <table>
          <thead><tr><th scope="col">{{ names[0] }}</th><td /><th scope="col">{{ names[1] }}</th></tr></thead>
          <tbody>
            <tr v-for="r in result.rows" :key="r.label">
              <td :class="{ best: r.best === undefined ? r.a > r.b : r.best === 0 }">{{ r.a }}</td><th scope="row">{{ r.label }}</th><td :class="{ best: r.best === undefined ? r.b > r.a : r.best === 1 }">{{ r.b }}</td>
            </tr>
          </tbody>
        </table>
        <p class="tip"><b>{{ result.advice ? '下次試試' : '訣竅' }}</b>{{ result.tip }}</p>
        <template v-if="match">
          <p v-if="standing" class="standing">紅隊 <b>{{ standing.red }}</b> : <b>{{ standing.blue }}</b> 藍隊</p>
          <p v-else>這一局沒有存進賽程，請回到賽程重新比一次。</p>
          <div class="actions">
            <button ref="againRef" type="button" class="go" @click="router.push('/')">{{ standing?.status === 'tie' ? '兩隊同分，回去加賽' : standing?.status === 'done' ? '看總結算' : '回到賽程' }}</button>
          </div>
        </template>
        <div v-else class="actions">
          <button ref="againRef" type="button" class="go" :disabled="!ready" @click="start(vsBot)">再戰一場</button>
          <button type="button" class="go second" @click="toIntro">操作說明</button>
          <RouterLink v-if="isTouch" to="/" class="chip">回遊戲廳</RouterLink>
        </div>
      </div>

      <div v-if="error" class="panel small">
        <h2>{{ error.title }}</h2>
        <p>{{ error.text }}</p>
        <template v-if="!blocked">
          <ol v-if="error.steps.length" class="fix"><li v-for="s in error.steps" :key="s">{{ s }}</li></ol>
          <div class="actions">
            <button type="button" class="go" :disabled="booting" @click="boot()">{{ booting ? '重試中' : '再試一次' }}</button>
            <button v-if="error.kind === 'network' || error.kind === 'code'" type="button" class="go second" @click="reload">重新整理</button>
          </div>
          <p class="detail">錯誤訊息：{{ error.detail }}</p>
        </template>
        <RouterLink v-if="isTouch" to="/" class="chip">回遊戲廳</RouterLink>
      </div>
    </section>

    <div v-if="isTouch && !blocked" class="rotate">
      <i aria-hidden="true" />
      <h2>請把手機轉成橫的</h2>
      <p>畫面沒有跟著轉的話，請先關掉手機的「直向鎖定」。</p>
      <button v-if="canFullscreen" type="button" class="go" @click="goLandscape(rootRef)">全螢幕並轉橫</button>
      <RouterLink to="/" class="chip">回遊戲廳</RouterLink>
    </div>

    <section v-if="!isTouch" class="below">
      <div>
        <h2>打贏的訣竅</h2>
        <ul><li v-for="t in game.tips" :key="t">{{ t }}</li></ul>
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
// 所有對戰遊戲共用的外殼：選單、HUD、暫停、結算、戰績、音效與輸入。
// 各遊戲只提供規則（createSim）、畫面（createView）與文字說明。
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { createRecordsStoreApi } from '@/services/gameStoreRepository'
import { recordGameResult } from '@/data/lobbyScore'
import { finishMatch, openMatch } from '@/data/tournament'
import { loadThree } from '@/shared/arcade3d/three'
import { createLoop } from './loop'
import { explain, LOST, QUICK_WAITS, SLOW_TRIES, SLOW_WAIT } from './startup'
import HpBar from './HpBar.vue'
import { createInput, TWO_PLAYER_KEYS } from './input'
import { loadStrength, saveStrength, soloBot, STRENGTHS } from './easy'
import { adviceFor } from './advice'
import { createLiveCoach } from './coach'
import { play, soloBindings, soloHelp } from './solo'
import { createAudio } from './audio'
import { playFanfare } from '@/shared/pixel/celebrate'
import { warmStage } from '@/shared/pixel/stage'
import { dropCanvas, releaseCanvas, screenStats, takeCanvas } from '@/shared/gl/screen'
import WinnerBurst from './WinnerBurst.vue'
import TouchPad from '@/shared/touch/TouchPad.vue'
import { createPad } from '@/shared/touch/pad'
import { canInstallHint, goLandscape, isTouch, isZoomed, touchTips } from '@/shared/touch/device'

const props = defineProps({ game: { type: Object, required: true } })
const game = props.game
const tips = isTouch ? touchTips(game.tips) : game.tips
const blurb = (isTouch && game.touch?.blurb) || game.blurb
// 還沒做觸控操作的遊戲，手機上直接說明，不載入畫面
const blocked = isTouch && !game.touch

// 說明文字只寫一次動作代號，自動換成兩位玩家各自的按鍵
const KEY_NAMES = [
  { left: 'A', right: 'D', up: 'W', down: 'S', attack: 'F', power: 'G' },
  { left: '←', right: '→', up: '↑', down: '↓', attack: '.', power: '/' }
]
const controls = computed(() => (game.keyNames ?? KEY_NAMES).map((n) => game.controls.map(([keys, text]) => [keys.split(' ').map((k) => n[k] ?? k), text])))

// 電腦版單人用自己的按鍵：右手方向鍵，其他功能在左手（見 solo.js）
const TAB_KEY = 'arcade.keys'
const soloTab = ref(false) // 開始前正在看哪一種按鍵說明，下次進來時記得
try { soloTab.value = localStorage.getItem(TAB_KEY) === 'solo' } catch { /* 無法存取時先顯示雙人 */ }
function showKeys(solo) {
  soloTab.value = solo
  try { localStorage.setItem(TAB_KEY, solo ? 'solo' : 'duo') } catch { /* 忽略 */ }
}
const soloKeys = computed(() => {
  if (!game.solo) return []
  const [left, right] = soloHelp(game.solo.controls)
  return [['左手', left], game.solo.right ?? ['右手', right]].filter(([, rows]) => rows.length)
})
// 單人開打的前幾秒在畫面下方列出基本按鍵，每顆鍵只列第一種用途
const reminder = ref(false)
let briefing = false // 還沒顯示開場按鍵列；選歌、選角時先不顯示
const goal = (isTouch && game.touch?.goal) || game.solo?.goal
const basics = computed(() => {
  if (game.solo?.basics) return game.solo.basics
  const seen = new Set()
  return [...soloKeys.value].reverse().flatMap(([, rows]) => rows).filter(([caps]) => {
    const id = caps.join()
    return !id.includes('＋') && !seen.has(id) && seen.add(id)
  }).map(([caps, text]) => [caps, brief(text)])
})

// 雙人開打的前幾秒：上面一句目標，下面左右各列自己的基本按鍵。組合鍵太多，留在暫停畫面看
const brief = (text) => text.replace(/^(能量[^：]*|有球|沒球|訊號前|地面上?|空中)：/, '').split(/[：，。；（]/)[0]
const duoGoal = game.duoGoal ?? game.solo?.goal?.replaceAll('電腦', '對手').replaceAll('牠', '他')
const duoBasics = computed(() => {
  const seen = new Set()
  const rows = game.controls.map(([keys, text], n) => [keys, n, brief(text)]).filter(([keys]) => {
    const list = keys.split(' ')
    const single = list.length === 1 || list.every((k) => /^(left|right|up|down)$/.test(k))
    return single && !seen.has(keys) && seen.add(keys)
  })
  return controls.value.map((c) => rows.map(([, n, text]) => [c[n][0], text]))
})

// 從紅藍競賽的賽程進來時，網址會帶場次；名字換成隊員，結果記到競賽而不是大廳比分
const router = useRouter()
const matchId = isTouch ? null : useRoute().query.match // 手機版沒有競賽模式
const match = matchId ? openMatch(matchId, `/${game.id}`) : null
const standing = ref(null)
const canSolo = !isTouch && !match && !!game.solo

const store = createRecordsStoreApi(`${game.id}.json`)
const rootRef = ref(null)
const stageRef = ref(null)
const hostRef = ref(null)
const resumeRef = ref(null)
const againRef = ref(null)
const screen = ref('intro') // intro | playing | paused | result
const ready = ref(false)
const error = ref(blocked ? { title: '這款還不能用手機玩', text: '手機版會一批一批開放，這款請先用電腦玩。' } : null)
const booting = ref(false)
const vsBot = ref(false)
const showSolo = computed(() => canSolo && (screen.value === 'intro' ? soloTab.value : vsBot.value))
const names = computed(() => match?.names ?? [vsBot.value ? '你' : '玩家 1', vsBot.value ? '電腦' : '玩家 2'])
const muted = ref(false)
const isFull = ref(false)
const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled
const records = ref([])
const streak = reactive([0, 0])
// 電腦強度所有遊戲共用；有自己難度的遊戲（soloLapse）不顯示。暫停時換強度會立刻換一個電腦
const hasStrength = !!game.createBot && !match && !game.soloLapse
const strength = ref(loadStrength())
const makeBot = () => soloBot(game, 1, streak[1], Math.random, strength.value)
function setStrength(v) {
  strength.value = v
  saveStrength(v)
  if (screen.value === 'paused' && vsBot.value) bots = [null, makeBot()]
}
const result = reactive({ winner: -1, title: '', rows: [], tip: '', advice: false })
const burst = ref(false) // 分出勝負後的慶祝，直到離開結算畫面
const callout = reactive({ text: '', kind: '', key: 0 })
const cutin = reactive({ name: '', id: 0, key: 0 })
const combo = reactive({ n: 0, id: 0, label: '連擊', key: 0 })

const newSeed = () => Math.floor(Math.random() * 1e9)
const demoBots = () => [0, 1].map((i) => game.createBot?.(i, { level: 0.6 }) ?? null)
let sim = game.createSim({ seed: newSeed() })
const hud = reactive({ clock: '', hurry: false, ...game.hud(sim) })
// 畫面上的大數字：往實際數值平滑跑動，變化時彈一下
const shown = reactive([0, 1].map((i) => ({ text: hud.plates[i].value, jolt: '' })))
const roll = [0, 1].map((i) => ({ v: hud.plates[i].value, to: hud.plates[i].value, t: 0 }))
let bots = demoBots()
let view = null
let canvas = null // 全站共用的 WebGL 畫布，離開時歸還
let input = null
let loop = null
let observer = null
let alive = true
let tipAt = Math.floor(Math.random() * tips.length)
let lastAdvice = ''
let waking = 0 // 暫停後的倒數；換成新的數字就代表舊的倒數作廢
const audio = createAudio()

// 觸控按鍵：單人一組；兩人同機時一人一組，duo.shared 代表兩人共用、輪到誰就算誰按的
const pad = createPad()
const padSets = computed(() => {
  if (!game.touch) return []
  if (vsBot.value) return [game.touch.buttons]
  const b = game.touch.duo?.buttons ?? game.touch.buttons
  return game.touch.duo?.shared ? [b] : [b, b]
})
const padState = reactive([0, 1].map(() => Array.from({ length: 5 }, () => ({ text: '', icon: '', lit: false, show: true }))))
function drawPad() {
  padSets.value.forEach((set, i) => {
    const id = who(i)
    set.forEach((b, k) => {
      const full = hud.plates[id].gauge >= 100
      const p = padState[i][k]
      p.text = typeof b.text === 'function' ? b.text(sim, id) : b.text
      p.icon = b.icon?.(sim, id) ?? ''
      p.lit = !!b.lit?.(sim, id)
      p.show = b.super ? full : !b.show || !!b.show(sim, id)
    })
  })
}
const who = (i) => (!vsBot.value && game.touch.duo?.shared ? game.touch.duo.shared(sim) : i)

const timers = new Set()

// 單人能量集滿的那一刻，提示按 D；每場最多三次，看會了就不再打擾
const cue = shallowRef(null)
let cues = 0
let denied = 0 // 這場提醒過幾次能量不夠
let superCue = 0 // 能量提示還要顯示多久；期間不顯示臨場提示
const coach = createLiveCoach(game.id)
// 能量不夠時按 D 原本毫無反應，改成告訴玩家還差多少，每場最多三次
function tellShort() {
  const { gauge, ready } = hud.plates[0]
  if (gauge >= (game.solo.superAt ?? 100) || !/^D：| D$/.test(ready ?? '') || game.solo.always || denied >= 3 || superCue > 0) return
  denied += 1
  cue.value = { key: 'D', text: `能量還不夠，現在 ${gauge}%` }
  superCue = 1.4
}
// 手機沒有鍵盤：把按鍵換成畫面上同一個動作的按鈕名稱
function padName(key) {
  const token = { 空白鍵: 'space', A: 'a', S: 's', D: 'd' }[key]
  const action = Object.entries(game.solo?.keys ?? {}).find(([, list]) => list.split(' ').includes(token))?.[0]
  const button = game.touch.buttons.find((b) => (action === 'super' ? b.super : b.keys.length === 1 && b.keys[0] === action))
  const text = typeof button?.text === 'function' ? button.text(sim, 0) : button?.text
  return text ?? ''
}
function updateCue(dt) {
  superCue -= dt
  if (superCue > 0) return
  const tip = vsBot.value && !reminder.value ? coach.update(sim, dt) : null
  cue.value = tip && isTouch ? { key: tip.touch === tip.text ? padName(tip.key) : '', text: tip.touch } : tip
}
watch(() => hud.plates[0].gauge >= 100 && screen.value === 'playing' && (hud.plates[0].ready ?? ''), (ready) => {
  if (!ready || !play.solo || cues >= 3 || !/^D：| D$/.test(ready)) return
  cues += 1
  cue.value = { key: 'D', text: `能量滿了，放${ready.replace(/^D：| D$/, '')}！` }
  superCue = 2.6
})

function later(fn, ms) {
  const t = setTimeout(() => { timers.delete(t); fn() }, ms)
  timers.add(t)
}

// 顯示一段時間後自動消失；期間若有新內容就由新的接手
function flash(box, set, clear, ms) {
  set()
  box.key += 1
  const key = box.key
  later(() => { if (box.key === key) clear() }, ms)
}

const ctx = {
  say: (text, kind = '', ms = 900) => flash(callout, () => { callout.text = text; callout.kind = kind }, () => { callout.text = '' }, ms),
  cutin: (id, name) => flash(cutin, () => { cutin.id = id; cutin.name = name }, () => { cutin.name = '' }, 1000),
  combo: (id, n, label = '連擊') => flash(combo, () => { combo.id = id; combo.n = n; combo.label = label }, () => { combo.n = 0 }, 1100),
  sfx: audio.sfx,
  audio,
  slowMo: (scale, seconds) => loop.slowMo(scale, seconds),
  rumble(i, strength, ms) {
    input.rumble(i, strength, ms)
    if (isTouch && strength > 0.45 && !(i && vsBot.value)) navigator.vibrate?.(Math.min(120, ms * 0.5))
  },
  get names() { return names.value },
  get sim() { return sim }
}

function start(bot) {
  if (!ready.value) return
  waking += 1
  timers.forEach(clearTimeout)
  timers.clear()
  burst.value = false
  if (bot !== vsBot.value) streak.splice(0, 2, 0, 0)
  const swap = canSolo && bot !== play.solo
  vsBot.value = bot
  play.solo = canSolo && bot
  if (swap) bindInput()
  reminder.value = false
  briefing = isTouch ? bot && !!goal : !bot || play.solo
  cue.value = null
  cues = denied = superCue = 0
  coach.reset()
  audio.unlock()
  if (isTouch) goLandscape(rootRef.value)
  sim = game.createSim({ seed: newSeed(), solo: bot })
  view?.reset?.(sim)
  bots = [null, bot ? makeBot() : null]
  callout.text = ''
  cutin.name = ''
  combo.n = 0
  input.clear()
  pad.clear()
  loop.reset()
  loop.paused = false
  screen.value = 'playing'
  document.activeElement?.blur?.()
  audio.setHot(false)
  audio.stopMusic()
  if (!game.ownMusic) audio.startMusic(game.music)
  if (sim.phase === 'ready') {
    ctx.say('3', 'count', 780)
    audio.sfx.tick()
  }
}

function toIntro() {
  soloTab.value = play.solo
  play.solo = false
  burst.value = false
  audio.stopMusic()
  sim = game.createSim({ seed: newSeed() })
  view?.reset?.(sim)
  bots = demoBots()
  screen.value = 'intro'
}

function pause() {
  if (screen.value !== 'playing' || sim.phase === 'over') return
  waking += 1
  callout.text = ''
  loop.paused = true
  audio.stopMusic()
  game.onPause?.(ctx)
  screen.value = 'paused'
  nextTick(() => resumeRef.value?.focus())
}

function resume() {
  if (!ready.value) return
  audio.unlock()
  if (isTouch) goLandscape(rootRef.value)
  screen.value = 'playing'
  document.activeElement?.blur?.()
  waking += 1
  // 有 onPause 的遊戲自己倒數；開場倒數還沒跑完時也不用再數一次
  if (game.onPause || sim.phase === 'ready') wake()
  else countIn(3, waking)
}

// 倒數完才繼續，兩個人都有時間把手放回按鍵上
function countIn(n, id) {
  if (id !== waking) return
  if (!n) { wake(); return }
  ctx.say(String(n), 'count', 480)
  audio.sfx.tick()
  later(() => countIn(n - 1, id), 500)
}

function wake() {
  input.clear()
  pad.clear()
  loop.reset()
  loop.paused = false
  if (!game.ownMusic) audio.startMusic(game.music)
}

function handle(e) {
  view.event?.(e, sim)
  if (screen.value !== 'playing') return
  if (e.type === 'count') { ctx.say(String(e.n), 'count', 780); audio.sfx.tick() }
  if (e.type === 'go') { ctx.say(game.goText ?? '開始！', 'start'); audio.sfx.go() }
  game.onEvent?.(e, ctx)
  if (e.type === 'over') finish()
}

function finish() {
  const w = sim.winner
  const { scores, rows } = game.result(sim)
  ctx.say(w < 0 ? '平手！' : game.overText ?? '分出勝負！', 'start', w < 0 ? 1900 : 900)
  result.winner = w
  result.title = w < 0 ? '平手' : `${names.value[w]} 獲勝`
  result.rows = rows
  // 輸給電腦時依這場的數據給建議；其他時候每場輪流教一個訣竅
  const advice = vsBot.value && w === 1 ? adviceFor(game.id, sim, { touch: isTouch, last: lastAdvice }) : null
  if (advice) lastAdvice = advice
  result.advice = !!advice
  result.tip = advice ?? tips[tipAt++ % tips.length]
  if (w >= 0) {
    streak[w] += 1
    streak[1 - w] = 0
  }
  const finished = sim
  // 輸給電腦或平手時不放煙火
  const party = w >= 0 && !(w === 1 && vsBot.value)
  const showResult = () => {
    if (sim !== finished) return
    screen.value = 'result'
    // 單人的空白鍵是遊戲按鍵：晚一點再把焦點放到按鈕上，連打時才不會誤按「再戰一場」
    later(() => againRef.value?.focus({ preventScroll: true }), play.solo ? 1200 : 0)
  }
  later(() => {
    audio.stopMusic()
    // 從橫幅出現才開始計時，畫面卡頓時結算表也不會蓋到橫幅
    later(showResult, party ? 2350 : 1700)
    if (!party) { audio.sfx.win(); return }
    burst.value = true
    playFanfare(audio)
  }, 900)
  // 練習不列入大廳比分與戰績
  if (!vsBot.value) save(w, scores)
}

async function save(w, scores) {
  if (match) standing.value = finishMatch(match.id, w, scores)
  else if (!isTouch) recordGameResult(`/${game.id}`, w === 0 ? 'p1' : w === 1 ? 'p2' : 'draw')
  try {
    const saved = await store.saveRecord({
      winner: w === 0 ? '玩家 1 獲勝' : w === 1 ? '玩家 2 獲勝' : '平手',
      scoreP1: scores[0], scoreP2: scores[1], date: new Date().toISOString()
    })
    records.value = saved.records
  } catch (err) {
    console.warn('戰績儲存失敗', err)
  }
}

function step() {
  const player = input.read()
  if (isTouch) {
    pad.apply(player, who(0))
    game.touch?.map?.(player)
  }
  if (briefing && sim.phase !== 'select' && sim.phase !== 'pick') {
    briefing = false
    reminder.value = true
    later(() => { reminder.value = false }, 7000)
  }
  sim.step(player.map((p, i) => (bots[i] ? bots[i](sim) : p)))
  if (sim.events.length) {
    const list = sim.events
    sim.events = []
    list.forEach(handle)
  }
  // 選單背景的示範對戰會一直循環
  if (screen.value === 'intro' && sim.phase === 'over') {
    sim = game.createSim({ seed: newSeed() })
    view?.reset?.(sim)
  }
}

function frame(dt, alpha, real) {
  view.frame(sim, dt, alpha, real)
  if (screen.value !== 'playing') return
  // Vue 只會在數值真的改變時更新 DOM
  const next = game.hud(sim)
  hud.clock = next.clock ?? ''
  hud.hurry = !!next.hurry
  next.plates.forEach((p, i) => { Object.assign(hud.plates[i], p); rollTo(i, p.value, real) })
  updateCue(dt)
  if (isTouch) { drawPad(); easeLoad(real) }
}

// 手機跑不順時降低輸出解析度。世界本來就畫在低解析畫布上，差別不明顯
let ratio = Math.min(window.devicePixelRatio || 1, 2)
let slowT = 0
let frameT = 0
function easeLoad(real) {
  frameT += (real - frameT) * 0.05
  slowT = frameT > 1 / 45 ? slowT + real : 0
  if (slowT < 2 || ratio <= 1) return
  slowT = 0
  ratio = Math.max(1, ratio - 0.5)
  fit()
}
function fit() {
  if (!stageRef.value || !view) return
  const { clientWidth: w, clientHeight: h } = stageRef.value
  if (w && h) view.resize(w, h, isTouch ? ratio : Math.min(window.devicePixelRatio || 1, 2))
}

function rollTo(i, to, real) {
  const r = roll[i]
  r.t -= real
  if (to !== r.to) {
    // 連續變動時不重播，免得數字一直抖
    if (r.t <= 0) { shown[i].jolt = shown[i].jolt === 'jolt' ? 'jolt again' : 'jolt'; r.t = 0.2 }
    r.to = to
  }
  const smooth = typeof to === 'number' && typeof r.v === 'number' && Math.abs(to - r.v) > 0.5
  r.v = smooth ? r.v + (to - r.v) * (1 - Math.exp(-real * 16)) : to
  shown[i].text = smooth && Number.isInteger(to) ? Math.round(r.v) : to
}

function heatColor(d = 0) {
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
  else if (isTouch) goLandscape(rootRef.value)
  else rootRef.value.requestFullscreen?.()
}
// 比賽中按在按鍵之間的空隙也不能觸發瀏覽器的縮放、捲動和長按選取。遊戲收的是 pointer 事件，不受影響
const onTouch = (e) => { if (screen.value === 'playing' && !isZoomed() && !e.target.closest('.pause')) e.preventDefault() }
// 比賽中把手機轉直就先暫停，畫面會提示轉回來
const portrait = window.matchMedia('(orientation: portrait)')
const onTurn = () => { if (portrait.matches) pause() }
const onFull = () => { isFull.value = !!document.fullscreenElement }
function onKey(e) {
  // 比賽中，遊戲沒用到的方向鍵與空白鍵也不能捲動網頁
  if (screen.value === 'playing' && /^(Arrow|Space$|Page)/.test(e.code)) e.preventDefault()
  if (e.code === 'KeyD' && !e.repeat && play.solo && screen.value === 'playing' && !reminder.value) tellShort()
  if (e.code !== 'KeyP' && e.code !== 'Escape') return
  if (screen.value === 'playing') pause()
  else if (screen.value === 'paused') resume()
}

async function onClearRecords() {
  records.value = (await store.clearRecords()).records
}
function formatDate(iso) {
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

onMounted(async () => {
  // 這一場已經比完或換過遊戲（例如重新整理、按上一頁）
  if (matchId && !match) { router.replace('/'); return }
  if (blocked) return
  muted.value = audio.muted
  document.addEventListener('fullscreenchange', onFull)
  window.addEventListener('keydown', onKey)
  store.fetchStore().then((s) => { records.value = s.records }).catch((err) => console.warn('戰績讀取失敗', err))
  boot()
})

// ---- 啟動畫面。失敗會自動重試，比賽中顯示卡中斷時也用同一套流程接回來 ----
let bootId = 0 // 換成新的數字就代表舊的啟動作廢
let slowTimer = 0
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const reload = () => location.reload()

function dropView(failed = false) {
  ready.value = false
  loop?.stop()
  try { view?.dispose() } catch (err) { console.warn('畫面清除失敗', err) }
  view = null
  input?.dispose()
  input = null
  // 失敗或中斷過的畫布整張丟掉；正常離開就清空後留給下一款
  if (failed) dropCanvas(true)
  else releaseCanvas()
  canvas?.remove()
  canvas = null
}

// 建立一次畫面；中途顯示卡中斷也算失敗
async function build() {
  const mine = canvas = game.three === false ? document.createElement('canvas') : takeCanvas()
  mine.setAttribute('aria-label', `${game.title}對戰畫面`)
  hostRef.value.prepend(mine)
  let reported = ''
  let onLost
  const here = () => alive && mine === canvas
  const lost = new Promise((_, bad) => { onLost = () => bad(new Error(LOST)) })
  mine.addEventListener('webglcontextcreationerror', (e) => { reported = e.statusMessage })
  mine.addEventListener('webglcontextlost', () => {
    if (!here()) return
    onLost()
    if (ready.value) recover()
  })
  const work = async () => {
    // three: false 代表這款遊戲用 Canvas 2D 自己畫，不載入 Three.js
    const THREE = game.three === false ? null : await loadThree()
    if (!here()) return
    const made = game.createView(THREE, mine, { calm: matchMedia('(prefers-reduced-motion: reduce)').matches, sim })
    view = made
    // 有圖檔的畫面等載入完再開放開始
    await made.ready
    if (!here()) return
    // 先編好所有特效的著色器，第一次出招與中招才不會卡住
    await (made.warm ? made.warm() : warmStage(mine))
  }
  try {
    await Promise.race([work(), lost])
  } catch (err) {
    err.reported = reported
    throw err
  }
}

async function boot(slow = 0) {
  const id = ++bootId
  const live = () => alive && id === bootId
  clearTimeout(slowTimer)
  booting.value = true
  for (let n = 0; ; n += 1) {
    try {
      await build()
      if (!live()) return
      break
    } catch (err) {
      if (!live()) return
      console.error(err)
      dropView(true)
      if (slow || n >= QUICK_WAITS.length) {
        error.value = explain(err, err.reported)
        booting.value = false
        if (slow < SLOW_TRIES && error.value.kind !== 'code') slowTimer = setTimeout(() => boot(slow + 1), SLOW_WAIT)
        return
      }
      await wait(QUICK_WAITS[n])
      if (!live()) return
    }
  }
  booting.value = false
  error.value = null
  begin()
}

// 開啟後顯示卡才中斷：先暫停，換一張畫布重建畫面，比賽進度不變
function recover() {
  pause()
  dropView(true)
  boot()
}

// 單人與雙人的按鍵不同，換模式時重接一次
function bindInput() {
  input?.dispose()
  const { solo } = game
  const keys = play.solo ? [soloBindings(solo.keys), {}] : game.keys ?? TWO_PLAYER_KEYS
  // 單人的絕招只要一顆鍵；能量沒滿時按了不會出別的招
  const chord = play.solo && solo.chord ? { keys: solo.chord, ready: () => !!solo.always || hud.plates[0].gauge >= 100 } : null
  input = (game.createInput ?? createInput)(keys, { onBlur: pause, pad: game.pad, solo: () => vsBot.value, active: () => screen.value === 'playing', chord })
}

function begin() {
  bindInput()
  if (loop) {
    view.reset?.(sim)
    fit()
    loop.start()
    ready.value = true
    return
  }
  observer = new ResizeObserver(fit)
  observer.observe(stageRef.value)
  fit()
  if (isTouch) {
    portrait.addEventListener('change', onTurn)
    stageRef.value.addEventListener('touchstart', onTouch, { passive: false })
  }
  loop = createLoop({ onStep: step, onFrame: frame })
  loop.start()
  ready.value = true
  if (import.meta.env.DEV) {
    window.__arcade = {
      get sim() { return sim }, get view() { return view }, loop, start, game, screenStats,
      setBots: (b) => { bots = b },
      tick(n) { for (let i = 0; i < n; i += 1) step(); frame(n / 120, 1, n / 120) }
    }
  }
}

onBeforeUnmount(() => {
  alive = false
  play.solo = false
  clearTimeout(slowTimer)
  timers.forEach(clearTimeout)
  observer?.disconnect()
  audio.dispose()
  dropView()
  document.removeEventListener('fullscreenchange', onFull)
  window.removeEventListener('keydown', onKey)
  portrait.removeEventListener('change', onTurn)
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
  background: var(--page, #56407e);
  color: var(--paper);
  font-family: 'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', system-ui, sans-serif;
}
.brawl:fullscreen { overflow: auto; }
.bar { display: flex; align-items: center; gap: 16px; max-width: 1500px; margin: 0 auto 12px; }
.bar h1 { margin: 0; font-size: 24px; font-weight: 900; letter-spacing: 0.04em; }
.match-tag { margin-left: 12px; font-size: 15px; color: var(--gold); }
.bar-actions { margin-left: auto; display: flex; gap: 8px; }
.chip {
  padding: 7px 14px; border: 2px solid var(--ink); border-radius: 10px; background: var(--chip, #7a62ab); color: var(--paper);
  font-family: inherit; font-weight: 700; font-size: 14px; line-height: 1.2; text-decoration: none; cursor: pointer;
}
.chip:hover { filter: brightness(1.15); }
:is(.chip, .go):focus-visible { outline: 4px solid var(--gold); outline-offset: 2px; }

.stage {
  position: relative; overflow: hidden; max-width: min(1500px, calc((100vh - 84px) * 16 / 9)); margin: 0 auto; aspect-ratio: 16 / 9; max-height: calc(100vh - 84px); width: 100%;
  border: 4px solid var(--ink); border-radius: 18px; background: var(--page, #6b4f9c); container-type: size;
}
.host { display: contents; }
.host :deep(canvas) { display: block; width: 100%; height: 100%; }

/* HUD 用墨線貼紙風格，尺寸跟著舞台縮放 */
.clock, .pct, .callout, .combo, .plate-name { -webkit-text-stroke: var(--w, 0.9cqh) var(--ink); paint-order: stroke fill; font-weight: 900; line-height: 1; }
.clock { position: absolute; top: 3cqh; left: 50%; transform: translateX(-50%); font-size: 8.5cqh; font-variant-numeric: tabular-nums; --w: 1.6cqh; }
.clock.hurry { color: var(--gold); animation: throb 0.5s infinite alternate; }
.plate { position: absolute; bottom: 3cqh; display: grid; justify-items: center; gap: 0.6cqh; min-width: 26cqh; }
.sides .plate { bottom: auto; top: 50%; transform: translateY(-50%); min-width: 0; width: 24cqh; }
.sides .plate-1 { left: 1.5cqh; }
.sides .plate-2 { right: 1.5cqh; }
.sides .pct { font-size: 17cqh; }
.sides .gauge { width: 22cqh; }
.sides .gauge.full { white-space: nowrap; }
.note { font-size: 3cqh; font-weight: 900; -webkit-text-stroke: 0.9cqh var(--ink); paint-order: stroke fill; min-height: 1.2em; }
.plate-1 { left: 15%; --c: var(--p1); }
.plate-2 { right: 15%; --c: var(--p2); }
.plate-name { font-size: 3.4cqh; color: var(--c); filter: brightness(1.15); }
.who { display: inline-block; max-width: 9em; overflow: hidden; text-overflow: ellipsis; vertical-align: bottom; line-height: 1.3; }
.standing { font-size: 20px; font-weight: 900; }
.standing b { font-size: 30px; }
.streak { color: var(--gold); margin-left: 0.4em; }
.pct { font-size: 14cqh; letter-spacing: -0.03em; font-style: italic; font-variant-numeric: tabular-nums; --w: 2.2cqh; }
.pct small { font-size: 0.45em; margin-left: 0.08em; }
.pct.jolt { animation: jolt 0.32s cubic-bezier(0.2, 1.6, 0.4, 1); }
.pct.again { animation-name: jolt-again; }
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
.callout.lost, .callout.small { font-size: 9cqh; }
.callout.hot { color: #ff8a3c; }

/* 像素主題：方角、實色描邊的格鬥遊戲 HUD，血條與頭像放在上方兩角 */
.pixel { --ink: #120a24; --paper: #fff4e0; --p1: #ff5a5a; --p2: #4aa8ff; --gold: #ffc83a; }
.pixel :is(.chip, .go, .panel, .stage, .keys section, kbd, .gauge) { border-radius: 0; }
.pixel .stage { border-width: 3px; box-shadow: 0 0 0 3px #6a4ab0, 0 0 0 6px var(--ink); }
.pixel .plate {
  bottom: auto; top: 2.4cqh; min-width: 0; width: 58cqh; padding: 1.2cqh 1.4cqh; grid-template: 'face name pct' auto 'face gauge pct' auto 'face lives pct' auto / 12cqh minmax(0, 1fr) auto; gap: 0.7cqh 1.4cqh; align-items: center; justify-items: start;
  background: rgb(18 10 36 / 0.78); border: 0.5cqh solid var(--ink); box-shadow: inset 0 0 0 0.35cqh var(--c);
}
.pixel .plate-1 { left: 2.4cqh; }
.pixel .plate-2 { right: 2.4cqh; grid-template: 'pct name face' auto 'pct gauge face' auto 'pct lives face' auto / auto minmax(0, 1fr) 12cqh; justify-items: end; }
.portrait { grid-area: face; width: 12cqh; height: 12cqh; object-fit: cover; image-rendering: pixelated; }
.pixel .portrait { background: linear-gradient(var(--c), var(--ink)); border: 0.5cqh solid var(--ink); }
.pixel .plate:has(.hp) { grid-template-areas: 'face name pct' 'face hp pct' 'face gauge pct' 'face lives pct'; }
.pixel .plate-2:has(.hp) { grid-template-areas: 'pct name face' 'pct hp face' 'pct gauge face' 'pct lives face'; }
.pixel .hp { grid-area: hp; width: 100%; }
.pixel .plate-name { grid-area: name; font-size: 2.7cqh; white-space: nowrap; }
.pixel .pct { grid-area: pct; font-size: 9.4cqh; --w: 1.4cqh; min-width: 2.1em; text-align: right; font-style: normal; font-family: 'Arial Black', 'Noto Sans TC', sans-serif; }
.pixel .plate-2 .pct { text-align: left; }
.pixel .gauge { grid-area: gauge; width: 100%; height: 2.6cqh; border-width: 0.5cqh; background: #3a2a5a; }
.pixel .gauge i { background: linear-gradient(#fff 0 22%, var(--c) 22% 70%, color-mix(in srgb, var(--c), #000 35%) 70%); transition: none; }
.pixel .gauge.full { height: 3.4cqh; }
.pixel .gauge.full i { background: linear-gradient(#fff6c8 0 22%, var(--gold) 22% 70%, #d8842a 70%); }
.pixel .gauge span { font-size: 2.2cqh; line-height: 2.4cqh; white-space: nowrap; }
.pixel .lives { grid-area: lives; width: 100%; gap: min(0.8cqh, 3%); }
.pixel .plate-2 .lives { justify-content: flex-end; }
.pixel .lives i { flex: 0 1 2.2cqh; min-width: 0; height: auto; aspect-ratio: 1; border-radius: 0; transform: rotate(45deg) scale(0.86); border-width: 0.4cqh; }
.pixel .lives i.gone { background: #3a2a5a; transform: rotate(45deg) scale(0.6); }
.pixel :is(.callout, .cutin, .combo, .clock) { font-family: 'Arial Black', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; }
.pixel .callout { font-size: 14cqh; letter-spacing: 0.06em; text-shadow: 0 1cqh 0 var(--ink); }
.pixel .callout.count { font-size: 22cqh; }
.pixel :is(.callout.lost, .callout.small) { font-size: 8cqh; }
.pixel .combo { top: 25cqh; }
.pixel .cutin { top: auto; bottom: 8%; font-size: 11cqh; -webkit-text-stroke-width: 1.6cqh; }
.pixel .panel { color: var(--paper); background: #1e1238; border-color: #6a4ab0; box-shadow: 0 0 0 4px var(--ink), 0 10px 0 4px var(--ink); }
.pixel .panel h2 { color: var(--gold); }
.pixel .keys.solo section { background: #33245e; }
.pixel .keys-1 { background: #4a1a34; }
.pixel .keys-2 { background: #16305e; }
.pixel kbd { color: var(--ink); background: #ffe9c0; }
.pixel .go { border-radius: 0; }
.pixel .go.second { color: var(--paper); background: #4a3a86; }
.pixel .win-1 h2 { color: #ff7a6a; }
.pixel .win-2 h2 { color: #7ac0ff; }

.panel {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(780px, 92%); max-height: 96%; overflow: auto;
  padding: 24px 28px; text-align: center; color: var(--ink); background: var(--paper); border: 4px solid var(--ink); border-radius: 22px; box-shadow: 0 8px 0 var(--ink);
}
.panel.small { width: min(420px, 90%); }
.panel h2 { margin: 0 0 6px; font-size: 32px; font-weight: 900; }
.panel p { margin: 0 0 16px; line-height: 1.6; }
.panel .fix { margin: 0; padding-left: 1.4em; line-height: 1.6; text-align: left; }
.panel .detail { margin: 14px 0 0; font-size: 13px; line-height: 1.5; opacity: 0.75; overflow-wrap: anywhere; }
.keys { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; text-align: left; }
.keys section { padding: 12px 14px; border-radius: 14px; }
.keys.solo section { background: #ece2ff; }
.keys.solo dl div { grid-template-columns: auto 1fr; }
.keys.solo dt { min-width: 76px; }
.key-note { grid-column: 1 / -1; margin: 0; font-size: 14px; text-align: center; }
.basics { position: absolute; z-index: 3; left: 50%; bottom: 1.5cqh; transform: translateX(-50%); width: max-content; max-width: 96%; padding: 8px 14px; background: rgb(18 10 36 / 88%); color: var(--paper); font-size: 15px; font-weight: 700; pointer-events: none; }
.basics div { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 16px; }
.basics p { margin: 0 0 6px; text-align: center; font-size: 17px; }
.basics p b { margin-right: 10px; padding: 1px 8px; background: #ff4d5e; color: #fff; }
.cue { font-size: 20px; color: var(--gold); }
.basics span { display: inline-flex; align-items: center; gap: 4px; }
.basics kbd { color: var(--ink); }
.duo-basics { position: absolute; z-index: 3; left: 1%; right: 1%; bottom: 1cqh; display: grid; grid-template-columns: 1fr 1fr; gap: 0 6px; color: var(--paper); font-size: 14px; font-weight: 700; pointer-events: none; }
.duo-basics p { grid-column: 1 / -1; justify-self: center; margin: 0; padding: 6px 16px; background: rgb(18 10 36 / 88%); font-size: 17px; }
.duo-basics section { display: flex; flex-wrap: wrap; align-content: center; align-items: center; gap: 4px 12px; padding: 7px 10px; background: rgb(18 10 36 / 88%); border-left: 6px solid #ff4d5e; }
.duo-basics .side-2 { border-left: 0; border-right: 6px solid #4da3ff; }
.duo-basics b { flex-basis: 100%; color: #ff8a94; }
.duo-basics .side-2 b { color: #8ac4ff; }
.duo-basics span { display: inline-flex; align-items: center; gap: 3px; }
.duo-basics kbd { color: var(--ink); }
.mode { display: flex; justify-content: center; margin: 0 0 12px; }
.mode button { min-height: 36px; padding: 4px 18px; border: 2px solid var(--ink); background: transparent; color: inherit; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
.mode button + button { border-left: 0; }
.mode button[aria-pressed='true'] { background: var(--gold); color: var(--ink); }
.launch { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 28px; }
.strength { align-items: center; margin: 14px 0 0; }
.strength span { margin-right: 10px; font-size: 15px; font-weight: 700; }
.mode button:focus-visible { outline: 3px solid var(--gold); outline-offset: 2px; }
.keys-1 { background: #ffd7e3; }
.keys-2 { background: #d3e8ff; }
.keys h3 { margin: 0 0 8px; font-size: 17px; font-weight: 900; }
.keys dl { margin: 0; display: grid; gap: 4px; }
.keys dl div { display: grid; grid-template-columns: 92px 1fr; align-items: center; gap: 8px; }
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
.result :is(td, th) { padding: 3px 0; width: 33%; font-size: 15px; overflow-wrap: anywhere; }
.panel .standing { margin: 14px 0 0; }
.result tbody th { font-weight: 500; }
.result tbody td { font-size: 19px; font-weight: 700; opacity: 0.6; font-variant-numeric: tabular-nums; }
.panel .tip { margin: 12px 0 0; font-size: 14px; line-height: 1.5; text-align: left; }
.tip b { margin-right: 0.6em; color: var(--gold); }
.result tbody td.best { opacity: 1; font-weight: 900; }

.below { max-width: 1500px; margin: 22px auto 0; display: grid; grid-template-columns: 1.4fr 1fr; gap: 40px; }
.below h2 { margin: 0 0 10px; font-size: 18px; font-weight: 900; }
.below :is(ul, ol) { margin: 0; padding: 0 0 0 20px; line-height: 1.8; }
.below strong { color: var(--gold); }
.below ol { list-style: none; padding: 0; }
.below ol li { display: grid; grid-template-columns: 1fr auto 6.5em; gap: 14px; }
.below time { text-align: right; opacity: 0.8; }
.rec-head { display: flex; justify-content: space-between; align-items: start; }

@keyframes jolt { 0% { transform: scale(1.32) rotate(-4deg); } 45% { transform: scale(0.96) rotate(2deg); } }
@keyframes jolt-again { 0% { transform: scale(1.32) rotate(-4deg); } 45% { transform: scale(0.96) rotate(2deg); } }
@keyframes slam { 0% { transform: scale(2.4); opacity: 0; } }
@keyframes ready { to { filter: brightness(1.25); } }
@keyframes cutin { 0% { transform: translateX(var(--from)) rotate(-4deg); } 25%, 80% { transform: rotate(-4deg); opacity: 1; } 100% { transform: rotate(-4deg) scaleY(0.2); opacity: 0; } }
@keyframes throb { to { transform: translateX(-50%) scale(1.12); } }
/* 舞台偏矮時收緊說明，招式多的遊戲也不用捲動 */
@container (max-height: 660px) {
  .panel { padding: 14px 26px 18px; }
  .panel h2 { font-size: 28px; }
  .panel p { margin-bottom: 10px; }
  .keys section { padding: 8px 14px; }
  .keys dl { gap: 2px; }
  .keys dd { line-height: 1.3; }
  kbd { padding: 2px 6px; border-bottom-width: 3px; }
  .actions { margin-top: 12px; }
}
@media (max-width: 760px) {
  .below, .keys { grid-template-columns: 1fr; }
  .stage { aspect-ratio: auto; height: calc(100vh - 84px); }
  .panel { padding: 16px; }
}
/* 手機版：舞台佔滿整個螢幕，選單改成大按鈕 */
.brawl.phone { --safe-left: env(safe-area-inset-left, 0px); position: fixed; inset: 0; min-height: 0; padding: 0; overflow: hidden; overscroll-behavior: none; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.phone .stage, .pixel.phone .stage { width: 100%; height: 100%; max-width: none; max-height: none; aspect-ratio: auto; border: 0; box-shadow: none; }
.phone.live, .phone.live .stage, .phone.live .stage :deep(canvas) { touch-action: none; }
.pixel.phone .plate-1 { left: calc(8px + env(safe-area-inset-left)); }
.pixel.phone .plate-2 { right: calc(8px + env(safe-area-inset-right)); }
.pixel.phone .plate { width: min(58cqh, 36cqw); }
.pixel.phone .plate-name { font-size: max(2.7cqh, 13px); }
.pixel.phone .gauge { height: max(2.6cqh, 11px); border-width: 2px; }
.pixel.phone .gauge.full { height: max(3.4cqh, 16px); }
.pixel.phone .gauge span { font-size: max(2.2cqh, 11px); line-height: 12px; }
.pause {
  position: absolute; top: 8px; left: calc(50% + 64px); width: 44px; height: 44px; display: flex; justify-content: center; align-items: center; gap: 6px;
  background: rgb(18 10 36 / 0.6); border: 2px solid rgb(255 244 224 / 0.5); touch-action: manipulation;
}
.pause i { width: 6px; height: 18px; background: var(--paper); }
.phone .panel { width: min(640px, calc(100% - 24px - env(safe-area-inset-left) - env(safe-area-inset-right))); max-height: calc(100% - 12px); padding: 12px 20px 14px; touch-action: pan-y; }
.phone .basics { top: max(17cqh, 62px); bottom: auto; max-width: 62%; padding: 5px 12px; font-size: 14px; }
.phone .basics p { margin: 0; font-size: 14px; }
.phone .cue { font-size: 15px; }
.phone .panel h2 { font-size: 23px; }
.phone .panel p { margin-bottom: 8px; font-size: 14px; line-height: 1.5; }
/* 結算表左右並排，按鍵不用捲動就看得到 */
.phone .result {
  right: auto; left: 50%; transform: translate(-50%, -50%); display: grid; grid-template: 'title title' auto 'table tip' 1fr 'table actions' auto / 1.15fr 1fr; gap: 6px 22px; align-items: center;
}
.phone .result h2 { grid-area: title; margin: 0; }
.phone .result table { grid-area: table; }
.phone .result :is(td, th) { padding: 0; font-size: 14px; line-height: 1.55; }
.phone .result tbody td { font-size: 16px; }
.phone .result .tip { grid-area: tip; margin: 0; font-size: 14px; }
.phone .result .actions { grid-area: actions; flex-wrap: wrap; }
.how { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; text-align: left; font-size: 14px; line-height: 1.4; }
.how li { display: grid; grid-template-columns: 5em 1fr; gap: 8px; }
.how b { color: var(--gold); }
.options { margin-top: 10px; }
.phone .actions { margin-top: 12px; align-items: center; }
.phone .launch { gap: 0 14px; }
.phone .strength { margin-top: 10px; }
.phone .strength button { min-height: 40px; padding: 4px 11px; }
.phone .strength span { margin-right: 6px; }
.phone .go { min-height: 48px; padding: 10px 24px; }
.phone .panel .install { margin: 10px 0 0; font-size: 13px; }
.extras { display: flex; justify-content: center; gap: 10px; margin-top: 14px; }
.phone .chip { display: inline-grid; place-items: center; min-height: 44px; }
/* 小手機加上網址列時高度很矮，選單排緊一點，不用捲動 */
@media (max-height: 340px) {
  .phone .panel { padding: 8px 18px 10px; }
  .phone .panel h2 { margin-bottom: 4px; font-size: 20px; }
  .phone .actions, .phone .panel .install, .phone .extras { margin-top: 8px; }
}
.rotate { display: none; }
@media (orientation: portrait) {
  .rotate { position: absolute; inset: 0; z-index: 5; display: grid; align-content: center; justify-items: center; gap: 16px; padding: 24px; text-align: center; background: #1e1238; }
  .rotate h2 { margin: 0; font-size: 24px; font-weight: 900; color: var(--gold); }
  .rotate p { margin: 0; line-height: 1.6; }
  .rotate i { width: 52px; height: 92px; border: 5px solid var(--paper); border-radius: 10px; animation: turn 2.2s infinite; }
}
@keyframes turn { 0%, 25% { transform: none; } 60%, 100% { transform: rotate(-90deg); } }
@media (prefers-reduced-motion: reduce) {
  .rotate i { animation: none; transform: rotate(-90deg); }
  .pct.jolt, .callout, .combo, .clock.hurry, .cutin, .gauge.full { animation: none; }
}
</style>
