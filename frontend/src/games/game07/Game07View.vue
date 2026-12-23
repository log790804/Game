<template>
  <ArcadeGame :game="game" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createBot, createSim, TARGET } from './sim'
import { createView } from './view'
import { assetUrl } from '@/utils/assetUrl'

const READY = ['火球 F+G', '火球 .+/']
const game = {
  id: 'game07',
  title: '空氣曲棍球',
  heading: '把圓盤打進對方球門',
  blurb: `玩家 1 守左邊，玩家 2 守右邊，先進 ${TARGET} 球獲勝。來回越多，圓盤越快。`,
  overText: '比賽結束！',
  theme: { pixel: true, page: '#241640', chip: '#3d2a6e' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  controls: [
    ['left right', '左右移動球桿'],
    ['up down', '上下移動球桿'],
    ['attack', '衝撞：來球瞬間撞上是完美回擊'],
    ['power', '按住吸住球，用方向瞄準，放開射門'],
    ['attack power', '能量滿時同時按：下一擊變火球']
  ],
  tips: [
    '吸住球最多 1.4 秒，蓄力越久射門越快。',
    '射門時一邊上下移動會踢出弧線球。',
    '完美回擊一定打出最高球速。對手的火球也能用完美回擊原封不動還回去。',
    '在中線用衝撞可以撞開對手，也能搶走對手吸住的球。',
    '把球打進場中央的道具：三球、巨大球桿或球門護牆。',
    '開打 50 秒後進入狂熱時間：每次發兩顆球，球速更快。',
    '紫水晶柱會加速圓盤，可以用來做反彈射門。'
  ],
  createSim,
  createBot,
  createView,
  hud: (sim) => ({
    clock: sim.rally > 3 ? `${sim.rally} 拍` : sim.frenzy ? '狂熱' : '',
    hurry: sim.frenzy,
    plates: sim.players.map((p, i) => ({ value: sim.score[i], gauge: Math.floor(p.gauge), ready: READY[i], note: p.fire ? '火球準備！' : p.wall > 0 ? `護牆 ${p.wall}` : '' }))
  }),
  result: (sim) => {
    const [a, b] = sim.players.map((p) => p.stats)
    return {
      scores: [...sim.score],
      rows: [
        { label: '進球', a: sim.score[0], b: sim.score[1] },
        { label: '救球', a: a.saves, b: b.saves },
        { label: '完美回擊', a: a.perfects, b: b.perfects },
        { label: '蓄力射門', a: a.shots, b: b.shots },
        { label: '火球', a: a.fires, b: b.fires },
        { label: '最快球速', a: Math.round(a.best * 5), b: Math.round(b.best * 5) }
      ]
    }
  },
  onEvent(e, { say, cutin, sfx: s, slowMo, rumble, audio, sim }) {
    switch (e.type) {
      case 'hit': s.hit(e.k * 0.7); audio.tone({ f: 900 + e.k * 500, to: 500, t: 0.05, type: 'square', v: 0.05 + e.k * 0.05 }); if (e.k > 0.5) rumble(e.id, e.k * 0.6, 90); break
      case 'perfect': s.parry(); audio.tone({ f: 1760, to: 3520, t: 0.25, type: 'triangle', v: 0.14 }); slowMo(0.35, 0.22); rumble(e.id, 0.8, 140); break
      case 'steal': s.grab(); s.item(); break
      case 'check': s.guardBreak(); rumble(1 - e.id, 0.9, 220); break
      case 'clash': s.clash(); rumble(0, 0.8, 180); rumble(1, 0.8, 180); break
      case 'frenzy': say('狂熱時間！', 'hot', 1500); audio.setHot(true); s.go(); break
      // 冰面球桌的清脆碰撞聲，球越快音越高
      case 'wall': if (e.k > 0.12) { audio.tone({ f: 620 + e.k * 700, to: 420, t: 0.06, type: 'triangle', v: 0.08 + e.k * 0.14 }); audio.hiss({ t: 0.04, v: 0.1 + e.k * 0.2, f: 3400 }) } break
      case 'bumper': s.doubleJump(); break
      case 'dash': s.swing(); break
      case 'catch': s.grab(); break
      case 'shot': s.bigSwing(); s.hit(0.3 + e.k * 0.3); break
      case 'super': s.superStart(); cutin(e.id, ['烈焰火球', '蒼焰火球'][e.id]); break
      case 'fire': s.beam(); break
      case 'smashed': s.boom(); rumble(e.id, 1, 300); break
      case 'block': s.parry(); break
      case 'item': case 'pickup': s.item(); break
      case 'gaugeFull': s.full(); break
      case 'goal': s.ko(); if (Math.max(...e.score) < TARGET) say('進球！', sim.serve > 0 ? 'start' : 'small', 1100); // 場上還有球時用小字，不擋視線
        slowMo(0.35, 0.6); rumble(1 - e.id, 1, 400); break
      default:
    }
  }
}
</script>
