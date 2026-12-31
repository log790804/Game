const accents = [
  '#22d3ee',
  '#a78bfa',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#60a5fa',
  '#f87171',
  '#2dd4bf'
]

// touch：手機版的玩法。solo 只有單人對電腦，duo 另外開放兩人同機；沒填代表還沒做觸控操作
const games = {
  0: {
    title: '翻牌對決',
    subtitle: '已開放遊玩',
    description: '兩人同時搶翻同一副牌，湊成一對就施法攻擊對手，還能搶牌、格擋與放必殺技。支援輪流模式、4×4 到 8×8 盤面與自訂牌面。',
    route: '/game01',
    touch: 'duo'
  },
  1: {
    title: '空戰射擊',
    subtitle: '已開放遊玩',
    description: '兩人各守一片空域，用連環爆炸把敵機變成彗星砸向對手，還能翻滾彈回子彈、派母艦進攻，先贏兩回合獲勝。',
    route: '/game02',
    touch: 'solo'
  },
  2: {
    title: '高樓疊疊樂',
    subtitle: '已開放遊玩',
    description: '兩人同時操作吊車比誰蓋得高，疊歪了會倒塌；丟鐵球互相對打，能量全滿還能搶走對手的樓層。',
    route: '/game03',
    touch: 'solo'
  },
  3: {
    title: '毛毛蟲卡丁車',
    subtitle: '已開放遊玩',
    description: '左右分割的像素競速：甩尾集氣、咬走對手的尾巴，用蠶絲鉤、花粉彈和互換位置互相陷害，先跑完 3 圈者獲勝。',
    route: '/game04',
    touch: 'solo'
  },
  4: {
    title: '雙人貪食蛇對決',
    subtitle: '已開放遊玩',
    description: '搶水果變長，衝刺咬斷對手的尾巴，看準時機硬化反彈，還能踢炸彈、變身狂龍。每人三條命。',
    route: '/game05',
    touch: 'solo'
  },
  5: {
    title: '節奏大師對戰',
    subtitle: '已開放遊玩',
    description: '每小節比誰更準，準的人在重拍出手打掉對手體力；出題對決、接題反擊，還能放干擾技互相搗亂。',
    route: '/game06',
    touch: 'solo'
  },
  6: {
    title: '空氣曲棍球',
    subtitle: '已開放遊玩',
    description: '冰湖上的雙人對決：吸球瞄準、衝撞搶球、完美回擊，集滿能量打出火球，先進 7 球獲勝。',
    route: '/game07',
    touch: 'duo'
  },
  7: {
    title: '接水果大作戰',
    subtitle: '已開放遊玩',
    description: '同場搶接掉落的水果，送回自己的果汁攤才算分。可以衝撞、踩頭、互丟炸彈，把對手的籃子打翻，90 秒比總分。',
    route: '/game08',
    touch: 'solo'
  },
  8: {
    title: '打地鼠對戰',
    subtitle: '已開放遊玩',
    description: '敲地鼠集能量，把炸彈打回對手那邊，搶敲地鼠王，用泥巴彈和小雞大軍互相搗蛋，60 秒比分數。',
    route: '/game09',
    touch: 'duo'
  },
  9: {
    title: '俄羅斯方塊對戰',
    subtitle: '已開放遊玩',
    description: '雙人堆方塊互送垃圾行，消行能抵銷並反擊，集滿能量放絕招干擾對手，先贏兩局獲勝。',
    route: '/game10',
    touch: 'solo'
  },
  10: {
    title: '坦克大戰',
    subtitle: '已開放遊玩',
    description: '擊毀對手坦克並攻破基地；蓄力重砲、衝刺反彈砲彈、搶空投武器，還有流星轟炸必殺技。',
    route: '/game11',
    touch: 'solo'
  },
  11: {
    title: '砲彈對決',
    subtitle: '已開放遊玩',
    description: '兩邊同時蓄力隔山互轟，砲彈會炸開地形；看準時機開護盾就能反彈，還能搶空投，三局兩勝。',
    route: '/game12',
    touch: 'solo'
  },
  12: {
    title: '五子棋',
    subtitle: '已開放遊玩',
    description: '緋狐與蒼鶴的月夜棋局：先連成五子拿一局，三局兩勝；封印、破石、預判、催促，等對手下棋時也有事做。',
    route: '/game13',
    touch: 'duo'
  },
  26: {
    title: '成語接龍炸彈',
    subtitle: '已開放遊玩',
    description: '四選一接成語，接對就把炸彈丟給對手！越快接對，他的引信越短；接越多炸彈越大。還能搶答、潑墨，或在最後一秒把炸彈踢回去。',
    route: '/game27',
    touch: 'solo'
  },
  13: {
    title: '泡泡龍對戰',
    subtitle: '已開放遊玩',
    description: '三消、連鎖掉落，把石頭砸向對手。搶撞中央搗蛋球、噴龍息、潑墨冰凍互相干擾，先贏兩回合獲勝。',
    route: '/game14',
    touch: 'solo'
  },
  14: {
    title: '大魚吃小魚',
    subtitle: '已開放遊玩',
    description: '像素深海對決：鏡頭跟著你的魚，從淺水吃到深海，進化五階。連吃進入狂吃模式，搶珍珠、躲巨鯊，比對手大就一口吞掉他。',
    route: '/game15',
    touch: 'solo'
  },
  15: {
    title: '投籃對決',
    subtitle: '已開放遊玩',
    description: '各投各的籃框：按住瞄準、綠燈放手，60 秒比高分。能量滿了還能讓對手的籃框亂飄、縮小，或把人凍住。',
    route: '/game16',
    touch: 'solo'
  },
  16: {
    title: '迷宮競速',
    subtitle: '已開放遊玩',
    description: '在同一座會變形的迷宮裡搶鑰匙，衝進對面的終點。可以斬擊、變牆擋路、打碎捷徑，先拿 5 分獲勝。',
    route: '/game17',
    touch: 'solo'
  },
  17: {
    title: '拔槍反應對決',
    subtitle: '已開放遊玩',
    description: '等招牌出現「開槍！」再搶先開火，可用假動作騙對手偷跑、後空翻閃子彈再反擊，子彈相撞時狂按推向對手，先打光對方 6 滴血者勝。',
    route: '/game18',
    touch: 'duo'
  },
  18: {
    title: '平台爭霸',
    subtitle: '已開放遊玩',
    description: '像素浮空島大亂鬥：騎士對死神，連段、蓄力重斬、完美格擋與必殺技，把對手打飛出場，三條命用完就輸。',
    route: '/game19',
    touch: 'solo'
  },
  19: {
    title: '雙人格鬥',
    subtitle: '已開放遊玩',
    description: '四位鬥士各有技能與奧義：連段、完美格擋、摔投拆招，重招互撞就狂按拚招，三局兩勝。',
    route: '/game20',
    touch: 'solo'
  },
  25: {
    title: '接歌對決',
    subtitle: '已開放遊玩',
    description: '流行歌唱到一半停下來，馬上跳出四個選項，先選對下一句的人用歌聲轟對手！會唱就加碼，被打到還能干擾回去。',
    route: '/game26',
    touch: 'solo'
  },
  20: {
    title: '雙人排球',
    subtitle: '已開放遊玩',
    description: '夕陽沙灘一對一排球：小熊貓對鯊魚，跳起來殺球、網前攔網、飛撲救球，集滿能量轟出必殺球，先得 7 分獲勝。',
    route: '/game21',
    touch: 'solo'
  },
  21: {
    title: '找不同',
    subtitle: '已開放遊玩',
    description: '同樣的兩張圖，九處不同搶著找，先圈到五處拿下一張。輸的人選下一張的特別規則，同時圈到就狂按搶答，還能丟出起霧、熄燈來干擾，先拿三張獲勝。',
    route: '/game22',
    touch: 'solo'
  },
  22: {
    title: '偵探對決',
    subtitle: '已開放遊玩',
    description: '12 個嫌疑人、8 句證詞，有幾句是假話？找出矛盾搶先作答，答錯少一回合搶答權；還能用技能牌插隊、激將、查證。',
    route: '/game23',
    touch: 'solo'
  },
  23: {
    title: '雙塔大戰',
    subtitle: '已開放遊玩',
    description: '派出七種夜市小吃兵，拆掉對面的塔！石頭、剪刀、布互相剋制，擊敗敵人有賞金，天色一變就換不同的兵變強。錢要出兵、升塔還是升生意，由你分配。',
    route: '/game24',
    touch: 'solo'
  },
  24: {
    title: '合成召喚大戰',
    subtitle: '已開放遊玩',
    description: '兩隻一樣的怪獸合成就會進化，最高四階。召喚到戰場上推倒對面的塔，階級越高，大招越華麗。',
    route: '/game25',
    touch: 'solo'
  }
}

export const gameLobbyCards = Object.keys(games).map(Number).map((index) => {
  const accent = accents[index % accents.length]
  const cardNumber = String(index + 1).padStart(2, '0')
  const game = games[index]

  return {
    id: `game-slot-${cardNumber}`,
    no: cardNumber,
    title: game?.title ?? `遊戲入口 ${cardNumber}`,
    description: game?.description ?? '之後可切換為對應的遊戲 component。',
    actionLabel: game ? '進入遊戲' : '保留入口',
    route: game?.route ?? '',
    touch: game?.touch ?? '',
    accent
  }
})
