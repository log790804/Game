<template>
  <ArcadeGame ref="shell" class="game26" :class="{ pop: settings.pack === 'pop', touch: isTouch }" :game="game">
    <template #options><PackOptions :settings="settings" /></template>
    <template #pc-options><PackOptions :settings="settings" /></template>
  </ArcadeGame>
  <Teleport v-if="stage" :to="stage"><BuzzStage :get-sim="() => current" :muted="quiet" :titles="titles" /></Teleport>
</template>

<script setup>
import { onMounted, reactive, ref, shallowRef } from 'vue'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { withKey } from '@/shared/arcade/solo'
import { assetUrl } from '@/utils/assetUrl'
import { createBot } from './bot'
import BuzzStage from './BuzzStage.vue'
import { BUZZ, createBuzzSim, lower } from './buzz'
import { playBeat, playPulse, sing, singUnit } from './music'
import PackOptions from './PackOptions.vue'
import { createScene } from './render/scene'
import { popSongs, useSettings } from './settings'
import { createSim, naming, racing, RULES } from './sim'
import { SONGS } from './songs'

const settings = useSettings()
const shell = ref(null)
const stage = shallowRef(null)
const titles = reactive({}) // 自選歌曲的名稱，播放時由 YouTube 提供
let current = null
const quiet = () => { try { return localStorage.getItem('arcade.muted') === '1' } catch { return false } }
onMounted(() => { stage.value = shell.value.$el.querySelector('.stage .host').parentElement })
// 選單背後的示範畫面沒有 solo 這個欄位，一律用內建曲庫，才不會自己播影片
function build(o) {
  const pop = 'solo' in o && settings.pack === 'pop'
  current = pop ? createBuzzSim({ ...o, songs: popSongs(settings) }) : createSim({ ...o, pack: settings.pack === 'pop' ? 'all' : settings.pack })
  return current
}
const judging = (sim, i) => sim.buzz && sim.mode === 'check' && !sim.auto() && sim.judge() === i
const buzzing = (sim, i) => sim.buzz && (sim.mode === 'buzz' || (sim.mode === 'sing' && sim.by === i))
// 手機按鍵上直接寫選項
const option = (k) => (sim, i) => {
  const p = sim.players[i]
  const card = p.done >= 0 || p.out ? null : sim.card(p)
  const n = card ? sim.slot(p, k) : -1
  return !card ? '' : p.bad.includes(n) ? '✗' : card.list[n]
}

const game = {
  id: 'game26',
  title: '接歌對決',
  theme: { pixel: true, page: '#1d0f3c', chip: '#5a2f88' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '音樂停了，下一句是什麼？',
  blurb: '流行歌唱到一半停下來，搶先按下搶答，開口把下一句唱出來。唱對打對手，唱錯扣自己！',
  goText: '開唱！',
  overText: '演唱結束！',
  ownMusic: true,
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], power: ['KeyF', 'KeyG'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], power: ['Period', 'Slash', 'Numpad1'] }
  ],
  keyNames: [{ move: 'W A S D', power: 'F' }, { move: '↑ ↓ ← →', power: '.' }],
  pad: { power: [4, 5, 6, 7], up: [12, 3], down: [13, 0], left: [14, 2], right: [15, 1] },
  controls: [
    ['move', '選字；流行歌判定時，左是唱錯、右是唱對'],
    ['power', '流行歌搶答；老歌能量滿時讓對手走音']
  ],
  solo: {
    goal: '音樂停下後，比電腦先接出下一句',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', power: 'space d' },
    controls: [
      ['left up right down', '選字；流行歌判定時，左是唱錯、右是唱對'],
      ['space d', '流行歌搶答；老歌能量滿時讓電腦走音']
    ],
    note: '流行歌要自己誠實判定有沒有唱對；老歌用選項作答，不用唱出聲。'
  },
  tips: [
    `流行歌搶答：唱對讓對手扣 ${BUZZ.right} 到 ${BUZZ.right + BUZZ.quick} 滴血，越快搶到越痛；唱錯自己扣 ${BUZZ.wrong} 滴。`,
    '流行歌沒人搶時會再放一次，第二次還是沒人搶就換下一首。',
    `老歌曲庫有 ${SONGS.length} 首：兒歌、老歌、唸謠、唐詩和英文歌，開始前可以選只玩哪一種。`,
    `老歌：先唱完的人出手，基本 ${RULES.base} 滴血；對手每少接一個字再加 ${RULES.perChar} 滴，一個字都沒選錯再加 ${RULES.clean} 滴。`,
    `老歌：對手先唱完也別放棄：你還有 ${RULES.grace} 秒，多接一個字就少受一點傷。`,
    '老歌：選錯會停頓一下。四個選項裡常混著「下下個字」，看太快就會按錯。',
    `老歌：每三首有一首是搶答名稱：答對讓對手扣 ${RULES.name} 滴血，答錯自己扣 ${RULES.wrongName} 滴，而且這首不能再答。`,
    '老歌：接對字會累積能量。能量滿了可以立刻用，也可以留著：自己走音時再放，會彈回給對手。',
    '老歌：走音時選項會順著方向轉。先看好字在哪裡，等它換完位置再按。',
    `最後一首傷害加倍，落後很多也能翻盤。`
  ],
  createSim: build,
  createBot,
  createView: createScene,
  touch: {
    blurb: '流行歌唱到一半停下來，比電腦先按搶答，開口把下一句唱出來！',
    goal: '音樂停下後，搶先接出下一句',
    layout: 'lanes',
    help: [['搶答', '流行歌一停就點，開口唱下一句'], ['唱完了', '唱完點，放原唱對答案'], ['唱對唱錯', '聽完原唱，自己老實判定'], ['四個字', '老歌：依序點對的字接完'], ['干擾', '老歌：能量滿時讓電腦走音']],
    buttons: [
      ...['left', 'up', 'down', 'right'].map((d) => {
        const pick = option({ left: 0, up: 1, right: 2, down: 3 }[d])
        const side = d === 'left' || d === 'right'
        return {
          keys: [d],
          text: (sim, i) => (!sim.buzz ? pick(sim, i) : judging(sim, i) ? (d === 'left' ? '唱錯' : '唱對') : sim.mode === 'sing' ? '唱完了' : '搶答'),
          show: (sim, i) => !sim.buzz || (side && (judging(sim, i) || buzzing(sim, i))),
          lit: (sim) => sim.buzz && sim.mode === 'buzz'
        }
      }),
      { keys: ['power'], text: '干擾', super: true, show: (sim) => racing(sim) || naming(sim) }
    ]
  },
  hud: (sim) => ({
    clock: sim.phase === 'fight' && (racing(sim) || naming(sim) || (sim.buzz && (sim.mode === 'buzz' || sim.mode === 'sing'))) ? Math.ceil(Math.max(0, sim.left)) : '',
    hurry: sim.left <= 4,
    plates: sim.players.map((p, i) => ({ value: p.hp, heat: (RULES.hp - p.hp) * 1.2, hp: p.hp, hpMax: RULES.hp, gauge: sim.buzz ? undefined : Math.floor(p.gauge), ready: sim.buzz ? '' : withKey('干擾', i, ['F', '.'], 'D') }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (name, key) => ({ label: name, a: a.stats[key], b: b.stats[key] })
    // 選錯次數和秒數都是越少越好
    const few = (name, key) => ({ ...row(name, key), best: lower(a.stats[key], b.stats[key]) })
    const quick = (name) => {
      const [x, y] = [a, b].map((p) => (p.stats.fast ? p.stats.fast.toFixed(1) : ''))
      return { label: name, a: x ? `${x} 秒` : '沒有', b: y ? `${y} 秒` : '沒有', best: lower(x ? Number(x) : Infinity, y ? Number(y) : Infinity) }
    }
    if (sim.buzz) {
      return { scores: [a.hp, b.hp], rows: [{ label: '剩餘血量', a: a.hp, b: b.hp }, row('搶到', 'buzz'), row('唱對', 'right'), few('唱錯', 'wrong'), quick('最快搶答')] }
    }
    return {
      scores: [a.hp, b.hp],
      rows: [{ label: '剩餘血量', a: a.hp, b: b.hp }, row('接對的字', 'chars'), row('最長連對', 'best'), row('搶先接完', 'wins'), row('答對名稱', 'names'), few('選錯', 'wrong'), quick('最快每字')]
    }
  },
  onEvent(e, { say, sfx: s, audio, cutin, slowMo, rumble, sim }) {
    const { tone, hiss } = audio
    // 流行歌的聲音來自影片，這裡只加提示音，字幕也不蓋在影片上
    if (sim.buzz && ['song', 'draw'].includes(e.type)) return
    switch (e.type) {
      case 'song':
        hiss({ t: 0.5, v: 0.14, f: 900, to: 4200 })
        hiss({ t: 0.9, v: 0.05, f: 5200, at: 0.45 }) // 唱針落下的沙沙聲
        tone({ f: 180, to: 90, t: 0.12, v: 0.4, at: 0.42 })
        break
      case 'note': sing(audio, e.midi, e.len, sim.mode === 'sing' ? 0.24 : 0.2); break
      case 'beat': playBeat(audio, e); break
      case 'pulse': playPulse(audio, e); break
      case 'cut':
        // 唱盤急停
        tone({ f: 520, to: 60, t: 0.42, type: 'sawtooth', v: 0.14 })
        hiss({ t: 0.3, v: 0.25, f: 3600, to: 300 })
        say('換你唱！', 'small', 800)
        break
      case 'race': case 'name': s.go(); break
      case 'right': singUnit(audio, e.notes); break
      case 'wrong': tone({ f: 170, to: 120, t: 0.22, type: 'sawtooth', v: 0.14 }); hiss({ t: 0.08, v: 0.2, f: 700 }); rumble(e.id, 0.4, 120); break
      case 'finish': if (e.first) { [784, 988, 1175, 1568].forEach((f, i) => tone({ f, t: 0.25, type: 'triangle', v: 0.16, at: 0.1 + i * 0.07 })); rumble(e.id, 0.5, 160) } else s.item(); break
      case 'named': cutin(e.id, '我知道！'); s.parry(); break
      case 'tell': if (e.winner < 0) say('沒人答對！', 'small', 1000); break
      case 'jam': cutin(e.id, e.back ? '走音反彈！' : '走音攻擊！'); s.superStart(); rumble(1 - e.id, 0.7, 260); break
      case 'spin': tone({ f: 480, to: 300, t: 0.14, type: 'square', v: 0.05 }); break
      case 'gaugeFull': s.full(); break
      case 'noSkill': tone({ f: 150, t: 0.12, type: 'square', v: 0.1 }); break
      case 'hit':
        if (e.why === 'self') { s.guardBreak(); break }
        s.bigSwing()
        for (const at of [0.2, 0.3]) { tone({ f: 150, to: 40, t: 0.3, v: 0.6, at }); hiss({ t: 0.25, v: 0.4, f: 1600, to: 200, at }) }
        if (e.last) { s.ko(); slowMo(0.35, 0.6) } else if (e.n >= 22) slowMo(0.5, 0.25)
        rumble(e.id, Math.min(1, 0.4 + e.n / 30), 280)
        break
      case 'stop': tone({ f: 520, to: 60, t: 0.35, type: 'sawtooth', v: 0.14 }); s.go(); break
      case 'buzz': s.clash(); [880, 1175].forEach((f, i) => tone({ f, t: 0.3, type: 'square', v: 0.12, at: i * 0.09 })); rumble(e.id, 0.6, 180); break
      case 'verdict': if (e.ok) s.win(); else s.guardBreak(); break
      case 'offline': settings.pack = 'all'; say('連不上 YouTube，改用內建曲庫', 'small', 2600); break
      case 'draw': s.fall(); break
      default:
    }
  }
}
</script>

<style scoped>
/* 手機按鍵上就是歌詞選項，字要大；英文歌名比較長時自動換行 */
.game26 :deep(.lanes button.lit) { color: #120a24; background: #ffc83a; }
.game26 :deep(.lanes :is(.b1, .b2, .b3, .b4)) { font-size: 19px; line-height: 1.1; }
/* 大字幕往下移，不蓋住點唱機上的歌詞 */
.game26 :deep(.callout.small) { padding: 26cqh 0 0; }
/* 流行歌的提示寫在影片下面，開場說明不重複寫，也不能蓋住 YouTube 影片 */
.pop :deep(:is(.duo-basics, .basics) > p), .pop.touch :deep(.basics) { display: none; }
</style>
