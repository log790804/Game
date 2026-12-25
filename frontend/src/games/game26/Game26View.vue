<template>
  <ArcadeGame class="game26" :game="game">
    <template #options><PackOptions :settings="settings" /></template>
    <template #pc-options><PackOptions :settings="settings" /></template>
  </ArcadeGame>
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { withKey } from '@/shared/arcade/solo'
import { assetUrl } from '@/utils/assetUrl'
import { createBot } from './bot'
import { playBeat, playPulse, sing, singUnit } from './music'
import PackOptions from './PackOptions.vue'
import { createScene } from './render/scene'
import { useSettings } from './settings'
import { createSim, naming, racing, RULES } from './sim'
import { SONGS } from './songs'

const settings = useSettings()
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
  blurb: `點唱機唱到一半會停下來，兩人同時搶著把下一句接完。先唱完的人出手，對手少接幾個字就多痛幾分！`,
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
    ['move', '選字：按下正確字詞所在的方向'],
    ['power', '能量滿時讓對手走音，選項會一直換位置']
  ],
  solo: {
    goal: '音樂停下後，比電腦先接完下一句歌詞',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', power: 'space d' },
    controls: [
      ['left up right down', '選字：按下正確字詞所在的方向'],
      ['space d', '能量滿時讓電腦走音，選項會一直換位置']
    ],
    note: '不用唱出聲也能玩；想跟著唱當然更好。'
  },
  tips: [
    `曲庫有 ${SONGS.length} 首：兒歌、老歌、唸謠、唐詩和英文歌，開始前可以選只玩哪一種。`,
    `先唱完的人出手，基本 ${RULES.base} 滴血；對手每少接一個字再加 ${RULES.perChar} 滴，一個字都沒選錯再加 ${RULES.clean} 滴。`,
    `對手先唱完也別放棄：你還有 ${RULES.grace} 秒，多接一個字就少受一點傷。`,
    '選錯會停頓一下。四個選項裡常混著「下下個字」，看太快就會按錯。',
    `每三首有一首是搶答名稱：答對讓對手扣 ${RULES.name} 滴血，答錯自己扣 ${RULES.wrongName} 滴，而且這首不能再答。`,
    '接對字會累積能量。能量滿了可以立刻用，也可以留著：自己走音時再放，會彈回給對手。',
    '走音時選項會順著方向轉。先看好字在哪裡，等它換完位置再按。',
    `最後一首（第 ${RULES.rounds} 首）傷害加倍，落後很多也能翻盤。`
  ],
  createSim: (o) => createSim({ ...o, pack: settings.pack }),
  createBot,
  createView: createScene,
  touch: {
    blurb: '點唱機唱到一半會停下來，比電腦先把下一句一個字一個字接完！',
    goal: '音樂停下後，依序點出下一句歌詞',
    layout: 'lanes',
    help: [['四個按鍵', '點正確的字，依序把下一句接完'], ['選錯', '會停頓一下，再選別的'], ['搶答名稱', '猜出是哪一首就點，只能答一次'], ['干擾', '能量滿時出現，讓電腦走音']],
    buttons: [
      ...['left', 'up', 'down', 'right'].map((d) => ({ keys: [d], text: option({ left: 0, up: 1, right: 2, down: 3 }[d]) })),
      { keys: ['power'], text: '干擾', super: true, show: (sim) => racing(sim) || naming(sim) }
    ]
  },
  hud: (sim) => ({
    clock: sim.phase === 'fight' && (racing(sim) || naming(sim)) ? Math.ceil(Math.max(0, sim.left)) : '',
    hurry: sim.left <= 4,
    plates: sim.players.map((p, i) => ({ value: p.hp, heat: (RULES.hp - p.hp) * 1.2, hp: p.hp, hpMax: RULES.hp, gauge: Math.floor(p.gauge), ready: withKey('干擾', i, ['F', '.'], 'D') }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (name, key) => ({ label: name, a: a.stats[key], b: b.stats[key] })
    const fast = (p) => (p.stats.fast ? `${p.stats.fast.toFixed(1)} 秒` : '沒有')
    return {
      scores: [a.hp, b.hp],
      rows: [{ label: '剩餘血量', a: a.hp, b: b.hp }, row('接對的字', 'chars'), row('最長連對', 'best'), row('搶先接完', 'wins'), row('答對名稱', 'names'), row('選錯', 'wrong'), { label: '最快每字', a: fast(a), b: fast(b) }]
    }
  },
  onEvent(e, { say, sfx: s, audio, cutin, slowMo, rumble, sim }) {
    const { tone, hiss } = audio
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
      case 'draw': s.fall(); break
      default:
    }
  }
}
</script>

<style scoped>
/* 手機按鍵上就是歌詞選項，字要大；英文歌名比較長時自動換行 */
.game26 :deep(.lanes :is(.b1, .b2, .b3, .b4)) { font-size: 19px; line-height: 1.1; }
/* 大字幕往下移，不蓋住點唱機上的歌詞 */
.game26 :deep(.callout.small) { padding: 26cqh 0 0; }
</style>
