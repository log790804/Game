<template>
  <ArcadeGame :game="game" class="cannon-duel" :class="{ phone: isTouch }" />
</template>

<script setup>
import { withKey } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { AMMO, createSim, RULES, STAGES } from './sim'
import { createBot } from './bot'
import { createView } from './render'
import { SOUND } from './sound'
import { assetUrl } from '@/utils/assetUrl'

const READY = (i) => withKey('必殺', i, ['F+G', '.+/'], 'D')
const SUPER_NAMES = ['焚天流星雨', '霜星流星雨']

const game = {
  id: 'game12',
  title: '砲彈對決',
  heading: '反彈、對撞、轟下水',
  blurb: `兩人同時開火，先贏 ${RULES.wins} 回合獲勝。地形會被炸開，風會改變彈道。`,
  goText: '開火！',
  overText: 'K.O.！',
  theme: { pixel: true, page: '#241640', chip: '#3d2a6e' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G12/pixel/face${i}.png`)),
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
    ['left right', '同方向連點兩下：衝刺閃避'],
    ['up down', '調整仰角，輕點可微調'],
    ['fire', '按住蓄力，放開發射'],
    ['shield', '護盾：抓準時機把砲彈彈回去'],
    ['fire shield', '能量滿時同時按：必殺技']
  ],
  duoGoal: '按住開火鍵蓄力，放開發射，打中對手的坦克',
  solo: {
    goal: '按住空白鍵蓄力，放開發射，打中電腦的坦克',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', fire: 'space a', shield: 's', super: 'd' },
    chord: ['fire', 'shield'],
    controls: [
      ['left right', '移動；同方向連點兩下是衝刺閃避'],
      ['up down', '調整仰角，輕點可微調'],
      ['space a', '按住蓄力，放開發射'],
      ['s', '護盾：抓準時機把砲彈彈回去'],
      ['d', '能量滿時：必殺技']
    ]
  },
  tips: [
    '蓄力條衝到金色那一格放開，就是會心砲：更痛，還能撞碎普通砲彈。',
    '砲彈快打到時開護盾就能反彈，越晚開越好：貼身的完美反彈更快更痛。',
    '草原有加速環、雪地會落雪堆出掩體、火山會噴岩漿，地上的光圈是預告。',
    '兩顆砲彈在空中撞到會對消，巨無霸則會直接輾過去。',
    '先打中中央氣球的人，拿走裡面的特殊彈藥或補血。',
    '把對手腳下的地炸穿，讓他掉進水裡或岩漿裡。60 秒後開始漲潮，陸地會越來越少。'
  ],
  touch: {
    goal: '按住開火蓄力，放開發射，打中電腦的坦克',
    stick: true,
    help: [['左右滑動', '移動，閃開地上的落點圈'], ['上下滑動', '調整仰角，輕推可微調'], ['開火', '按住蓄力，放開發射'], ['護盾', '砲彈快打到時按，可以彈回去'], ['衝刺', '快速閃避'], ['必殺', '能量滿時出現']],
    buttons: [
      { keys: ['fire'], text: '開火', lit: (sim, i) => sim.tanks[i].power >= 92 },
      { keys: ['shield'], text: '護盾', lit: (sim, i) => sim.tanks[i].shieldCd <= 0 && sim.shells.some((s) => s.owner !== i && Math.abs(s.x - sim.tanks[i].x) < 260) },
      { keys: ['dash'], text: '衝刺' },
      { keys: ['fire', 'shield'], text: '必殺', super: true }
    ],
    // 搖桿一次只管一件事：往左右推是移動，往上下推是調仰角，斜推不會互相干擾
    map([me]) {
      if (Math.abs(me.y) > Math.abs(me.x)) me.x = 0
      else me.up = me.down = false
    }
  },
  createSim,
  createBot,
  createView,
  hud: (sim) => ({
    clock: sim.tide ? '漲潮' : Math.max(0, Math.ceil(RULES.tideAt - sim.fightT)),
    hurry: sim.tide || sim.fightT > RULES.tideAt - 10,
    plates: sim.tanks.map((t, i) => ({
      value: Math.ceil(t.hp), hp: t.hp, hpMax: RULES.hp, heat: (RULES.hp - t.hp) * 1.5, gauge: Math.floor(t.gauge), ready: READY(i),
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
        { label: '會心砲', a: a.crits, b: b.crits },
        { label: '閃過', a: a.evades, b: b.evades },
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
      case 'fire': SOUND.fire(audio, e.power / 100, e.kind); SOUND.whistle(audio, e.power / 100); if (e.crit) SOUND.crit(audio); rumble(e.id, e.crit ? 0.7 : 0.35, 90); break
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
        slowMo(e.perfect ? 0.22 : 0.35, e.perfect ? 0.42 : 0.28)
        rumble(e.id, 0.8, 140)
        break
      case 'dash': SOUND.dash(audio); break
      case 'evade': SOUND.evade(audio); slowMo(0.45, 0.2); break
      case 'ring': SOUND.ring(audio); break
      case 'hazard':
        SOUND.warn(audio)
        if (e.first) say({ ring: '加速環出現！', snow: '小心落雪！', geyser: '岩漿要噴了！' }[e.kind], 'small', 1000)
        break
      case 'geyser': SOUND.geyser(audio); break
      case 'snow': SOUND.snow(audio); break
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
/* 砲車在畫面下半部，連擊字往下移，不擋住血量牌 */
.cannon-duel :deep(.note) { position: absolute; top: calc(100% + 1cqh); color: var(--gold); font-size: 3.4cqh; }
.cannon-duel :deep(.plate-1 .note) { left: 0; }
.cannon-duel :deep(.plate-2 .note) { right: 0; }
.cannon-duel :deep(.combo) { top: 34cqh; }
</style>
