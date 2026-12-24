<template>
  <div class="moles">
    <ArcadeGame :game="game" />
  </div>
</template>

<script setup>
import { keyFor } from '@/shared/arcade/solo'
import ArcadeGame from '@/shared/arcade/ArcadeGame.vue'
import { isTouch } from '@/shared/touch/device'
import { createBot } from './bot'
import { createMoleInput } from './input'
import { createSfx } from './sfx'
import { createSim, RULES } from './sim'
import { createView } from './render/view'
import { assetUrl } from '@/utils/assetUrl'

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
  theme: { pixel: true, page: '#2a1c4a', chip: '#4a3a86' },
  portraits: [1, 2].map((i) => assetUrl(`/assets/G09/pixel/face${i}.png`)),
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
  duoGoal: '地鼠冒出來就按自己那邊洞口上的鍵，小雞不要打',
  duoStrip: { top: '18cqh', bottom: 'auto' }, // 不擋住下排洞口
  solo: {
    strip: { top: '18cqh', bottom: 'auto' },
    basics: [[['空白鍵'], '能量滿時搗蛋']], // 洞口上已經標了字母，不再列一次
    goal: '地鼠冒出來就按洞口上的字母，小雞不要打',
    keys: {},
    controls: [
      ['Q W E', '上排洞口'],
      ['A S D', '中排洞口'],
      ['Z X C', '下排洞口'],
      ['space', '能量滿時搗蛋，或反彈飛來的搗蛋']
    ],
    right: ['右手：數字鍵盤（選用）', [[['7', '8', '9'], '上排洞口'], [['4', '5', '6'], '中排洞口'], [['1', '2', '3'], '下排洞口']]],
    note: '也可以直接用滑鼠點洞口。'
  },
  tips: [
    '炸彈要在引信燒完前敲回對手那邊，每來回一次就燒得更快。在誰那邊爆炸，誰就扣分又頭暈。',
    '地鼠王會同時出現在兩邊的同一個位置，先敲到的人得分。敲中比較多次的人再拿一筆獎金。',
    '洞口的土開始震動就可以搶先敲，猜中地鼠是「神預判」，分數加倍；猜到小雞照樣扣分。剛冒出來就敲中是「快槌」，分數多一半。',
    `每 ${RULES.thiefEvery} 連擊會派一隻小偷鑽到對面。對手沒敲到，就偷走 ${RULES.thiefSteal} 分給你。`,
    '用金鎖鏈相連的雙胞胎要接連敲中，有「雙響砲」獎金。',
    '繫著紅蝴蝶結的小雞不能打，打錯會扣分並中斷連擊。戴鐵盔的地鼠要敲兩下。',
    '亂按會揮空，連擊減半，槌子也會慢半拍。',
    '能量滿了可以先留著。對手的搗蛋飛過來時再按，就能原封不動彈回去。',
    `最後 ${RULES.frenzyAt} 秒是狂熱時間，地鼠變多、分數和被偷的分都加倍。同分時搶敲一隻黃金地鼠決勝負。`,
    '雙人時，玩家 2 也可以用右側數字鍵盤 1 到 9 敲洞，0 是搗蛋。按 Esc 暫停。'
  ],
  createSim,
  touch: {
    goal: '地鼠冒出來就點，小雞不要打',
    blurb: `左邊是你的花園，直接點冒出來的地鼠。兩人一起玩時，右邊是玩家 2 的。${RULES.seconds} 秒內分數高的人獲勝。`,
    help: [['點洞口', '敲地鼠，可以好幾根手指一起點'], ['炸彈', '引信燒完前敲回對手那邊'], ['小雞', '繫紅蝴蝶結的不能打'], ['搗蛋', '能量滿時出現；也能反彈飛來的搗蛋']],
    buttons: [{ keys: ['skill'], text: '搗蛋', super: true }],
    duo: {}
  },
  createBot,
  createInput: (_keys, { onBlur, solo, active }) => (input = createMoleInput(onBlur, solo, active)),
  createView(three, canvas, opts) {
    const view = createView(three, canvas, opts)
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
      ready: isTouch ? PRANK_NAMES[s.nextPrank] : [keyFor(i, SKILL_KEYS, '空白鍵'), PRANK_NAMES[s.nextPrank]].filter(Boolean).join('：'),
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
        { label: '神預判', a: a.early, b: b.early },
        { label: '打回炸彈', a: a.returned, b: b.returned },
        { label: '敲中地鼠王', a: a.king, b: b.king },
        { label: '偷到分數', a: a.stolen, b: b.stolen }
      ]
    }
  },
  onEvent(e, { say, slowMo, audio }) {
    sfx ??= createSfx(audio)
    switch (e.type) {
      case 'hit':
        sfx.bonk(e.id, e.combo, e.kind !== 'normal')
        if (e.perfect || e.early) sfx.perfect(e.id)
        if (e.early) sfx.early(e.id)
        if (e.kind === 'gold') sfx.gold()
        break
      case 'twin': sfx.twin(); break
      case 'thief': sfx.thief(); break
      case 'steal': sfx.steal(); break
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
      case 'kingEnd': say(e.winner < 0 ? '平分秋色！' : `${e.winner ? '藍隊' : '紅隊'}搶王成功！`, 'small', 1300); sfx.kingEnd(); break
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
.moles :deep(.note) { grid-area: lives; font-size: 2.8cqh; min-height: 0; color: var(--gold); -webkit-text-stroke-width: 0.6cqh; white-space: nowrap; }
.moles :deep(.pct) { font-size: min(8.6cqh, 5.6cqw); }
/* 手機與直式視窗：分數牌跟著寬度縮小，兩塊不重疊 */
.moles :deep(.plate) { width: min(58cqh, 41cqw); grid-template-columns: min(12cqh, 9cqw) 1fr auto; }
.moles :deep(.plate-2) { grid-template-columns: auto 1fr min(12cqh, 9cqw); }
.moles :deep(.portrait) { width: min(12cqh, 9cqw); height: min(12cqh, 9cqw); }
.moles :deep(.keys dl div) { grid-template-columns: 84px 1fr; }
/* 比賽中的提示放在最上層石牆前，不擋住正在冒頭的地鼠 */
.moles :deep(.callout:is(.small, .hot)) { place-items: start center; padding: 19cqh 0 0; font-size: 7cqh; }
</style>
