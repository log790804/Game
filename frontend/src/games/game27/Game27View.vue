<template>
  <ArcadeGame class="game27" :game="game">
    <template #options><PackOptions :settings="settings" /></template>
    <template #pc-options><PackOptions :settings="settings" /></template>
  </ArcadeGame>
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { withKey } from '@/shared/arcade/solo'
import { assetUrl } from '@/utils/assetUrl'
import { createBot } from './bot'
import PackOptions from './PackOptions.vue'
import { createScene } from './render/scene'
import { useSettings } from './settings'
import { createSim, holding, RULES } from './sim'

const settings = useSettings()
// 手機按鍵上直接寫選項；被潑墨的字用方塊蓋住
const option = (k) => (sim, i) => {
  if (!holding(sim)) return ''
  if (sim.holder === i && sim.players[i].bad.includes(k)) return '✗'
  const blot = sim.blot(k)
  return [...sim.card[k].text].map((c, n) => (n === blot ? '■' : c)).join('')
}

const game = {
  id: 'game27',
  title: '成語接龍炸彈',
  theme: { pixel: true, page: '#1f1238', chip: '#7a2f4a' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G19/pixel/face${i}.png`)),
  heading: '接對成語，把炸彈丟給他！',
  blurb: `四個選一個：用上一個成語的最後一個字開頭，而且沒有寫錯字。越快接對，對手的引信越短；接滿 ${RULES.big} 個會變成大炸彈！`,
  goText: '點火！',
  overText: '炸光光！',
  keys: [
    { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], up: ['KeyW'], power: ['KeyF', 'KeyG'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], up: ['ArrowUp'], power: ['Period', 'Slash', 'Numpad1'] }
  ],
  keyNames: [{ move: 'W A S D', power: 'F' }, { move: '↑ ↓ ← →', power: '.' }],
  pad: { power: [4, 5, 6, 7], up: [12, 3], down: [13, 0], left: [14, 2], right: [15, 1] },
  controls: [
    ['move', '選成語：按下它所在的方向'],
    ['power', '能量滿時：把手上的炸彈踢回去，或潑墨遮住對手的字']
  ],
  duoGoal: '炸彈在你手上時，選出接得上又沒有錯字的成語',
  solo: {
    goal: '炸彈在你手上時，選出接得上又沒有錯字的成語',
    keys: { left: 'left', right: 'right', up: 'up', down: 'down', power: 'space d' },
    controls: [
      ['left up right down', '選成語：按下它所在的方向'],
      ['space d', '能量滿時：把手上的炸彈踢回去，或潑墨遮住電腦的字']
    ]
  },
  tips: [
    '先看卷軸上紅色的字，再找用它開頭的成語，最後檢查有沒有錯字。',
    `接錯不會馬上輸，但引信會燒掉 ${RULES.slip} 秒，還要停頓一下。`,
    `炸彈不在你手上時也能搶答：答對讓對手的引信燒掉 ${RULES.snipe} 秒，答錯就換自己下一手變短。`,
    `不到四成時間就接對是「神速」：對手下一手的引信少 ${RULES.rush} 秒，自己的能量也多一些。`,
    '能量滿了有兩種用法：炸彈在對手手上時潑墨，在自己手上時把同一題踢回去。',
    `踢回去之後對手至少有 ${RULES.kick} 秒，所以引信快燒完才踢最痛。`,
    `同一回合接滿 ${RULES.big} 個會變成大炸彈，炸到一次少兩顆心。`,
    '落後時引信會比較長，被炸到會補能量，剩最後一顆心時能量集得更快。',
    '對手接的時候先看好正確答案，它的最後一個字就是你下一題的開頭。',
    `每人 ${RULES.hearts} 顆心，每回合由上次沒被炸到的人先接。`
  ],
  createSim: (o) => createSim({ ...o, pack: settings.pack }),
  createBot,
  createView: createScene,
  touch: {
    blurb: '點出用紅字開頭、又沒有錯字的成語，把炸彈丟給電腦！',
    goal: '炸彈在你手上時，點出接得上又沒有錯字的成語',
    layout: 'lanes',
    help: [['四個按鍵', '點正確的成語，把炸彈丟出去'], ['接錯', '引信會燒掉一截，再選別的'], ['搶答', '炸彈在電腦手上時先點對，牠的引信會變短'], ['絕招', '能量滿時出現：炸彈在你手上是踢回去，在電腦手上是潑墨']],
    buttons: [
      ...['left', 'up', 'down', 'right'].map((d) => ({ keys: [d], text: option({ left: 0, up: 1, right: 2, down: 3 }[d]) })),
      { keys: ['power'], text: (sim, i) => (sim.holder === i ? '踢回去' : '潑墨'), super: true, show: holding }
    ]
  },
  hud: (sim) => ({
    clock: sim.phase === 'fight' && holding(sim) ? Math.ceil(Math.max(0, sim.fuse)) : '',
    hurry: sim.fuse <= 3,
    plates: sim.players.map((p, i) => ({ value: p.stats.links, unit: '接', heat: ((RULES.hearts - p.hearts) / (RULES.hearts - 1)) * 100, gauge: Math.floor(p.gauge), ready: withKey('絕招', i, ['F', '.'], 'D'), pips: p.hearts, pipsMax: RULES.hearts }))
  }),
  result: (sim) => {
    const [a, b] = sim.players
    const row = (name, key) => ({ label: name, a: a.stats[key], b: b.stats[key] })
    const fast = (p) => (p.stats.fast ? `${p.stats.fast.toFixed(1)} 秒` : '沒有')
    return {
      scores: [a.hearts, b.hearts],
      rows: [{ label: '剩下的心', a: a.hearts, b: b.hearts }, row('接對的成語', 'links'), row('最長連對', 'best'), { label: '最快一次', a: fast(a), b: fast(b) }, row('神速', 'quicks'), row('搶答成功', 'snipes'), row('踢回去', 'kicks'), row('接錯', 'wrong')]
    }
  },
  onEvent(e, { say, sfx: s, audio, cutin, slowMo, rumble, names, sim }) {
    const { tone, hiss } = audio
    switch (e.type) {
      case 'round':
        // 鑼聲
        for (const [f, v] of [[196, 0.22], [293, 0.12], [415, 0.08]]) tone({ f, to: f * 0.97, t: 1.1, type: 'triangle', v })
        hiss({ t: 0.5, v: 0.1, f: 3200 })
        if (e.n > 1) say(`${names[e.id]} 先接`, 'small', 1200)
        break
      case 'hold': tone({ f: 130, to: 90, t: 0.12, v: 0.4 }); hiss({ t: Math.min(1.6, e.fuse), v: 0.035, f: 5200 }); rumble(e.id, 0.25, 80); break
      case 'link': {
        // 越接越高
        const base = 523 * 2 ** (Math.min(12, e.n) / 12)
        ;[1, 1.25, 1.5].forEach((k, i) => tone({ f: base * k, t: 0.16, type: 'triangle', v: 0.18, at: i * 0.05 }))
        hiss({ t: 0.35, v: 0.14, f: 700, to: 2600, at: 0.05 })
        break
      }
      case 'wrong': tone({ f: 170, to: 110, t: 0.26, type: 'sawtooth', v: 0.15 }); hiss({ t: 0.3, v: 0.16, f: 4200, to: 1200 }); rumble(e.id, 0.5, 140); break
      case 'snipe': if (e.ok) { s.parry(); hiss({ t: 0.35, v: 0.16, f: 5200, to: 1800 }) } else tone({ f: 200, to: 140, t: 0.16, type: 'square', v: 0.07 }); break
      case 'hurry': tone({ f: 880 + (3 - e.left) * 180, t: 0.09, type: 'square', v: 0.1 }); rumble(sim.holder, 0.4, 70); break
      case 'ink': cutin(e.id, '潑墨！'); s.superStart(); hiss({ t: 0.4, v: 0.25, f: 900, to: 200, at: 0.1 }); break
      case 'kick': s.parry(); tone({ f: 220, to: 660, t: 0.22, type: 'square', v: 0.14 }); hiss({ t: 0.4, v: 0.3, f: 600, to: 3200 }); rumble(1 - e.id, 0.7, 180); slowMo(0.4, 0.18); break
      case 'big': tone({ f: 90, to: 60, t: 0.7, type: 'sawtooth', v: 0.25 }); tone({ f: 466, to: 440, t: 0.5, type: 'triangle', v: 0.16, at: 0.08 }); break
      case 'fresh': s.item(); break
      case 'gaugeFull': s.full(); break
      case 'noSkill': tone({ f: 150, t: 0.12, type: 'square', v: 0.1 }); break
      case 'boom':
        tone({ f: 120, to: 28, t: 0.9, v: 0.9 })
        tone({ f: 70, to: 24, t: 1.1, type: 'triangle', v: 0.6 })
        hiss({ t: 0.9, v: 0.6, f: 2400, to: 90 })
        // 炸開後的鞭炮聲
        for (let i = 0; i < 9; i += 1) hiss({ t: 0.05, v: 0.22 - i * 0.018, f: 2600, at: 0.35 + i * 0.075 })
        slowMo(0.35, e.last ? 0.8 : 0.35)
        rumble(e.id, 1, 420)
        if (e.last) s.ko()
        break
      default:
    }
  }
}
</script>

<style scoped>
/* 手機按鍵上就是成語，兩個字一行 */
.game27 :deep(.lanes :is(.b1, .b2, .b3, .b4)) { padding: 0 10px; font-size: 32px; line-height: 1.12; letter-spacing: 0; }
/* 手機的開場說明放在兩組按鍵中間，不擋住卷軸 */
.game27.phone :deep(.basics) { top: auto; bottom: 2cqh; max-width: 42%; }
/* 大字幕往下移，不蓋住卷軸 */
.game27 :deep(.callout.small) { padding: 30cqh 0 0; }
</style>
