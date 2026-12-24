<template>
  <ArcadeGame :game="game" class="hoops" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createSim, RULES } from './sim'
import { createBot } from './bot'
import { createScene } from './render/scene'
import { assetUrl } from '@/utils/assetUrl'

function note(sim, p) {
  const h = sim.hoops[p.id]
  if (p.state === 'ice') return '連按掙脫！'
  if (h.wobble) return `籃框亂飄 ${Math.ceil(h.wobble.until - sim.played)}`
  if (h.small) return `籃框縮小 ${Math.ceil(h.small.until - sim.played)}`
  if (p.streak >= RULES.fire) return '火球：每球 +1'
  return p.streak > 1 ? `連進 ${p.streak} 球` : ''
}

const cheer = (audio, k) => {
  audio.hiss({ t: 0.4 + k * 0.6, v: 0.07 + k * 0.1, f: 700, to: 1500, q: 0.6 })
  audio.hiss({ t: 0.3 + k * 0.5, v: 0.04 + k * 0.07, f: 1800, to: 2600, q: 0.8, at: 0.08 })
}

const game = {
  id: 'game16',
  title: '投籃對決',
  theme: { pixel: true, page: '#1c1444', chip: '#3a2c7a' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G16/pixel/face${i}.png`)),
  heading: '按住瞄準，綠燈放手',
  blurb: `各投各的籃框，${RULES.seconds} 秒內得分高的人獲勝。瞄準線變綠就放手，一定會進。`,
  goText: '開投！',
  overText: '比賽結束！',
  gaugeName: '干擾能量',
  controls: [
    ['left right', '移動，站遠一點算 3 分'],
    ['attack', '按住瞄準，綠燈時放開'],
    ['power', '能量滿時：干擾對手']
  ],
  solo: {
    keys: { left: 'left', right: 'right', attack: 'space a', power: 'd s' },
    controls: [
      ['left right', '移動，站遠一點算 3 分'],
      ['space', '按住瞄準，綠燈時放開'],
      ['d', '能量滿時：干擾對手']
    ]
  },
  touch: {
    stick: 'x',
    help: [['左右滑動', '移動，站遠一點算 3 分'], ['投籃', '按住瞄準，綠燈時放開'], ['干擾', '能量滿時出現，按了就干擾對手']],
    buttons: [
      { keys: ['attack'], text: '投籃', lit: (sim, i) => sim.players[i].state === 'charge' && sim.aim(sim.players[i]).good },
      { keys: ['power'], text: '干擾', super: true }
    ]
  },
  tips: [
    '按住投籃鍵，瞄準線會越伸越遠。線變綠、籃框發亮時放手就會進。',
    '站在外側的 3 分區投進拿 3 分，但綠燈時間比較短。',
    '投進約 3 球就能干擾對手一次：讓籃框亂飄、讓籃框縮小，或把人凍住。頭上的圖示就是下一招。',
    '繼續按住不放，瞄準線會伸到對手身上變成紅色，放手就能砸暈對手。',
    '看到對手的紅色準星瞄著自己，趕快走開。',
    '連進 3 球會變成火球，每球多 1 分，直到投丟為止。',
    `最後 ${RULES.frenzy} 秒得分加倍，能量留到這時候用最痛。`
  ],
  createSim,
  createBot,
  createView: createScene,
  hud: (sim) => ({
    clock: Math.ceil(sim.left),
    hurry: sim.frenzy || sim.sudden,
    plates: sim.players.map((p, i) => ({ value: p.score, heat: Math.min(140, p.streak * 35), gauge: Math.floor(p.gauge), ready: withKey('干擾', i, ['G', '/'], 'D'), note: note(sim, p) }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (label, key) => ({ label, a: a.stats[key], b: b.stats[key] })
    return {
      scores: [a.score, b.score],
      rows: [{ label: '得分', a: a.score, b: b.score }, row('投進', 'made'), row('三分球', 'threes'), row('最多連進', 'best'), row('干擾', 'pranks'), row('砸中對手', 'hits')]
    }
  },
  onEvent(e, { say, sfx: s, slowMo, rumble, combo, audio, sim }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'bounce': tone({ f: 150, to: 70, t: 0.09, v: Math.min(0.25, e.v * 0.03) }); break
      case 'charge': tone({ f: e.id ? 392 : 330, to: e.id ? 720 : 620, t: 0.45, type: 'triangle', v: 0.07 }); break
      case 'shoot':
        hiss({ t: 0.12, v: 0.18, f: 900, to: 2400 })
        if (e.good) [988, 1319].forEach((f, i) => tone({ f, t: 0.14, type: 'triangle', v: 0.14, at: i * 0.05 }))
        break
      case 'rim': tone({ f: 620, to: 560, t: 0.28, type: 'triangle', v: 0.2 }); tone({ f: 1480, to: 1400, t: 0.2, v: 0.07 }); break
      case 'clash': s.clash(); break
      case 'hit': s.hit(0.8); cheer(audio, 0.5); rumble(e.id, 0.8, 220); break
      case 'gaugeFull': s.full(); break
      case 'prank': s.superStart(); break
      case 'pranked':
        s.boom()
        rumble(e.id, 0.7, 260)
        if (e.kind === 'ice') [1760, 2093, 2637].forEach((f, i) => tone({ f, t: 0.25, type: 'triangle', v: 0.12, at: i * 0.05 }))
        else if (e.kind === 'small') tone({ f: 900, to: 220, t: 0.45, type: 'square', v: 0.1 })
        else [420, 560, 380, 600].forEach((f, i) => tone({ f, to: f * 1.3, t: 0.14, type: 'triangle', v: 0.14, at: i * 0.11 }))
        break
      case 'crack': hiss({ t: 0.06, v: 0.25, f: 4200, q: 2 }); break
      case 'thaw': hiss({ t: 0.25, v: 0.35, f: 5200, to: 2400, q: 1 }); break
      case 'fire': cheer(audio, 1); [523, 659, 784, 1047].forEach((f, i) => tone({ f, t: 0.16, type: 'sawtooth', v: 0.08, at: 0.15 + i * 0.06 })); break
      case 'douse': hiss({ t: 0.6, v: 0.22, f: 5200, to: 900, q: 0.7 }); break
      case 'frenzy': say('得分加倍！', 'hot', 1500); audio.setHot(true); s.go(); break
      case 'buzzer':
        if (e.flying) slowMo(0.4, 0.5) // 壓哨球慢動作
        if (!sim.sudden) tone({ f: 175, to: 165, t: 0.8, type: 'sawtooth', v: 0.2 })
        break
      case 'sudden': say('黃金進球！', 'hot', 1700); s.go(); break
      case 'score':
        hiss({ t: 0.24, v: 0.36, f: 3200, to: 1400, q: 1.4 }) // 空心入網的「唰」
        ;[784, 988, 1175, 1568].slice(0, e.base + (e.fire ? 1 : 0)).forEach((f, i) => tone({ f: e.id ? f * 1.122 : f, t: 0.18, type: 'triangle', v: 0.17, at: 0.04 + i * 0.06 }))
        cheer(audio, e.fire ? 0.8 : e.base === 3 ? 0.6 : 0.25)
        if (e.streak > 2) combo(e.id, e.streak, '連進')
        break
      default:
    }
  }
}
</script>

<style scoped>
/* 手機：搖桿的待機位置放低一點，不蓋住左邊的自己 */
.hoops :deep(.base:not(.on)) { bottom: calc(6px + env(safe-area-inset-bottom)); }
</style>
