<template>
  <ArcadeGame :game="game" class="game05" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { assetUrl } from '@/utils/assetUrl'
import { createBot } from './bot'
import { BINDINGS, createSnakeInput, fromPad } from './input'
import { createScene } from './render/scene'
import { createSfx } from './sfx'
import { createSim, lengthOf, RULES } from './sim'

const RAGE_NAMES = ['炎角狂龍', '霜晶狂龍']
const READY = (i) => withKey('變身', i, ['F+G', '.+/'], 'D')

let sfx = null
let sfxOwner = null
let chain = [0, 0]
let lastEat = [0, 0]

const game = {
  id: 'game05',
  title: '貪食蛇對決',
  heading: '咬斷對手的尾巴',
  blurb: `吃水果變長，衝刺咬斷對手。每人 ${RULES.lives} 條命，短於 ${RULES.min} 節就少一條；時間到時，命多的人贏，一樣多就比長度。`,
  goText: '開咬！',
  overText: '分出勝負！',
  gaugeName: '變身能量',
  theme: { pixel: true, page: '#130c2a', chip: '#3a2a66' },
  portraits: [1, 2].map((p) => assetUrl(`/assets/G05/pixel/face${p}.png`)),
  keys: BINDINGS,
  createInput: createSnakeInput,
  keyNames: [
    { left: 'A', right: 'D', up: 'W', down: 'S', bite: 'F', guard: 'G' },
    { left: '←', right: '→', up: '↑', down: '↓', bite: '.', guard: '/' }
  ],
  controls: [
    ['left right', '左右轉彎'],
    ['up down', '上下轉彎'],
    ['bite', '衝刺：咬斷對手，撞自己就收網'],
    ['guard', '硬化：把咬過來的人彈暈'],
    ['bite guard', '能量滿時同時按：變身狂龍']
  ],
  solo: {
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', bite: 'space a', guard: 's', super: 'd' },
    chord: ['bite', 'guard'],
    controls: [
      ['left right up down', '轉彎'],
      ['space a', '衝刺：咬斷對手，撞自己就收網'],
      ['s', '硬化：把咬過來的人彈暈'],
      ['d', '能量滿時：變身狂龍']
    ]
  },
  tips: [
    '沒有衝刺就碰到對手的身體，暈的是自己。繞到對手前面擋路，也能讓他撞上來。',
    '收網：夠長時繞一圈，往自己的身體衝刺，圈裡的東西全歸你；把對手圍住就能重傷他。地上亮起來就代表可以收。',
    '咬得越靠近頭，咬掉的越多。掉下來的鱗晶誰都能吃，要吃回來得快。',
    '衝刺和硬化都會用掉一格體力（頭下方的三顆菱形）。體力會慢慢恢復，吃水果恢復得更快。',
    '用頭去頂炸彈，它就會往前滾，碰到東西就爆炸。小心別把自己也炸了。',
    '落雷會先在頭上聚集烏雲，看準時機按硬化就能擋掉。',
    `最後 ${RULES.frenzyAt} 秒荊棘會往內長。時間到還是平手，就看誰先領先。`
  ],
  touch: {
    stick: true,
    map: fromPad,
    help: [['左邊滑動', '往哪推就往哪轉，手指不用離開'], ['衝刺', '咬斷對手；撞自己就收網'], ['硬化', '把咬過來的人彈暈'], ['變身', '能量滿時出現，變成狂龍']],
    buttons: [
      { keys: ['bite'], text: '衝刺' },
      { keys: ['guard'], text: '硬化' },
      { keys: ['bite', 'guard'], text: '變身', super: true }
    ]
  },
  createSim,
  // 電腦對手調弱：實際表現約為調整前的八成
  createBot: (id, o) => createBot(id, { ...o, level: o.level * 0.9 }),
  createView: createScene,
  hud: (sim) => ({
    clock: sim.sudden ? '驟死' : Math.ceil(sim.left),
    hurry: sim.frenzy || sim.sudden,
    plates: sim.snakes.map((s, i) => ({
      value: s.alive ? lengthOf(s) : 0,
      gauge: Math.floor(s.rage > 0 ? (s.rage / RULES.rageSeconds) * 99 : s.gauge),
      ready: READY(i),
      pips: Math.max(0, s.lives),
      pipsMax: RULES.lives
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.snakes.map((s) => s.stats)
    const scores = sim.snakes.map((s) => RULES.lives - Math.max(0, sim.snakes[1 - s.id].lives))
    const row = (label, k) => ({ label, a: a[k], b: b[k] })
    return {
      scores,
      rows: [
        { label: '對手出局', a: scores[0], b: scores[1] },
        { label: '最後長度', a: lengthIfAlive(sim.snakes[0]), b: lengthIfAlive(sim.snakes[1]) },
        row('咬掉節數', 'cut'),
        row('吃到食物', 'fruit'),
        row('收網', 'nets'),
        row('完美防禦', 'parries'),
        row('變身', 'supers')
      ]
    }
  },
  onEvent(e, { say, audio, slowMo, rumble, cutin, sim }) {
    if (sfxOwner !== audio) { sfxOwner = audio; sfx = createSfx(audio) }
    const s = sfx
    switch (e.type) {
      case 'eat':
        if (e.net) break // 收網時一次吃很多，由收網的音效代表
        if (e.kind === 'gold') { s.gold(); break }
        chain[e.id] = sim.time - lastEat[e.id] < 1.6 && sim.time >= lastEat[e.id] ? chain[e.id] + 1 : 0
        lastEat[e.id] = sim.time
        s.eat(chain[e.id])
        break
      case 'drop': s.drop(); break
      case 'gold': s.goldIn(); break
      case 'net':
        s.net(e.caught || e.n > 2)
        slowMo(e.caught ? 0.08 : 0.25, e.caught ? 0.2 : 0.12)
        rumble(e.id, 0.5, 150)
        if (e.caught) rumble(1 - e.id, 1, 300)
        break
      case 'dash': s.dash(); break
      case 'bite': {
        const big = e.neck || e.rage
        s.bite(big ? 1 : 0.4)
        slowMo(0.06, big ? 0.13 : 0.08)
        rumble(e.target, big ? 1 : 0.7, big ? 260 : 150)
        rumble(e.id, 0.4, 80)
        break
      }
      case 'crash': s.crash(); rumble(e.id, 0.6, 180); break
      case 'bump': s.crash(); rumble(0, 0.6, 150); rumble(1, 0.6, 150); break
      case 'clash': s.clash(); slowMo(0.15, 0.16); rumble(0, 0.8, 180); rumble(1, 0.8, 180); break
      case 'guard': s.guard(); break
      case 'parry': s.parry(); slowMo(0.25, 0.28); break
      case 'empty': s.empty(); break
      case 'kick': s.kick(); break
      case 'boom': s.boom(); slowMo(0.1, 0.08); break
      case 'item': s.item(); if (e.kind === 'storm') s.storm(); break
      case 'zap': s.zap(); rumble(e.target, 0.8, 200); break
      case 'shieldPop': s.pop(); break
      case 'warp': s.warp(); break
      case 'gaugeFull': s.full(); break
      case 'rage': s.rage(); cutin(e.id, RAGE_NAMES[e.id]); slowMo(0.2, 0.35); break
      case 'ko':
        s.ko()
        rumble(e.id, 1, 500)
        slowMo(e.last ? 0.2 : 0.35, e.last ? 1.2 : 0.4)
        break
      case 'respawn': s.respawn(); break
      case 'shrink': s.shrink(); break
      case 'hurry': s.tick(); break
      case 'frenzy': say('荊棘來了！', 'hot', 1500); audio.setHot(true); s.warn(); break
      case 'sudden': say('先領先就贏！', 'lost', 1700); s.go(); break
      default:
    }
  }
}

const lengthIfAlive = (s) => (s.alive ? lengthOf(s) : 0)
</script>

<style scoped>
/* 手機：計分牌改成窄欄放在場地外側，不蓋住場地的角落 */
.game05.phone :deep(.plate) {
  top: 6px; width: 70px; padding: 4px; gap: 3px; justify-items: center;
  grid-template: 'name' auto 'face' auto 'pct' auto 'gauge' auto 'lives' auto / 1fr;
}
.game05.phone :deep(.plate-1) { left: calc(4px + var(--safe-left)); }
.game05.phone :deep(.plate-2) { right: calc(4px + env(safe-area-inset-right)); }
.game05.phone :deep(.portrait) { width: 32px; height: 32px; }
.game05.phone :deep(.pct) { font-size: 22px; min-width: 0; text-align: center; }
.game05.phone :deep(.gauge) { width: 100%; }
/* 硬化疊在衝刺上方，不蓋到場地；變身只在能量滿時出現 */
.game05.phone :deep(.solo .b2) { --x: 29px; --y: 118px; }
.game05.phone :deep(.solo .b3) { --x: 120px; --y: 14px; }
</style>
