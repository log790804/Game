// 單人輸了之後的建議：看這一場的實際數據，挑最影響勝負的一件事告訴玩家。
// 每款依重要程度列出 [條件, 說明]，取第一個成立的；連輸時會避開上一場說過的那句。
// 全形括號裡寫電腦版的按鍵，手機版會拿掉，因為按鈕上本來就有名稱。
const rate = (n, all) => (all ? n / all : 1)

const RULES = {
  game01: ({ players: [me, foe] }) => [
    [me.stats.misses >= 8 && me.stats.misses > me.stats.pairs * 2, `你翻錯了 ${me.stats.misses} 次。先記住電腦翻開的牌，知道另一張在哪再翻，連續配對傷害更高。`],
    [!me.stats.parries, '這場沒有彈回任何攻擊。攻擊飛到面前、圈圈縮到貼身時按格擋（S）。'],
    [foe.stats.steals > me.stats.steals, `電腦搶走你 ${foe.stats.steals} 對牌。不確定另一張在哪時，先別亮出有用的牌。`]
  ],
  game02: ({ players: [me] }) => [
    [me.stats.sent < 3, '你送過去的彗星很少。先射裝甲機，讓一大群敵機連著爆炸，彗星才會飛向電腦。'],
    [!me.stats.back, '電腦送來的彗星可以還回去：快碰到時按翻滾（S）撞上去。'],
    [!me.stats.bosses, '能量集滿時可以派出母艦（D），這場一次都沒有打爆過母艦。']
  ],
  game03: ({ players: [me, foe] }) => [
    [foe.stats.bats + foe.stats.stolen > 2 && !me.stats.bats, '鐵球來時沒有打回去。等外圈縮到和球一樣大再揮錘（S）。'],
    [me.stats.lost >= 3, `你的樓塌掉了約 ${Math.round(me.stats.lost)} 層。看到倒數時，往歪的另一邊補一層就能救回來。`],
    [me.stats.perfect < 4, `只有 ${me.stats.perfect} 次完美落地。等樓頂的影子變綠再放手，疊得又直又快。`]
  ],
  game04: ({ karts: [me] }) => [
    [me.stats.drift < 6, '這場很少甩尾。轉彎時按住甩尾（空白鍵），火花變色後放開就會加速。'],
    [me.stats.items < 3, '拿到的道具太少。盡量從道具箱中間開過去，拿到就用（A）。'],
    [!me.stats.bites && !me.stats.hits, '一次都沒有打中電腦。跟在牠正後方會加速，還能咬走尾巴。']
  ],
  game05: ({ snakes: [me, foe] }) => [
    [me.stats.fruit < 8, `只吃了 ${me.stats.fruit} 個水果，身體太短很容易被咬死。開場先吃水果，長一點再打。`],
    [!me.stats.cut, '這場沒有咬到電腦。要按著衝刺（空白鍵）撞牠的身體才算咬，直接碰到會害自己暈。'],
    [foe.stats.cut > me.stats.cut, `你被咬掉 ${foe.stats.cut} 節。電腦衝過來時按硬化（S），會把牠彈暈。`]
  ],
  game07: ({ players: [me, foe] }) => [
    [foe.stats.saves > 0 && me.stats.saves < 2, '守門太少。電腦進攻時先退回球門前面，擋下來再往前打。'],
    [!me.stats.shots, '這場沒有用過蓄力射門。看準來球按住吸球（S），瞄準後放開，球速快很多。'],
    [!me.stats.perfects, '圓盤快碰到球桿時按衝撞（空白鍵），就是完美回擊，電腦很難擋。']
  ],
  game08: ({ cats: [me, foe] }) => [
    [me.basket.length >= 2, `時間到時籃子裡還有 ${me.basket.length} 顆水果沒交貨，全都不算分。最後 5 秒一定要回攤位。`],
    [foe.stats.knocked >= 5, `你被撞掉 ${foe.stats.knocked} 顆水果。籃子有東西時，電腦一衝過來就按「下」抱緊。`],
    [!me.stats.orders, '沒有完成任何點單。看中央木牌要哪 3 顆，先送到的人多拿 120 分。'],
    [me.stats.caught < 12, `只接到 ${me.stats.caught} 顆水果。多走動，站到水果正下方再接。`]
  ],
  game09: ({ sides: [me] }) => [
    [me.stats.chicks >= 3, `你打到 ${me.stats.chicks} 次小雞，每次都會扣分。看清楚再敲，繫紅蝴蝶結的不能打。`],
    [me.stats.whiffs >= 8, `揮空了 ${me.stats.whiffs} 次，每次連擊都會減半。慢一點沒關係，看到地鼠再敲。`],
    [!me.stats.pranks, '這場沒有搗蛋過。能量滿了就放（空白鍵），可以打亂電腦。'],
    [me.stats.hits < 30, `只敲中 ${me.stats.hits} 下。剛冒出來就敲分數更高，眼睛看整片，不要只盯一個洞。`]
  ],
  game10: ({ sides: [me] }) => [
    [me.stats.lines < 6, `只消掉 ${me.stats.lines} 行。先把每一排填平，不要留下被蓋住的洞。`],
    [!me.stats.big && me.stats.combo < 2, '每次只消一行送不出垃圾。最旁邊留一直排空著，等長條來一次消四行。'],
    [!me.stats.skills, '這場沒有用過絕招。能量集滿就放（D），可以清自己的底或干擾電腦。'],
    [!me.stats.counters, '看到預告條有垃圾要來時馬上消行，可以抵銷，還能多送一行回去。']
  ],
  game11: ({ tanks: [me, foe] }) => [
    [foe.stats.kills >= 3 && foe.stats.kills > me.stats.kills, `你的坦克被打爆 ${foe.stats.kills} 次，重生時基地沒人守。血量低時先躲到牆後面。`],
    [me.stats.base < 40, '打基地的傷害太少。打爆電腦的坦克後，趁牠重生直接去轟右邊的基地。'],
    [!me.stats.perfects, '沒有打出完美重砲。按住開火（空白鍵），砲口發光的瞬間放開最痛。']
  ],
  game12: ({ tanks: [me] }) => [
    [rate(me.stats.hits, me.stats.shots) < 0.35, `${me.stats.shots} 發只直接打中 ${me.stats.hits} 發。站著別動，記住上一發落在哪，下一發只改一點點力道。`],
    [!me.stats.parries, '這場沒有彈回砲彈。砲彈快打到你時開護盾（S），會直接飛回去。'],
    [!me.stats.evades, '電腦蓄力時換個位置。同方向連點兩下可以衝刺閃開。']
  ],
  game27: ({ players: [me] }) => [
    [me.stats.wrong >= 4, `接錯 ${me.stats.wrong} 次，每次引信都會燒掉一截。開頭對了先別急，再看一眼有沒有錯字。`],
    [!me.stats.snipes, '這場沒有搶答成功過。炸彈在電腦手上時先選對，牠的引信會變短。'],
    [!me.stats.kicks, '這場沒有把炸彈踢回去。能量滿了先留著，引信快燒完還接不出來時就放（D）。'],
    [!me.stats.quicks, '這場沒有「神速」。引信一開始就接對，電腦下一手的引信會變短。'],
    [me.stats.links > 0, '電腦在接的時候就先找出正確答案，它的最後一個字是你下一題的開頭。']
  ],
  game13: ({ players: [me, foe] }) => [
    [me.stats.blocks < 2 && foe.stats.threes + foe.stats.fours >= 2, '你很少擋電腦的棋。牠連成三顆、兩邊都空著時，要馬上擋住一邊。'],
    [foe.stats.threes + foe.stats.fours > 1 && !me.stats.parries, '光彈都沒有彈開。圈圈縮到底時按落子（空白鍵），就不會少掉思考時間。'],
    [me.stats.threes < 2, '你連成三顆的次數太少。盡量把棋子下在一起，同時往兩個方向連。'],
    [!me.stats.skills, '靈力夠時可以用術法。快被連成五顆時，用封印能擋住那一格。']
  ],
  game14: ({ boards: [me] }) => [
    [me.stats.dropped < 6, '很少讓泡泡整串掉落。瞄準上方的連接點，打斷後下面會全部掉下來。'],
    [!me.stats.cancelled, '電腦送來的石頭都沒擋掉。中間通道有石頭時，先消泡泡就能抵銷。'],
    [me.stats.sent < 6, '你送過去的石頭太少。連續消除不中斷，或先撞牆再消，石頭會變多。']
  ],
  game17: ({ runners: [me, foe] }) => [
    [foe.stats.hits >= 3 && foe.stats.hits > me.stats.hits, `你被砍中 ${foe.stats.hits} 次。電腦靠近時先出手（空白鍵），或在身後變出石牆（S）。`],
    [!me.stats.steals, '沒有從電腦手上搶回鑰匙。牠拿到後會往左邊的終點跑，先繞到前面等牠再斬。'],
    [me.stats.broken < 2, '很少走捷徑。橘色裂牆一刀就碎，直接穿過去比繞路快。'],
    [!me.stats.supers, '這場沒有放必殺技。多撿綠色晶石，能量滿了就放（D）。']
  ],
  game18: ({ duel: [me] }) => [
    [me.stats.fouls >= 2, `你偷跑了 ${me.stats.fouls} 次。招牌寫的不是「開槍！」就不要按，寧可慢一點。`],
    [!me.stats.dodges, '這場沒有閃過子彈。電腦先開槍時，子彈飛到面前按後空翻（S）。'],
    [me.stats.best > 0.45, `最快一次花了 ${me.stats.best.toFixed(2)} 秒。手指先放在開槍上，眼睛只看招牌。`]
  ],
  game19: ({ fighters: [me] }) => [
    [me.stats.falls >= 1, `你有 ${me.stats.falls} 次是自己掉下去的。離開島邊後往島上推，再跳一次就能回來。`],
    [me.stats.dealt < 150, `只打出 ${Math.round(me.stats.dealt)}% 傷害。先連按攻擊把電腦的 % 打高，再用重斬打飛。`],
    [!me.stats.parries, '電腦出招的瞬間按「下」就是完美格擋，會讓牠暈住。'],
    [!me.stats.supers, '這場沒有放必殺技。打人和挨打都會集能量，滿了就放（D）。']
  ],
  game20: ({ fighters: [me] }) => [
    [me.stats.maxCombo < 3, '拳頭很少連起來。靠近後連按三下拳（A），中了會自動接成一套。'],
    [!me.stats.specials, '這場沒有放過技能。有一格能量就能放（D），不用等集滿。'],
    [!me.stats.parries, '一直挨打時按住「下」防禦；快打到你時才按，就是完美格擋。'],
    [!me.stats.throws, '電腦一直防禦時打不動牠，靠近改用摔投（F）。']
  ],
  game26: ({ fails, players: [me, foe] }) => [
    [fails >= 6, '連不上 YouTube，歌放不出來。確認網路能看 YouTube，再戰一場。'],
    [me.stats.wrong >= 3, `你選錯 ${me.stats.wrong} 次，每次都扣自己的血。沒把握就先等，電腦選錯你就能慢慢想。`],
    [me.stats.bets >= 3 && me.stats.hits < me.stats.bets / 2, `加碼 ${me.stats.bets} 次只成功 ${me.stats.hits} 次。聽出是會唱的歌再加碼，沒選對會多扣血。`],
    [!me.stats.bets, '這場沒有加碼過。聽到會唱的歌，趁還在放時加碼，選對傷害加倍（↑）。'],
    [!me.stats.jams && foe.stats.right > 1, '被打到能量就會滿，聽歌時記得干擾電腦，讓它晚點才能選（↓）。'],
    [foe.stats.right > me.stats.right, '電腦答得比你快。歌還在放的時候，先在心裡把下一句唱出來。'],
    [true, '越快選對傷害越高。會唱的歌一停就選，不熟的歌用刪去法。']
  ],
  game22: ({ players: [me] }) => [
    [me.stats.misses >= 3 && me.stats.misses >= me.stats.finds, `點錯 ${me.stats.misses} 次，每次都要暫停。確定兩張圖不一樣再點。`],
    [!me.stats.casts && me.stats.finds > 0, '干擾卡都沒有用掉。每找到一處會拿到一張，馬上丟出去拖慢電腦（D）。'],
    [me.stats.finds < 7, '不要隨機亂看。把畫面分成左上、右上、左下、右下，一塊一塊比對。']
  ],
  game23: ({ players: [me] }) => [
    [me.stats.wrong >= 2, `你答錯 ${me.stats.wrong} 次，每次都少一回合。先數每位嫌疑人和幾句證詞不合，剛好等於假話數才搶答。`],
    [!me.stats.solved && !me.stats.wrong, '這場沒有搶答過。剩下兩位嫌疑人時就值得搶，等太久會被電腦先答。'],
    [!me.stats.exposed, '找到互相矛盾的兩句，先指出其中的假話，也能讓電腦扣血。'],
    [!me.stats.cards, '技能牌都沒有用。查證可以直接知道一句話是真是假，卡住時就用。']
  ],
  game24: ({ players: [me, foe] }) => [
    [me.stats.sent >= 6 && me.stats.strong < me.stats.sent * 0.6, '很少剋到對方。先看敵人頭上的符號：石頭派布、剪刀派石頭、布派剪刀。'],
    [!me.stats.soups && !me.stats.treats, '大招一次都沒放。敵人聚在一起時潑湯（D），自己的兵受傷時請客（F）。'],
    [!me.stats.upgrades, '這場沒有升級。前線穩住後先升一次生意（按住 ↓），之後錢會多很多。'],
    [me.stats.upgrades >= 5 && me.stats.sent < foe.stats.sent, '升級花太多錢，兵比電腦少。先保持場上有兵，多的錢再升級。'],
    [Object.keys(me.stats.kinds).length < 4, '派的兵種太少，容易被剋。茶葉蛋擋前面，烤魷魚和珍奶放後面。']
  ],
  game25: ({ players: [me] }) => [
    [me.stats.full > 12, `合成盤滿了 ${Math.round(me.stats.full)} 秒，這段時間不會掉新怪獸。快滿時先召喚幾隻弱的（S）。`],
    [me.stats.best < 3, '召喚出去的最高只有二階。多合成一次變三階，招式會強很多（空白鍵）。'],
    [!me.stats.king, '這場沒有派出四階。塔還安全時，留兩隻一樣的三階合成看看。'],
    [me.stats.merges < me.stats.summons * 0.6, '合成次數偏少。按住合成鍵不放，會自動一對一對合下去（空白鍵）。'],
    [me.hp <= 0, '先派石龜或霜鹿擋在前面，後面的雷鳥和龍才能安心打塔（S）。']
  ]
}

export function adviceFor(id, sim, { touch = false, last = '' } = {}) {
  const found = (RULES[id]?.(sim) ?? []).filter(([when]) => when).map(([, text]) => (touch ? text.replace(/（[^）]*）/g, '') : text))
  return found.find((text) => text !== last) ?? found[0] ?? null
}
