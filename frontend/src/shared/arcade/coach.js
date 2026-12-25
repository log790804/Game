// 臨場提示：單人練習時，在該做某件事的當下用一句話說明。
// 每款回傳目前最該提醒的一件事 [代號, 按鍵, 說明, 急不急]，沒有就不回傳。按鍵可以留空。
// 說明提到鍵盤時寫成 [電腦版, 手機版]；按鍵在手機上會換成對應的按鈕名稱。
const near = (a, b, d) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= d

const TIPS = {
  game01: (s) => (s.incoming(0) < 1.1 ? ['guard', 'S', '攻擊飛過來了，快碰到你時按下格擋', true] : null),
  game02: ({ players: [me] }) => (me.gauge >= 100 ? ['boss', 'D', '能量滿了，派母艦去打電腦'] : me.gauge >= 50 ? ['beam', 'D', '能量過半，可以放貫通光束'] : null),
  game03: (s) => {
    if (s.tug) return ['tug', '空白鍵', '狂按！比電腦快就贏', true]
    if (s.ball) return s.ball.to === 0 ? ['bat', 'S', '鐵球來了！外圈縮到球的大小時揮錘', true] : null
    return s.players[0].gauge >= 40 && s.players[0].gauge < 100 ? ['ball', 'S', '能量夠了，丟鐵球砸電腦的樓'] : null
  },
  game04: ({ karts: [me] }) => (me.item && me.roll <= 0 ? ['item', 'A', '拿到道具了，按下去用掉'] : null),
  game05: ({ snakes: [me, foe] }) => {
    if (!me.alive || !foe.alive) return null
    if (me.cells.length <= 4) return ['short', '', '身體太短了，再被咬就少一條命，快吃水果', true]
    return me.pips >= 1 && foe.cells.slice(1).some((c) => near(c, me.cells[0], 3)) ? ['bite', '空白鍵', '電腦的身體就在旁邊，轉向牠再衝刺'] : null
  },
  game07: (s) => (s.pucks.some((p) => p.x < -1 && Math.abs(p.vx) < 2) ? ['push', '空白鍵', '圓盤停在你這邊，繞到它左邊再撞出去'] : null),
  game08: ({ cats: [me] }) => {
    if (me.bomb) return ['bomb', 'S', '你拿著炸彈，快丟向電腦', true]
    return me.basket.length >= 5 ? ['bank', '', '籃子有 5 顆了，走回左邊的紅色攤位交貨'] : null
  },
  game09: (s) => (s.bombs.some((b) => b.side === 0 && b.air <= 0.05) ? ['bomb', '', '炸彈滾到你這邊了，快敲回去', true] : s.sides[0].gauge >= 100 ? ['prank', '空白鍵', '能量滿了，對電腦搗蛋'] : null),
  game10: (s) => (s.sides[0].danger ? ['top', '', '快堆到頂了，先把橫排填滿消掉', true] : null),
  game11: ({ tanks: [me, foe] }) => (me.alive && !foe.alive ? ['siege', '', '電腦正在重生，趁現在去轟右邊的基地'] : null),
  game12: ({ tanks: [me] }) => (me.charging ? ['charge', '', '按越久飛越遠，差不多了就放開'] : null),
  game27: (s) => {
    const [me, foe] = s.players
    if (s.mode !== 'hold') return null
    if (s.holder === 0) return me.gauge >= 100 && me.ink > 0 ? ['back', 'D', '被潑墨了，現在放可以潑回去', true] : ['link', '', `選「${s.need}」開頭、沒有錯字的成語`]
    return me.gauge >= 100 && foe.ink <= 0 ? ['ink', 'D', '能量滿了，潑墨遮住電腦的字'] : !me.sniped ? ['snipe', '', '先選對就能燒掉電腦的引信'] : null
  },
  game13: (s) => {
    if (s.mode !== 'turn' || s.turn !== 0 || s.used < 0.5) return null
    if (s.danger[0].length) return ['win', '', '你已經連了四顆，補上第五顆就贏']
    if (s.danger[1].length) return ['block', '', '電腦再一顆就連成五顆，快擋住那一格', true]
    return ['turn', '空白鍵', ['輪到你了，用方向鍵選位置再落子', '輪到你了，點棋盤選位置，再點一次落子']]
  },
  game14: ({ boards: [me] }) => (me.over ? ['line', '', '泡泡超過紅線了，快消掉最下面的', true] : null),
  game17: ({ key }) => (key.holder === 0 ? ['run', '', '你拿到鑰匙了，往右邊的終點跑'] : key.holder === 1 ? ['steal', '空白鍵', '鑰匙在電腦手上，追上去斬他就會掉'] : null),
  game18: ({ phase, duel: [me] }) => {
    if (phase === 'clash') return ['mash', '空白鍵', '子彈撞在一起了，狂按推過去！', true]
    if (phase === 'hit') return me.act === 'hit' && me.why !== 'early' ? ['dodge', 'S', '下次子彈飛到面前時按這個，就能閃開', true] : null
    return phase === 'live' && me.gold > 0 && me.ammo > 0 ? ['gold', '空白鍵', '你有黃金子彈，趕快開槍', true] : null
  },
  game19: ({ fighters: [me, foe] }) => {
    if (me.respawn <= 0 && !me.out && Math.abs(me.x) > 9.5) return ['back', '空白鍵', ['掉出場外了，往島上按方向鍵再跳', '掉出場外了，搖桿推向島上再跳'], true]
    return foe.damage >= 80 ? ['smash', 'S', '電腦的傷害很高了，靠近後按住蓄力再放開'] : null
  },
  game20: ({ fighters: [me] }) => (me.gauge >= 100 && me.state === 'free' ? ['skill', 'D', '能量夠了，放技能'] : null),
  game26: (s) => {
    const [me, foe] = s.players
    if (s.mode === 'race' && foe.done >= 0 && me.done < 0) return ['late', '', '電腦唱完了，快補幾個字少受傷', true]
    if (s.mode === 'race' && me.done < 0) return me.gauge >= 100 ? ['jam', 'D', '能量滿了，讓電腦走音'] : ['pick', '', ['看方向按出下一個字', '依序點出下一句的字']]
    return s.mode === 'name' && !me.out ? ['name', '', '猜出是哪一首就按，只能答一次'] : null
  },
  game22: (s) => {
    const [me] = s.players
    if (s.mode !== 'hunt') return null
    if (me.cards.length) return ['card', 'D', '拿到干擾卡了，丟給電腦拖慢他']
    return !me.finds && s.quiet > 6 ? ['how', '', ['上下兩張圖對照著看，一次只看一小塊', '左右兩張圖對照著看，一次只看一小塊']] : null
  },
  game23: (s) => {
    if (s.mode === 'answer' && s.turn.by === 0) return ['answer', '空白鍵', ['搶到了！移到兇手身上，再按一次', '搶到了！點兇手，再按確定'], true]
    if (s.mode !== 'think' || s.grade !== 'easy') return null
    if (s.round === 0) return ['mark', '', ['移到嫌疑人身上，和他矛盾的證詞會打 ✗', '點一位嫌疑人，和他矛盾的證詞會打 ✗']]
    return s.case.clues.length === s.case.all.length ? ['count', '', '✗ 的句數剛好等於假話數，那位就是兇手', true] : null
  },
  game24: (s) => {
    const [me, foe] = s.players
    const foes = s.units.filter((u) => u.side === 1)
    const mine = s.units.filter((u) => u.side === 0)
    if (foe.soup > 0 && me.ult <= 0 && mine.length > 1) return ['block', 'F', ['電腦要潑湯了，馬上請客擋住', '電腦要潑湯了，馬上點「請客」'], true]
    if (me.ult <= 0 && foes.length >= 4) return ['soup', 'D', ['敵人很多，潑湯把牠們沖走', '敵人很多，點「潑湯」沖走牠們']]
    if (foes.some((u) => u.t.air) && !mine.some((u) => u.t.hitsAir)) return ['air', '', '棉花糖在天上，派烤魷魚打牠']
    if (me.money >= 260 && me.incomeLv === 0) return ['income', '↓', ['錢存很多了，按住升生意賺更快', '錢存很多了，點「升生意」賺更快']]
    return !mine.length && me.money >= 80 ? ['deploy', '空白鍵', ['場上沒有兵了，快派兵', '場上沒有兵了，點卡片派兵']] : null
  },
  game25: ({ players: [me], units }) => {
    const foe = units.some((u) => u.id === 1 && u.x < -4.5)
    if (me.board.every(Boolean) && me.stats.full > 2) return ['full', 'S', ['合成盤滿了，先召喚一隻出去', '合成盤滿了，拖一隻到戰場上'], true]
    if (foe && !units.some((u) => u.id === 0)) return ['defend', 'S', ['敵人快到塔了，趕快召喚', '敵人快到塔了，拖怪獸到戰場擋住'], true]
    if (!me.stats.merges) return me.board.some((b, i) => b && me.board.some((c, j) => c && j > i && c.kind === b.kind && c.stage === b.stage)) ? ['merge', '空白鍵', ['合成跳動的那兩隻，就會進化', '把跳動的兩隻拖在一起，就會進化']] : null
    return !me.stats.summons && me.stats.best > 1 ? ['call', 'S', ['進化了！派牠上戰場', '進化了！把牠拖到上面的戰場']] : null
  }
}

const TIMES = 2 // 同一句最多出現幾次，看會了就不再打擾
const SHOW = 2.8
const LEAST = 1.4
const REST = 5

// 回傳 (sim, dt) => 要顯示的 { key, text }，沒有就是 null
export function createLiveCoach(id) {
  const tip = TIPS[id]
  const seen = new Map()
  let now = null
  let left = 0
  let rest = 0
  return {
    has: !!tip,
    reset() { now = null; left = rest = 0 },
    update(sim, dt) {
      if (!tip || sim.phase === 'ready' || sim.phase === 'over') { now = null; return null }
      left -= dt
      rest -= dt
      if (now && left <= 0) { now = null; rest = REST }
      const next = tip(sim)
      // 事情已經過去就提早收掉，但至少留一下讓人看完
      if (now && next?.[0] !== now.id && left < SHOW - LEAST) { now = null; rest = REST }
      if (next && next[0] !== now?.id && (seen.get(next[0]) ?? 0) < TIMES && (next[3] || (!now && rest <= 0))) {
        seen.set(next[0], (seen.get(next[0]) ?? 0) + 1)
        const [text, touch] = [next[2]].flat()
        now = { id: next[0], key: next[1], text, touch: touch ?? text }
        left = SHOW
      }
      return now
    }
  }
}
