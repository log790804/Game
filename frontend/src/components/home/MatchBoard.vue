<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { gameLobbyCards } from '@/data/gameLobby'
import { addExtra, currentMatch, playerStats, scoreOf, statusOf, swapChoices, swapGame, TEAM_NAMES, TEAMS, winnerOf } from '@/data/tournament'
import { createGift, giftDone, validGift } from '@/data/giftDraw'
import GiftExchange from '@/components/home/GiftExchange.vue'
import ScoreStrip from '@/components/home/ScoreStrip.vue'
import VictoryCelebration from '@/components/home/VictoryCelebration.vue'
import { assetUrl } from '@/utils/assetUrl'

const props = defineProps({ run: { type: Object, required: true } })
const emit = defineEmits(['again', 'leave'])
const run = props.run
const router = useRouter()

const cards = Object.fromEntries(gameLobbyCards.map((c) => [c.route, { ...c, cover: assetUrl(`/assets/HOME/covers/cover-G${c.no}.webp`) }]))
const score = computed(() => scoreOf(run))
const status = computed(() => statusOf(run))
const match = computed(() => currentMatch(run))
const number = computed(() => run.matches.indexOf(match.value) + 1)
const history = computed(() => run.matches.filter((m) => m.result).map((m, i) => ({ ...m, n: i + 1 })).reverse())
const stats = computed(() => Object.fromEntries(TEAMS.map((t) => [t, playerStats(run, t)])))
const winner = computed(() => winnerOf(run))
// 冠軍隊勝場最多的人；勝場一樣時，上場較少的優先
const star = computed(() => (winner.value === 'draw' ? null : [...stats.value[winner.value]].sort((a, b) => b.wins - a.wins || a.played - b.played)[0]))
const results = computed(() => Object.fromEntries(run.matches.filter((m) => m.result).map((m) => [m.route, m.result])))

// 抽籤動畫：名字與封面快速輪播，最後停在真正的結果
const spin = ref(null)
const mainRef = ref(null)
let timer = 0
const any = (list) => list[Math.floor(Math.random() * list.length)]
const shown = computed(() => {
  if (spin.value) return spin.value
  const m = match.value
  return m?.drawn ? { red: run.players.red[m.red], blue: run.players.blue[m.blue], card: cards[m.route] } : null
})
const focusMain = () => nextTick(() => mainRef.value?.focus({ preventScroll: true }))

function roll(people, done) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); focusMain(); return }
  const m = match.value
  let n = 0
  const tick = () => {
    if (n >= 16) { spin.value = null; done(); focusMain(); return }
    spin.value = {
      red: people ? any(run.players.red) : run.players.red[m.red],
      blue: people ? any(run.players.blue) : run.players.blue[m.blue],
      card: any(Object.values(cards))
    }
    n += 1
    timer = setTimeout(tick, 45 + n * n * 0.7)
  }
  tick()
}
// 結果先決定並存好才播動畫，中途重新整理不會重抽
function draw() {
  roll(true, () => {})
  match.value.drawn = true
}
function swap() {
  swapGame(run)
  roll(false, () => {})
}
function play() {
  router.push({ path: match.value.route, query: { match: match.value.id } })
}
function extra() {
  addExtra(run)
  focusMain()
}
// 交換禮物抽到一半時，離開會清掉名次與選好的位置，先問一次
const giftGoing = computed(() => !!run.gift && run.gift.shown > 0 && !giftDone(run.gift))
const keepGift = () => giftGoing.value && !window.confirm('交換禮物還沒開完，確定要離開嗎？抽到一半的結果會清除。')
function again() {
  if (!keepGift()) emit('again')
}
function leave() {
  if (status.value === 'done' && keepGift()) return
  if (status.value !== 'done' && !window.confirm('確定要結束這場競賽嗎？目前的比分和賽程會清除，隊伍名單會保留。')) return
  emit('leave')
}

const giftOpen = ref(false)
function openGift() {
  if (!validGift(run.gift, run)) run.gift = createGift(run)
  giftOpen.value = true
}
function closeGift() {
  giftOpen.value = false
  focusMain()
}

const celebrate = ref(status.value === 'done' && !run.seen)
function close() {
  celebrate.value = false
  run.seen = true
}
function settle() {
  run.closed = true
  celebrate.value = true
}

// 比完後不聚焦任何按鈕，免得多按一下 Enter 就開新的一場把成績清掉
onMounted(focusMain)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <section class="board px-panel">
    <ScoreStrip :names="['紅隊', '藍隊']" :scores="[score.red, score.blue]">
      <p class="count">
        <template v-if="status === 'playing'">{{ match.extra ? '加賽' : `第 ${number} 局，共 ${score.total} 局` }}</template>
        <template v-else>{{ score.total }} 局全部比完</template>
        <template v-if="score.draw">，平手 {{ score.draw }}</template>
      </p>
      <div class="cells" aria-hidden="true"><i v-for="m in run.matches" :key="m.id" :class="[m.result, { now: m === match }]" /></div>
    </ScoreStrip>

    <div v-if="status === 'playing'" class="versus">
      <div class="fighter is-red" :class="{ rolling: spin }"><span>紅隊</span><b>{{ shown?.red ?? '？' }}</b><small>坐左邊，玩家 1</small></div>
      <div class="game">
        <div class="cover">
          <img v-if="shown" :src="shown.card.cover" alt="">
          <span v-else>？</span>
        </div>
        <h2>{{ shown?.card.title ?? '還沒抽出遊戲' }}</h2>
      </div>
      <div class="fighter is-blue" :class="{ rolling: spin }"><span>藍隊</span><b>{{ shown?.blue ?? '？' }}</b><small>坐右邊，玩家 2</small></div>
      <div class="actions">
        <button v-if="!match.drawn" ref="mainRef" type="button" class="px-btn primary big" @click="draw">抽出這一局</button>
        <template v-else>
          <button ref="mainRef" type="button" class="px-btn primary big" :disabled="!!spin" @click="play">開始對戰</button>
          <button v-if="swapChoices(run).length" type="button" class="px-btn" :disabled="!!spin" @click="swap">換一款遊戲</button>
        </template>
      </div>
    </div>

    <div v-else class="final">
      <template v-if="status === 'tie'">
        <h2>{{ score.red }} 比 {{ score.blue }}，兩隊同分</h2>
        <div class="actions">
          <button ref="mainRef" type="button" class="px-btn primary big" @click="extra">加賽一局</button>
          <button type="button" class="px-btn" @click="settle">以平手結束</button>
        </div>
      </template>
      <template v-else>
        <h2 :class="winner === 'draw' ? '' : `win is-${winner}`">{{ winner === 'draw' ? '兩隊平手' : `${TEAM_NAMES[winner]}獲勝` }}</h2>
        <div class="actions">
          <button type="button" class="px-btn primary big present" @click="openGift">{{ giftGoing ? '繼續交換禮物' : run.gift && giftDone(run.gift) ? '看禮物名單' : '交換禮物' }}</button>
          <button type="button" class="px-btn" @click="again">同樣隊伍再比一次</button>
          <button type="button" class="px-btn" @click="leave">修改隊伍</button>
        </div>
      </template>
    </div>

    <div class="detail">
      <table v-for="t in TEAMS" :key="t" :class="[`is-${t}`, `of-${t}`]">
        <thead><tr><th scope="col">{{ TEAM_NAMES[t] }}隊員</th><th scope="col">上場</th><th scope="col">勝</th></tr></thead>
        <tbody><tr v-for="(p, i) in stats[t]" :key="i" :class="{ idle: !p.played }"><td>{{ p.name }}</td><td>{{ p.played }}</td><td>{{ p.wins }}</td></tr></tbody>
      </table>
      <div class="history">
        <h3>對戰紀錄</h3>
        <ol v-if="history.length">
          <li v-for="m in history" :key="m.id" :class="m.result">
            <span class="r">{{ run.players.red[m.red] }}</span>
            <span class="g">{{ m.extra ? '加賽' : m.n }}．{{ cards[m.route].title }}<em v-if="m.result === 'draw'">平手</em></span>
            <span class="b">{{ run.players.blue[m.blue] }}</span>
          </li>
        </ol>
        <p v-else>比完的每一局會列在這裡，贏的人會亮起來。</p>
      </div>
    </div>
  </section>

  <section class="pool" aria-label="遊戲進度">
    <div v-for="c in cards" :key="c.route" class="tile" :class="results[c.route]"><img :src="c.cover" alt="" loading="lazy"><span>{{ c.title }}</span></div>
  </section>

  <button v-if="status !== 'done'" type="button" class="px-btn small quit" @click="leave">結束這場競賽</button>

  <GiftExchange v-if="giftOpen" :gift="run.gift" :players="run.players" @close="closeGift" />

  <VictoryCelebration
    v-if="celebrate"
    :winner="{ red: 'p1', blue: 'p2', draw: 'draw' }[winner]"
    :names="['紅隊', '藍隊']"
    :scores="[score.red, score.blue]"
    action="看每個人的成績"
    :closable="false"
    :star="star"
    :members="winner === 'draw' || run.players[winner].length > 10 ? [] : run.players[winner]"
    @action="close"
    @close="close"
  />
</template>

<style scoped>
.count { font-weight: 700; }
.cells { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; }
.cells i { width: 14px; height: 14px; background: #3a2a5a; border: 2px solid var(--ink); }
.cells .red { background: var(--red); }
.cells .blue { background: var(--blue); }
.cells .draw { background: var(--dim); }
.cells .now { background: var(--gold); }

.versus {
  display: grid; grid-template-columns: 1fr minmax(340px, 1.1fr) 1fr; border-top: 3px solid var(--ink);
  background: linear-gradient(90deg, var(--red-deep) 50%, var(--blue-deep) 50%);
}
.fighter { display: grid; align-content: center; justify-items: center; gap: 8px; padding: 20px; text-align: center; min-width: 0; }
.fighter span { font: 900 18px/1 var(--display); color: var(--team); }
.fighter b { font: 900 clamp(26px, 3.3vw, 44px)/1.15 var(--display); overflow-wrap: anywhere; -webkit-text-stroke: 6px var(--ink); paint-order: stroke fill; }
.fighter small { font-size: 14px; color: var(--paper); opacity: 0.8; }
.rolling b { opacity: 0.75; }
.game { padding: 24px 0 0; text-align: center; }
.cover { display: grid; place-items: center; aspect-ratio: 16 / 9; background: var(--well); border: 3px solid var(--ink); box-shadow: 0 0 0 3px var(--gold), 0 0 0 6px var(--ink); }
.cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cover span { font: 900 90px/1 var(--display); color: var(--line); }
.game h2 { margin-top: 14px; font: 900 26px/1.2 var(--display); -webkit-text-stroke: 5px var(--ink); paint-order: stroke fill; }
.versus .actions { grid-column: 1 / -1; padding: 16px 20px 26px; }
.actions { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 16px; }

.final { display: grid; justify-items: center; gap: 24px; padding: 40px 20px; border-top: 3px solid var(--ink); }
.final h2 { font: 900 40px/1.2 var(--display); text-align: center; }
.final .win { color: var(--team); }
.present { animation: wiggle 2.4s steps(1) infinite; }
@keyframes wiggle { 0%, 24%, 100% { rotate: 0deg; } 4%, 12%, 20% { rotate: -3deg; } 8%, 16% { rotate: 3deg; } }
@media (prefers-reduced-motion: reduce) { .present { animation: none; } }

.detail { display: grid; grid-template: 'red history blue' / 1fr 1.6fr 1fr; gap: 28px; padding: 22px 26px 26px; border-top: 3px solid var(--ink); }
.of-red { grid-area: red; }
.of-blue { grid-area: blue; }
.history { grid-area: history; min-width: 0; }
table { align-self: start; border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
th { padding-bottom: 8px; font-size: 14px; text-align: right; color: var(--dim); white-space: nowrap; }
:is(th, td):first-child { text-align: left; }
thead th:first-child { font: 900 16px/1.4 var(--display); color: var(--team); }
td { padding: 5px 0; text-align: right; font-weight: 700; border-top: 2px solid #33225a; }
.idle td { color: var(--dim); font-weight: 400; }
h3 { padding-bottom: 8px; font: 900 16px/1.4 var(--display); text-align: center; }
.history p { text-align: center; color: var(--dim); }
.history ol { list-style: none; max-height: 340px; overflow: auto; }
.history li { display: grid; grid-template-columns: 1fr 1.5fr 1fr; gap: 10px; padding: 5px 8px; border-top: 2px solid #33225a; color: var(--dim); }
.r { text-align: right; }
.g { text-align: center; color: var(--paper); }
.g em { margin-left: 8px; font-style: normal; color: var(--gold); }
.red .r { color: var(--red); font-weight: 900; }
.blue .b { color: var(--blue); font-weight: 900; }

.pool { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 12px; padding: 0 6px; }
.tile { background: var(--panel); border: 3px solid var(--ink); }
.tile img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.tile span { display: block; padding: 4px 5px; font-size: 13px; font-weight: 700; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile:is(.red, .blue, .draw) img { filter: brightness(0.4) saturate(0.6); }
.tile.red { background: var(--red); color: var(--ink); }
.tile.blue { background: var(--blue); color: var(--ink); }
.tile.draw { background: var(--dim); color: var(--ink); }
.quit { justify-self: center; }

@media (max-width: 860px) {
  .versus { grid-template-columns: 1fr 1fr; }
  .game { grid-column: 1 / -1; grid-row: 1; padding: 18px 18px 0; }
  .detail { grid-template: 'red blue' 'history history' / 1fr 1fr; padding: 16px; gap: 20px; }
}
</style>
