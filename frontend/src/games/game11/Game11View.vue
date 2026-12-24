<template>
  <div class="tank-war" :class="{ phone: isTouch }">
    <ArcadeGame :game="game" />
  </div>
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { createSim } from './sim'
import { createBot } from './bot'
import { createScene, HEART } from './render/scene'
import { playSound } from './sound'
import { assetUrl } from '@/utils/assetUrl'

const WEAPON = { triple: '散彈', pierce: '貫通砲', homing: '追蹤彈', mine: '地雷' }
const READY = (i) => withKey('必殺', i, ['F+G', '.+/'], 'D')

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
    ['attack', '開火。按住蓄力，發光瞬間放開最強'],
    ['power', '衝刺：撞飛對手、撞碎磚牆、反彈砲彈'],
    ['attack power', '能量滿時同時按：流星轟炸']
  ],
  duoGoal: '轟掉對手的基地，也要守住自己的',
  solo: {
    goal: '轟掉右邊藍色基地，也要守住自己的',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', attack: 'space a', power: 's', super: 'd' },
    chord: ['attack', 'power'],
    controls: [
      ['up left down right', '移動與瞄準，共八個方向'],
      ['space a', '開火。按住蓄力，發光瞬間放開最強'],
      ['s', '衝刺：撞飛對手、撞碎磚牆、反彈砲彈'],
      ['d', '能量滿時：流星轟炸']
    ]
  },
  tips: [
    '蓄力時砲口會鎖定方向，可以一邊平移一邊瞄準。砲口發光的瞬間放開是完美重砲，更快也更痛。',
    '基地耐久第一次掉到 30 以下會反擊：震開敵人，並讓守方的必殺技立刻集滿。',
    '等待重生時按上或下，可以選擇重生點。對手也看得到你選哪裡。',
    '砲彈飛到面前時朝它衝刺，會反彈回去，而且更快、更痛。',
    '砲彈打到鋼牆會彈一次，可以繞過轉角攻擊。油桶會爆炸，也會炸到自己。',
    '停在草叢裡不動、不開火就會隱形。水面擋得住坦克，擋不住砲彈。',
    '空投箱有散彈、貫通砲、追蹤彈、地雷和護盾。有基地受損後，還會出現維修箱。',
    '最後 45 秒是狂熱時間：基地受到的傷害變成 1.5 倍，空投也更頻繁。'
  ],
  touch: {
    stick: true,
    help: [['左手滑動', '移動與瞄準，共八個方向'], ['開火', '點一下開砲；按住蓄力，發光瞬間放開最強'], ['衝刺', '撞飛對手、撞碎磚牆、反彈砲彈'], ['等待重生', '往上或往下滑，選重生點']],
    buttons: [
      { keys: ['attack'], text: '開火', lit: (sim, i) => sim.tanks[i].charge >= 1 },
      { keys: ['power'], text: '衝刺', lit: (sim, i) => sim.tanks[i].dashCd <= 0 },
      { keys: ['attack', 'power'], text: '必殺', super: true }
    ],
    // 搖桿吸附到八個方向，沿著通道走才不會卡牆角
    map([me]) {
      if (Math.hypot(me.x, me.y) < 0.3) return
      const a = Math.round(Math.atan2(me.y, me.x) / (Math.PI / 4)) * (Math.PI / 4)
      me.x = Math.round(Math.cos(a))
      me.y = Math.round(Math.sin(a))
    }
  },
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
      ready: READY(i),
      note: !t.alive ? `${Math.max(1, Math.ceil(t.dead))} 秒後重生${isTouch ? (i ? '' : '　上下滑選位置') : '　上下選位置'}` : [t.weapon && `${WEAPON[t.weapon]} ×${t.ammo}`, t.gauge >= 100 && READY(i)].filter(Boolean).join('　')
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
        row('完美重砲', 'perfects'),
        row('反彈砲彈', 'deflects'),
        row('衝撞命中', 'rams'),
        row('搶到空投', 'crates')
      ]
    }
  },
  onEvent(e, ctx) {
    const { say, slowMo, rumble, cutin, combo, audio, sfx } = ctx
    playSound(e, audio)
    switch (e.type) {
      case 'hit': rumble(e.id, 0.4 + e.hp * 0.25, 120 + e.hp * 70); break
      case 'kill': rumble(e.id, 1, 450); slowMo(0.35, 0.4); break
      case 'deflect': rumble(e.id, 0.6, 120); slowMo(0.4, 0.18); if (e.n > 1) combo(e.id, e.n, '連續反彈'); break
      case 'clash': rumble(0, 0.8, 180); rumble(1, 0.8, 180); break
      case 'lastStand': cutin(e.id, '背水一戰'); slowMo(0.35, 0.5); rumble(0, 0.9, 400); rumble(1, 0.9, 400); break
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
  top: 0; width: 64cqh; height: 6.8cqh; box-sizing: border-box; padding: 0.4cqh 0.9cqh; gap: 0.3cqh 1cqh;
  grid-template: 'face name hp pct' 2.6cqh 'face gauge gauge pct' 2cqh / 4.9cqh auto minmax(0, 1fr) auto;
}
.tank-war :deep(.pixel .plate-1) { left: 0; }
.tank-war :deep(.pixel .plate-2) { right: 0; grid-template: 'pct hp name face' 2.6cqh 'pct gauge gauge face' 2cqh / auto minmax(0, 1fr) auto 4.9cqh; }
.tank-war :deep(.pixel .portrait) { width: 4.9cqh; height: 4.9cqh; box-sizing: border-box; border-width: 0.3cqh; }
.tank-war :deep(.pixel .pct) { font-size: 4.8cqh; line-height: 1; }
.tank-war :deep(.pixel .plate-name) { font-size: 2.3cqh; line-height: 1; }
.tank-war :deep(.pixel .hp) { box-sizing: border-box; height: 2.6cqh; border-width: 0.3cqh; }
.tank-war :deep(.pixel .gauge) { box-sizing: border-box; height: 1.9cqh; border-width: 0.3cqh; }
/* 能量條用紫色，和隊伍色的基地血條區分 */
.tank-war :deep(.pixel .gauge:not(.full) i) { background: linear-gradient(#fff 0 25%, #b48cff 25% 70%, #6a48c0 70%); }
/* 能量條太細放不下字，集滿的提示改顯示在名牌下方 */
.tank-war :deep(.pixel .gauge span) { display: none; }
.tank-war :deep(.pixel .note) { position: absolute; top: 100%; left: 1cqh; margin-top: 0.8cqh; white-space: nowrap; font-size: 2.8cqh; }
.tank-war :deep(.pixel .plate-2 .note) { left: auto; right: 1cqh; }
.tank-war :deep(.pixel .clock) { top: 0.4cqh; font-size: 5.6cqh; }
.tank-war :deep(.pixel .callout.small) { font-size: 5.4cqh; padding-bottom: 66cqh; }
.tank-war :deep(.pixel .cutin) { top: 12%; bottom: auto; font-size: 6.5cqh; padding: 0.6cqh 0; -webkit-text-stroke-width: 1cqh; }
.tank-war :deep(.keys dl div) { grid-template-columns: 124px 1fr; }
/* 手機：名牌放大並避開瀏海 */
.tank-war.phone :deep(.pixel .plate) { top: 4px; width: 210px; height: 40px; padding: 3px 5px; gap: 2px 6px; grid-template: 'face name hp pct' 15px 'face gauge gauge pct' 11px / 30px auto minmax(0, 1fr) auto; }
.tank-war.phone :deep(.pixel .plate-1) { left: calc(4px + env(safe-area-inset-left)); }
.tank-war.phone :deep(.pixel .plate-2) { right: calc(4px + env(safe-area-inset-right)); grid-template: 'pct hp name face' 15px 'pct gauge gauge face' 11px / auto minmax(0, 1fr) auto 30px; }
.tank-war.phone :deep(.pixel .portrait) { width: 30px; height: 30px; }
.tank-war.phone :deep(.pixel .plate-name) { font-size: 13px; }
.tank-war.phone :deep(.pixel .pct) { font-size: 22px; }
.tank-war.phone :deep(.pixel .hp) { height: 13px; }
.tank-war.phone :deep(.pixel .gauge) { height: 9px; }
.tank-war.phone :deep(.pixel .note) { font-size: 13px; }
</style>
