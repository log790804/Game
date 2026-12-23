<template>
  <div class="moles">
    <ArcadeGame :game="game" />
  </div>
</template>

<script setup>
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { createBot } from './bot'
import { createMoleInput } from './input'
import { createSfx } from './sfx'
import { createSim, RULES } from './sim'
import { createView } from './view'

const PRANK_NAMES = { mud: '泥巴彈', chicks: '小雞大軍', rush: '加速藥水' }
const SKILL_KEYS = ['F', 'H']
let input = null
let sfx = null

const game = {
  id: 'game09',
  title: '打地鼠對戰',
  heading: '敲地鼠，順便整對手',
  blurb: `每個洞對應一個按鍵，也可以直接點洞口。${RULES.seconds} 秒內分數高的人獲勝。`,
  overText: '時間到！',
  three: false,
  theme: { page: '#3f7d5c', chip: '#5d9b76' },
  keyNames: [
    { top: 'Q W E', mid: 'A S D', low: 'Z X C', skill: 'F' },
    { top: 'U I O', mid: 'J K L', low: 'M , .', skill: 'H' }
  ],
  controls: [
    ['top', '上排洞口'],
    ['mid', '中排洞口'],
    ['low', '下排洞口'],
    ['skill', '能量滿時搗蛋，或反彈飛來的搗蛋']
  ],
  tips: [
    '炸彈要在引信燒完前敲回對手那邊，每來回一次就燒得更快。在誰那邊爆炸，誰就扣分又頭暈。',
    '地鼠王會同時出現在兩邊的同一個位置，先敲到的人得分。敲中比較多次的人再拿一筆獎金。',
    '地鼠剛冒出來就敲中是「快槌」，分數多一半。',
    '圍著紅圍巾的小雞不能打，打錯會扣分並中斷連擊。戴安全帽的地鼠要敲兩下。',
    '亂按會揮空，連擊減半，槌子也會慢半拍。',
    '能量滿了可以先留著。對手的搗蛋飛過來時再按，就能原封不動彈回去。',
    `最後 ${RULES.frenzyAt} 秒是狂熱時間，地鼠變多、分數加倍。同分時搶敲一隻黃金地鼠決勝負。`,
    '玩家 2 也可以用右側數字鍵盤 1 到 9 敲洞，0 是搗蛋。按 Esc 暫停。'
  ],
  createSim,
  createBot,
  createInput: (_keys, { onBlur }) => (input = createMoleInput(onBlur)),
  createView(_three, canvas, opts) {
    const view = createView(canvas, opts)
    const tap = (e) => {
      const hit = view.pick(e.clientX, e.clientY)
      if (hit) { e.preventDefault(); input?.push(hit) }
    }
    canvas.addEventListener('pointerdown', tap)
    canvas.style.touchAction = 'none'
    return { ...view, dispose() { canvas.removeEventListener('pointerdown', tap); view.dispose() } }
  },
  hud: (sim) => ({
    clock: sim.sudden ? '決勝' : sim.king ? '搶王' : Math.ceil(sim.left),
    hurry: sim.frenzy || !!sim.king || !!sim.sudden,
    plates: sim.sides.map((s, i) => ({
      value: s.score,
      gauge: Math.floor(s.gauge),
      ready: `按 ${SKILL_KEYS[i]}：${PRANK_NAMES[s.nextPrank]}`,
      note: sim.king ? `敲中 ${sim.king.hits[i]} 次` : s.stun > 0 ? '頭好暈…' : s.combo > 1 ? `${s.combo} 連擊` : ''
    }))
  }),
  result: (sim) => {
    const [a, b] = sim.sides.map((s) => s.stats)
    return {
      scores: sim.sides.map((s) => s.score),
      rows: [
        { label: '分數', a: sim.sides[0].score, b: sim.sides[1].score },
        { label: '最長連擊', a: a.maxCombo, b: b.maxCombo },
        { label: '快槌', a: a.perfect, b: b.perfect },
        { label: '打回炸彈', a: a.returned, b: b.returned },
        { label: '敲中地鼠王', a: a.king, b: b.king },
        { label: '搗蛋', a: a.pranks, b: b.pranks }
      ]
    }
  },
  onEvent(e, { say, slowMo, audio }) {
    sfx ??= createSfx(audio)
    switch (e.type) {
      case 'hit':
        sfx.bonk(e.id, e.combo, e.kind !== 'normal')
        if (e.perfect) sfx.perfect(e.id)
        if (e.kind === 'gold') sfx.gold()
        break
      case 'helmet': sfx.clang(); break
      case 'chick': sfx.chick(); break
      case 'whiff': sfx.whiff(); break
      case 'pop': sfx.pop(); break
      case 'tier': sfx.tier(e.tier); break
      case 'comboBreak': sfx.comboBreak(); break
      case 'bomb': sfx.bomb(); break
      case 'bombHit': sfx.bombHit(e.rally); break
      case 'fuse': sfx.fuse(e.k); break
      case 'boom': sfx.boom(); slowMo(0.35, 0.22); break
      case 'gaugeFull': sfx.gaugeFull(); break
      case 'prank': sfx.prank(); break
      case 'reflect': sfx.reflect(); slowMo(0.3, 0.25); break
      case 'prankLand': e.kind === 'mud' ? sfx.splat() : e.kind === 'rush' ? sfx.rush() : sfx.chick(); break
      case 'wipe': sfx.wipe(); break
      case 'king': say('地鼠王來了！', 'small', 1400); sfx.kingIntro(); break
      case 'kingPop': case 'suddenPop': sfx.pop(); break
      case 'kingHit': sfx.kingHit(e.hp); if (e.hp === 0) slowMo(0.25, 0.4); break
      case 'kingEnd': say(e.winner < 0 ? '平分秋色！' : `${e.winner ? '藍隊' : '粉隊'}搶王成功！`, 'small', 1300); sfx.kingEnd(); break
      case 'frenzy': say('狂熱時間！', 'hot', 1300); audio.setHot(true); sfx.go(); break
      case 'hurry': sfx.hurry(); break
      case 'sudden': say('同分！搶敲黃金地鼠', 'small', 1700); sfx.go(); break
      case 'suddenHit': sfx.boom(); sfx.gold(); slowMo(0.2, 0.8); break
      default:
    }
  }
}
</script>

<style scoped>
/* 洞口佔滿下半部，所以分數牌移到上方天空的位置 */
.moles :deep(.plate) { top: 2.4cqh; bottom: auto; grid-template-columns: auto auto; justify-items: start; align-items: center; column-gap: 2.4cqh; row-gap: 0.4cqh; }
.moles :deep(.plate-1) { left: 3%; }
.moles :deep(.plate-2) { right: 3%; direction: rtl; }
.moles :deep(.plate-2 > *) { direction: ltr; }
.moles :deep(.pct) { grid-row: 1 / span 3; grid-column: 1; font-size: 13cqh; min-width: 24cqh; }
.moles :deep(.plate-1 .pct) { text-align: left; }
.moles :deep(.plate-2 .pct) { text-align: right; }
.moles :deep(:is(.plate-name, .gauge, .note)) { grid-column: 2; }
.moles :deep(.gauge) { width: 34cqh; height: 4.4cqh; }
.moles :deep(.note) { font-size: 3.6cqh; color: var(--gold); }
.moles :deep(.keys dl div) { grid-template-columns: 84px 1fr; }
/* 比賽中的提示放在洞口上方，不擋住正在冒頭的地鼠 */
.moles :deep(.callout:is(.small, .hot)) { place-items: start center; padding: 27cqh 0 0; font-size: 7.5cqh; }
</style>
