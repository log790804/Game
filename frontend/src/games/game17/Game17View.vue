<template>
  <ArcadeGame :game="game" class="maze" :class="{ phone: isTouch }" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { createSim, RULES } from './sim'
import { createBot } from './bot'
import { createScene, ITEM_NAMES } from './render/scene'
import { assetUrl } from '@/utils/assetUrl'

const READY = (i) => withKey('必殺', i, ['F+G', '.+/'], 'D')
const TWISTS = { dark: '暗夜迷宮！', gold: '黃金鑰匙：兩分！', crack: '脆弱迷宮：一刀碎！', guard: '石像提早醒來！' }
const SUPER_NAMES = ['破城狂衝', '冥影穿牆']

const game = {
  id: 'game17',
  title: '迷宮競速',
  theme: { pixel: true, page: '#1b1838', chip: '#38307a' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '搶下鑰匙，衝進對面的終點',
  blurb: `紅方往右、藍方往左。帶著鑰匙會變慢，被打中就會掉。先拿 ${RULES.points} 分獲勝。`,
  goText: '開跑！',
  overText: '分出勝負！',
  gaugeName: '必殺技能量',
  controls: [
    ['left right up down', '移動'],
    ['attack', '衝刺斬：打人、敲碎裂牆'],
    ['power', '有道具先用道具，沒有就在身後變石牆'],
    ['attack power', '能量滿時同時按：必殺技']
  ],
  duoGoal: '拿到中間的鑰匙，帶到對面的終點',
  solo: {
    goal: '拿到中間的鑰匙，帶到右邊的終點',
    keys: { left: 'left', right: 'right', jump: 'up', down: 'down', attack: 'space a', power: 's', super: 'd' },
    chord: ['attack', 'power'],
    controls: [
      ['left right up down', '移動'],
      ['space a', '衝刺斬：打人、敲碎裂牆'],
      ['s', '使用道具；沒有道具時，在身後變出石牆'],
      ['d', '能量滿時：必殺技']
    ]
  },
  tips: [
    '地上的道具兩側各一個：疾風靴加速、追蹤靈火會繞路追人、換位和對手互換位置。',
    '靈火飛到面前時揮刀，可以打回去給對手。',
    '橘色的裂牆和對手變出的牆，一刀就能打碎，是最快的捷徑。',
    '被追的時候按石牆封住背後。對手剛好踩在上面，會被頂飛。',
    '紫色閃爍的地方馬上要變形：發亮的牆會降下，地上的斜紋會升起新牆。',
    '綠色晶石累積能量。紅方必殺一路撞破牆壁，藍方必殺直接穿牆。',
    '拖太久石像會醒來追拿鑰匙的人，砍它一刀可以讓它暈住。'
  ],
  touch: {
    stick: true,
    blurb: `你是紅方，拿到鑰匙後往右邊的終點衝。帶著鑰匙會變慢，被打中就會掉。先拿 ${RULES.points} 分獲勝。`,
    help: [['左手滑動', '在迷宮裡跑，轉角可以先推好方向'], ['揮刀', '衝刺斬：打人、敲碎裂牆'], ['石牆', '在身後變出石牆，擋住追兵'], ['道具', '撿到道具時，石牆鍵會變成道具']],
    buttons: [
      { keys: ['attack'], text: '揮刀' },
      { keys: ['power'], text: (sim, i) => ITEM_NAMES[sim.runners[i].item] ?? `石牆 ${sim.runners[i].walls}`, lit: (sim, i) => !!sim.runners[i].item },
      { keys: ['attack', 'power'], text: '必殺', super: true }
    ],
    // 稍微推歪時只算主要方向；真的斜推就兩個方向都給，轉角會自動選走得通的
    map([me]) {
      if (Math.abs(me.x) < Math.abs(me.y) * 0.45) me.x = 0
      else if (Math.abs(me.y) < Math.abs(me.x) * 0.45) me.y = 0
    }
  },
  createSim,
  createBot,
  createView: createScene,
  hud: (sim) => ({
    clock: sim.sudden ? '驟死' : Math.ceil(sim.left),
    hurry: sim.sudden || sim.left <= 30,
    plates: sim.runners.map((p, i) => ({
      value: sim.scores[i], gauge: Math.floor(p.gauge), ready: READY(i), pips: sim.scores[i], pipsMax: RULES.points, note: p.item ? `道具 ${ITEM_NAMES[p.item]}` : `石牆 ${p.walls}`
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.runners.map((p) => p.stats)
    return {
      scores: [...sim.scores],
      rows: [
        { label: '得分', a: sim.scores[0], b: sim.scores[1] },
        { label: '命中對手', a: a.hits, b: b.hits },
        { label: '搶走鑰匙', a: a.steals, b: b.steals },
        { label: '打碎牆壁', a: a.broken, b: b.broken },
        { label: '必殺技', a: a.supers, b: b.supers }
      ]
    }
  },
  onEvent(e, { say, sfx: s, audio, slowMo, rumble, cutin, names }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'slash': s.swing(); break
      case 'hit':
        s.hit(e.steal ? 0.85 : 0.5)
        rumble(e.id, 0.8, 220)
        if (e.by >= 0) rumble(e.by, 0.3, 90)
        if (e.steal) slowMo(0.35, 0.3)
        break
      case 'slam': s.hit(0.35); break
      case 'save': slowMo(0.25, 0.55); s.superStart(); break
      case 'pick': [880, 1319].forEach((f, i) => tone({ f, t: 0.12, type: 'square', v: 0.09, at: i * 0.06 })); break
      case 'use':
        if (e.kind === 'boot') { hiss({ t: 0.35, v: 0.35, f: 600, to: 4200 }); tone({ f: 330, to: 990, t: 0.25, type: 'triangle', v: 0.2 }) } else if (e.kind === 'wisp') { hiss({ t: 0.4, v: 0.4, f: 2600, to: 400 }); tone({ f: 700, to: 240, t: 0.35, type: 'sawtooth', v: 0.12 }) } else {
          tone({ f: 240, to: 1400, t: 0.26, type: 'sine', v: 0.3 }); tone({ f: 1400, to: 240, t: 0.26, type: 'sine', v: 0.3 }); s.boom(); rumble(0, 0.6, 180); rumble(1, 0.6, 180)
        }
        break
      case 'reflect': s.clash(); rumble(e.id, 0.5, 110); break
      case 'boltEnd': hiss({ t: 0.2, v: 0.2, f: 1800, to: 300 }); break
      case 'clash': s.clash(); rumble(0, 0.7, 150); rumble(1, 0.7, 150); break
      case 'armor': s.guard(); break
      case 'break':
        hiss({ t: 0.22, v: 0.5, f: 1500, to: 160, type: 'lowpass' })
        tone({ f: 150, to: 50, t: 0.18, v: 0.5 })
        for (let i = 0; i < 3; i += 1) hiss({ t: 0.04, v: 0.2, f: 2400 - i * 500, at: 0.08 + i * 0.05 })
        break
      case 'wall': tone({ f: 70, to: 210, t: 0.16, type: 'sawtooth', v: 0.22 }); hiss({ t: 0.16, v: 0.35, f: 300, to: 1500 }); break
      case 'wallGone': hiss({ t: 0.14, v: 0.12, f: 900, to: 200 }); break
      case 'fail': tone({ f: 180, to: 130, t: 0.1, type: 'square', v: 0.07 }); break
      case 'shard': tone({ f: 1046, to: 1568, t: 0.09, type: 'triangle', v: 0.12 }); break
      case 'port': tone({ f: 300, to: 1500, t: 0.22, type: 'sine', v: 0.25 }); hiss({ t: 0.25, v: 0.18, f: 800, to: 5000 }); break
      case 'keyLand': [784, 1175, 1568].forEach((f, i) => tone({ f, t: 0.3, type: 'triangle', v: 0.18, at: i * 0.05 })); tone({ f: 110, to: 45, t: 0.25, v: 0.5 }); break
      case 'take': s.item(); break
      case 'gaugeFull': s.full(); break
      case 'super': s.superStart(); cutin(e.id, SUPER_NAMES[e.id]); break
      case 'superGo': s.boom(); rumble(e.id, 0.8, 300); break
      case 'rumble': hiss({ t: 1.5, v: 0.4, f: 90, to: 170, type: 'lowpass' }); tone({ f: 48, to: 62, t: 1.4, type: 'sawtooth', v: 0.14 }); break
      case 'shift': hiss({ t: 0.3, v: 0.55, f: 500, to: 80, type: 'lowpass' }); tone({ f: 95, to: 38, t: 0.3, v: 0.6 }); break
      case 'guardWake': say('石像甦醒！', 'lost', 1100); tone({ f: 60, to: 140, t: 0.7, type: 'sawtooth', v: 0.25 }); s.boom(); break
      case 'guardHit': s.guardBreak(); break
      case 'goal':
        s.ko()
        ;[523, 659, 784, 1046].forEach((f, i) => tone({ f, t: 0.3, type: 'square', v: 0.1, at: 0.12 + i * 0.08 }))
        rumble(e.id, 1, 400)
        slowMo(e.last ? 0.25 : 0.4, e.last ? 1.2 : 0.5)
        if (!e.last) say(`${names[e.id]} ${e.worth > 1 ? '拿下兩分' : '得分'}！`, 'start', 1300)
        break
      case 'round': say(TWISTS[e.twist] ?? '迷宮重組！', 'small', 1450); hiss({ t: 1, v: 0.4, f: 120, to: 300, type: 'lowpass' }); break
      case 'roundGo': say(e.point ? '賽點！' : '開跑！', e.point ? 'hot' : 'start', e.point ? 900 : 600); s.go(); break
      case 'sudden': say('驟死戰！', 'hot', 1700); audio.setHot(true); s.go(); break
      default:
    }
  }
}
</script>

<style scoped>
/* 迷宮要整座入鏡，所以把 HUD 壓成一條細列 */
.maze :deep(.plate) {
  top: 1cqh; width: 62cqh; padding: 0.7cqh 1cqh; gap: 0.5cqh 1.2cqh;
  grid-template: 'face name lives note pct' auto 'face gauge gauge gauge pct' auto / 7.4cqh auto auto 1fr auto;
}
.maze :deep(.plate-1) { left: 1.4cqh; }
.maze :deep(.plate-2) { right: 1.4cqh; grid-template: 'pct note lives name face' auto 'pct gauge gauge gauge face' auto / auto 1fr auto auto 7.4cqh; }
.maze :deep(.portrait) { width: 7.4cqh; height: 7.4cqh; }
.maze :deep(.pct) { font-size: 7.6cqh; min-width: 0.9em; text-align: center; }
.maze :deep(.note) { grid-area: note; font-size: 2.4cqh; min-height: 0; -webkit-text-stroke-width: 0.7cqh; justify-self: end; }
.maze :deep(.plate-2 .note) { justify-self: start; }
.maze :deep(.lives) { align-self: center; }
.maze :deep(.keys dl div) { grid-template-columns: 128px 1fr; }
.maze :deep(.clock) { top: 1.6cqh; font-size: 7.6cqh; }
/* 招式名稱疊在時鐘的位置，不遮住迷宮 */
.maze :deep(.cutin) { left: calc(50% - 25cqh); right: auto; bottom: auto; top: 1cqh; width: 50cqh; padding: 0.6cqh 0; font-size: 6.4cqh; border-block-width: 0.5cqh; -webkit-text-stroke-width: 1.2cqh; z-index: 1; }
.maze :deep(.callout) { font-size: 11cqh; }
.maze :deep(.callout.count) { font-size: 20cqh; }
.maze :deep(:is(.callout.lost, .callout.small)) { font-size: 7cqh; }
/* 手機：字放大，避開瀏海 */
.maze.phone :deep(.plate) { width: 214px; }
.maze.phone :deep(.plate-1) { left: calc(4px + env(safe-area-inset-left)); }
.maze.phone :deep(.plate-2) { right: calc(4px + env(safe-area-inset-right)); }
.maze.phone :deep(.plate-name) { font-size: 13px; }
.maze.phone :deep(.note) { font-size: 11px; }
</style>
