<template>
  <div class="tank-war">
    <ArcadeGame :game="game" />
  </div>
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createSim } from './sim'
import { createBot } from './bot'
import { createScene, HEART } from './render/scene'
import { playSound } from './sound'
import { assetUrl } from '@/utils/assetUrl'

const WEAPON = { triple: '散彈', pierce: '貫通砲', homing: '追蹤彈', mine: '地雷' }
const READY = ['必殺 F+G', '必殺 .+/']

const game = {
  id: 'game11',
  title: '坦克大戰',
  heading: '轟掉對手的基地',
  blurb: '擊毀對手的坦克，趁他重生的空檔攻城。基地耐久先歸零的一方落敗。',
  goText: '開砲！',
  overText: '基地淪陷！',
  theme: { pixel: true, page: '#1e1a40', chip: '#3a3478' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G11/pixel/face${i}.png`)),
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], attack: ['KeyF'], power: ['KeyG'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], attack: ['Period', 'Numpad1'], power: ['Slash', 'Numpad2'] }
  ],
  pad: { attack: [0, 2, 7], power: [1, 3, 6] },
  controls: [
    ['up left down right', '移動與瞄準，共八個方向'],
    ['attack', '開火，按住蓄力，放開射出重砲'],
    ['power', '衝刺：撞飛對手、撞碎磚牆、反彈砲彈'],
    ['attack power', '能量滿時同時按：流星轟炸']
  ],
  tips: [
    '蓄力時砲口會鎖定方向，可以一邊平移一邊瞄準。',
    '砲彈飛到面前時朝它衝刺，會反彈回去，而且更快、更痛。',
    '砲彈打到鋼牆會彈一次，可以繞過轉角攻擊。油桶會爆炸，也會炸到自己。',
    '停在草叢裡不動、不開火就會隱形。水面擋得住坦克，擋不住砲彈。',
    '空投箱有散彈、貫通砲、追蹤彈、地雷和護盾。有基地受損後，還會出現維修箱。',
    '最後 30 秒是狂熱時間：基地受到的傷害變成 1.5 倍，空投也更頻繁。'
  ],
  createSim,
  createBot,
  createView: createScene,
  hud: (sim) => ({
    clock: sim.sudden ? '驟死' : Math.ceil(sim.left),
    hurry: sim.frenzy,
    plates: sim.tanks.map((t, i) => ({
      value: sim.bases[i].hp,
      hp: sim.bases[i].hp,
      hpMax: 100,
      heat: (100 - sim.bases[i].hp) * 1.4,
      gauge: Math.floor(t.gauge),
      ready: READY[i],
      note: !t.alive ? `${Math.max(1, Math.ceil(t.dead))} 秒後重生` : t.weapon ? `${WEAPON[t.weapon]} ×${t.ammo}` : ''
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.tanks.map((t) => t.stats)
    const row = (label, k, m = 1) => ({ label, a: a[k] * m, b: b[k] * m })
    return {
      scores: sim.bases.map((b2) => b2.hp),
      rows: [
        { label: '基地耐久', a: sim.bases[0].hp, b: sim.bases[1].hp },
        row('擊毀坦克', 'kills'),
        row('坦克傷害', 'dealt', HEART),
        row('反彈砲彈', 'deflects'),
        row('衝撞命中', 'rams'),
        row('搶到空投', 'crates')
      ]
    }
  },
  onEvent(e, ctx) {
    const { say, slowMo, rumble, cutin, audio, sfx } = ctx
    playSound(e, audio)
    switch (e.type) {
      case 'hit': rumble(e.id, 0.4 + e.hp * 0.25, 120 + e.hp * 70); break
      case 'kill': rumble(e.id, 1, 450); slowMo(0.35, 0.4); break
      case 'deflect': rumble(e.id, 0.6, 120); slowMo(0.4, 0.18); break
      case 'clash': rumble(0, 0.8, 180); rumble(1, 0.8, 180); break
      case 'super': cutin(e.id, '流星轟炸'); break
      case 'drop': say('空投來了！', 'small', 800); break
      case 'frenzy': say('狂熱時間！', 'hot', 1400); audio.setHot(true); sfx.go(); break
      case 'sudden': say('驟死戰！', 'hot', 1600); sfx.go(); break
      case 'baseDown': slowMo(0.25, 1.4); rumble(0, 1, 700); rumble(1, 1, 700); break
      default:
    }
  }
}
</script>

<style scoped>
/* 戰場佔滿畫面，所以把像素主題的名牌壓成上緣一條，不擋到場地 */
.tank-war :deep(.pixel .plate) {
  top: 0; width: 60cqh; height: 6.8cqh; box-sizing: border-box; padding: 0.5cqh 1cqh; gap: 0.2cqh 1.2cqh;
  grid-template: 'face name pct' 2.8cqh 'face gauge pct' 2.4cqh / 5.4cqh 1fr auto;
}
.tank-war :deep(.pixel .plate-1) { left: 0; }
.tank-war :deep(.pixel .plate-2) { right: 0; grid-template: 'pct name face' 2.8cqh 'pct gauge face' 2.4cqh / auto 1fr 5.4cqh; }
.tank-war :deep(.pixel .portrait) { width: 5.4cqh; height: 5.4cqh; border-width: 0.3cqh; }
.tank-war :deep(.pixel .pct) { font-size: 5cqh; line-height: 1; }
.tank-war :deep(.pixel .plate-name) { font-size: 2.4cqh; line-height: 1; }
.tank-war :deep(.pixel .gauge) { height: 2.3cqh; border-width: 0.3cqh; }
.tank-war :deep(.pixel .gauge span) { font-size: 1.9cqh; line-height: 1.7cqh; }
.tank-war :deep(.pixel .note) { position: absolute; top: 100%; left: 1cqh; margin-top: 0.8cqh; white-space: nowrap; font-size: 2.8cqh; }
.tank-war :deep(.pixel .plate-2 .note) { left: auto; right: 1cqh; }
.tank-war :deep(.pixel .clock) { top: 0.4cqh; font-size: 5.6cqh; }
.tank-war :deep(.pixel .callout.small) { font-size: 5.4cqh; padding-bottom: 66cqh; }
.tank-war :deep(.pixel .cutin) { top: 12%; bottom: auto; font-size: 6.5cqh; padding: 0.6cqh 0; -webkit-text-stroke-width: 1cqh; }
.tank-war :deep(.keys dl div) { grid-template-columns: 124px 1fr; }
</style>
