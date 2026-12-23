<template>
  <ArcadeGame :game="game" class="cannon-duel" />
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { AMMO, createSim, RULES, STAGES } from './sim'
import { createBot } from './bot'
import { createView } from './render'
import { SOUND } from './sound'

const READY = ['必殺 F+G', '必殺 .+/']
const SUPER_NAMES = ['櫻火流星雨', '蒼星流星雨']

const game = {
  id: 'game12',
  title: '砲彈對決',
  heading: '反彈、對撞、轟下水',
  blurb: `兩人同時開火，先贏 ${RULES.wins} 回合獲勝。地形會被炸開，風會改變彈道。`,
  goText: '開火！',
  overText: 'K.O.！',
  three: false,
  theme: { page: '#3f6fa8', chip: '#5b8fcb' },
  keys: [
    { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], fire: ['KeyF', 'Space'], shield: ['KeyG'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], fire: ['Period', 'Numpad1'], shield: ['Slash', 'Numpad2'] }
  ],
  keyNames: [
    { left: 'A', right: 'D', up: 'W', down: 'S', fire: 'F', shield: 'G' },
    { left: '←', right: '→', up: '↑', down: '↓', fire: '.', shield: '/' }
  ],
  controls: [
    ['left right', '移動，閃開地上的落點圈'],
    ['up down', '調整仰角，輕點可微調'],
    ['fire', '按住蓄力，放開發射'],
    ['shield', '護盾：抓準時機把砲彈彈回去'],
    ['fire shield', '能量滿時同時按：必殺技']
  ],
  tips: [
    '蓄力會在弱與強之間來回，看準蓄力條再放開。',
    '砲彈快打到時開護盾就能反彈。來回反彈越多次，砲彈越快越痛。',
    '兩顆砲彈在空中撞到會對消，巨無霸則會直接輾過去。',
    '先打中中央氣球的人，拿走裡面的特殊彈藥或補血。',
    '把對手腳下的地炸穿，讓他掉進水裡。60 秒後開始漲潮，陸地會越來越少。'
  ],
  createSim,
  createBot,
  createView,
  hud: (sim) => ({
    clock: sim.tide ? '漲潮' : Math.max(0, Math.ceil(RULES.tideAt - sim.fightT)),
    hurry: sim.tide || sim.fightT > RULES.tideAt - 10,
    plates: sim.tanks.map((t, i) => ({
      value: Math.ceil(t.hp), heat: (RULES.hp - t.hp) * 1.5, gauge: Math.floor(t.gauge), ready: READY[i],
      pips: sim.wins[i], pipsMax: RULES.wins, note: t.ammo ? `${AMMO[t.ammo.kind].name} ×${t.ammo.n}` : ''
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.tanks.map((t) => t.stats)
    const rate = (s) => (s.shots ? `${Math.min(100, Math.round((s.hits / s.shots) * 100))}%` : '0%')
    return {
      scores: [...sim.wins],
      rows: [
        { label: '回合', a: sim.wins[0], b: sim.wins[1] },
        { label: '總傷害', a: a.dealt, b: b.dealt },
        { label: '直擊率', a: rate(a), b: rate(b) },
        { label: '反彈', a: a.parries, b: b.parries },
        { label: '搶到空投', a: a.crates, b: b.crates },
        { label: '必殺技', a: a.supers, b: b.supers }
      ]
    }
  },
  onEvent(e, { say, sfx, slowMo, rumble, combo, cutin, audio, sim }) {
    switch (e.type) {
      case 'round':
        audio.setHot(false)
        if (e.n > 1) say(`第 ${e.n} 回合 ${STAGES[e.stage].name}`, 'small', 1300)
        break
      case 'charge': SOUND.charge(audio); break
      case 'peak': SOUND.peak(audio); break
      case 'fire': SOUND.fire(audio, e.power / 100, e.kind); SOUND.whistle(audio, e.power / 100); rumble(e.id, 0.35, 90); break
      case 'boom':
        SOUND.boom(audio, e.kind)
        if (e.kind === 'ice') SOUND.ice(audio)
        if (e.water) SOUND.splash(audio)
        break
      case 'hurt': SOUND.hurt(audio, e.k); rumble(e.id, 0.4 + e.k * 0.6, 100 + e.k * 260); break
      case 'shield': SOUND.shield(audio); break
      case 'block': sfx.guard(); break
      case 'parry':
        SOUND.parry(audio, e.n)
        combo(e.id, e.n, '次反彈')
        slowMo(0.35, 0.28)
        rumble(e.id, 0.8, 140)
        break
      case 'clash': sfx.clash(); rumble(0, 0.6, 130); rumble(1, 0.6, 130); break
      case 'land': if (e.k > 0.3) sfx.land(); break
      case 'splash': SOUND.splash(audio); break
      case 'drill': SOUND.drill(audio); break
      case 'crate': sfx.item(); break
      case 'gaugeFull': sfx.full(); break
      case 'super': sfx.superStart(); cutin(e.id, SUPER_NAMES[e.id]); for (let i = 0; i < 5; i += 1) SOUND.meteor({ hiss: (o) => audio.hiss({ ...o, at: 1.3 + i * 0.32 }) }); break
      case 'tide': say('漲潮了！', 'hot', 1500); SOUND.tide(audio); audio.setHot(true); break
      case 'ko': sfx.ko(); rumble(e.id, 1, 500); slowMo(0.25, 1.1); break
      case 'roundEnd':
        if (!e.last) say(e.winner < 0 ? '同歸於盡！' : sim.tanks[e.winner].hp >= RULES.hp ? '完美勝利！' : 'K.O.！', 'start', 1700)
        break
      default:
    }
  }
}
</script>

<style scoped>
/* 砲車在畫面下半部，所以血量牌移到左右上角 */
.cannon-duel :deep(.plate) { top: 2.5cqh; bottom: auto; min-width: 25cqh; }
.cannon-duel :deep(.plate-1) { left: 2.5cqh; justify-items: start; }
.cannon-duel :deep(.plate-2) { right: 2.5cqh; justify-items: end; }
.cannon-duel :deep(.pct) { font-size: 10.5cqh; --w: 1.8cqh; }
.cannon-duel :deep(.gauge) { width: 28cqh; }
.cannon-duel :deep(.note) { color: var(--gold); font-size: 3.6cqh; }
.cannon-duel :deep(.combo) { top: 34cqh; }
</style>
