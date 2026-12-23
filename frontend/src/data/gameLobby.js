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

const games = {
  0: {
    title: '翻牌對決',
    subtitle: '已開放遊玩',
    description: '兩人同時搶翻同一副牌，湊成一對就施法攻擊對手，還能搶牌、格擋與放必殺技。支援輪流模式、4×4 到 8×8 盤面與自訂牌面。',
    route: '/game01'
  },
  1: {
    title: '空戰射擊',
    subtitle: '已開放遊玩',
    description: '兩人各守一片空域，用連環爆炸把敵機變成彗星砸向對手，還能翻滾彈回子彈、派母艦進攻，先贏兩回合獲勝。',
    route: '/game02'
  },
  2: {
    title: '高樓疊疊樂',
    subtitle: '已開放遊玩',
    description: '兩人同時操作吊車比誰蓋得高，疊歪了會倒塌；丟鐵球互相對打，能量全滿還能搶走對手的樓層。',
    route: '/game03'
  },
  3: {
    title: '毛毛蟲卡丁車',
    subtitle: '已開放遊玩',
    description: '左右分割的像素競速：甩尾集氣、咬走對手的尾巴，用蠶絲鉤、花粉彈和互換位置互相陷害，先跑完 4 圈者獲勝。',
    route: '/game04'
  },
  4: {
    title: '雙人貪食蛇對決',
    subtitle: '已開放遊玩',
    description: '搶水果變長，衝刺咬斷對手的尾巴，看準時機硬化反彈，還能踢炸彈、變身狂龍。每人三條命。',
    route: '/game05'
  },
  5: {
    title: '節奏大師對戰',
    subtitle: '已開放遊玩',
    description: '雙軌落下音符配合 Web Audio 節拍，Perfect／Good／Miss 判定累積 Combo 倍率，限時比拚準度總分。',
    route: '/game06'
  },
  6: {
    title: '空氣曲棍球',
    subtitle: '已開放遊玩',
    description: '冰湖上的雙人對決：吸球瞄準、衝撞搶球、完美回擊，集滿能量打出火球，先進 7 球獲勝。',
    route: '/game07'
  },
  7: {
    title: '接水果大作戰',
    subtitle: '已開放遊玩',
    description: '同場搶接掉落的水果，送回自己的果汁攤才算分。可以衝撞、踩頭、互丟炸彈，把對手的籃子打翻，90 秒比總分。',
    route: '/game08'
  },
  8: {
    title: '打地鼠對戰',
    subtitle: '已開放遊玩',
    description: '各自半場 3×3 洞口，地鼠探頭立刻按鍵敲擊，金鼠加倍、炸彈鼠扣分，限時內比擊中分數。',
    route: '/game09'
  },
  9: {
    title: '俄羅斯方塊對戰',
    subtitle: '已開放遊玩',
    description: '雙人堆方塊互送垃圾行，消行能抵銷並反擊，集滿能量放絕招干擾對手，先贏兩局獲勝。',
    route: '/game10'
  },
  10: {
    title: '坦克大戰',
    subtitle: '已開放遊玩',
    description: '擊毀對手坦克並攻破基地；蓄力重砲、衝刺反彈砲彈、搶空投武器，還有流星轟炸必殺技。',
    route: '/game11'
  },
  11: {
    title: '砲彈對決',
    subtitle: '已開放遊玩',
    description: '輪流調整角度與力道隔地形互轟，注意風速與可破壞地形，打中對方扣血，三局兩勝。',
    route: '/game12'
  },
  12: {
    title: '五子棋',
    subtitle: '已開放遊玩',
    description: '緋狐與蒼鶴的月夜棋局：先連成五子拿一局，三局兩勝；封印、破石、預判、催促，等對手下棋時也有事做。',
    route: '/game13'
  },
  13: {
    title: '泡泡龍對戰',
    subtitle: '已開放遊玩',
    description: '三消、連鎖掉落，把石頭砸向對手。搶撞中央搗蛋球、噴龍息、潑墨冰凍互相干擾，先贏兩回合獲勝。',
    route: '/game14'
  },
  14: {
    title: '大魚吃小魚',
    subtitle: '已開放遊玩',
    description: '像素深海對決：吃小魚進化五階，衝刺咬尾、吸水、泡泡砲困敵，比對手大就一口吞掉他，90 秒比分數，小心巨鯊。',
    route: '/game15'
  },
  15: {
    title: '投籃對決',
    subtitle: '已開放遊玩',
    description: '調整方向蓄力投籃，籃框會左右移動；投進有機率獲得干擾卡，按鍵讓對手籃框瘋狂亂飄，60 秒比進球。',
    route: '/game16'
  },
  16: {
    title: '迷宮競速',
    subtitle: '已開放遊玩',
    description: '在同一座會變形的迷宮裡搶鑰匙，衝進對面的終點。可以斬擊、變牆擋路、打碎捷徑，先拿 5 分獲勝。',
    route: '/game17'
  },
  17: {
    title: '拔槍反應對決',
    subtitle: '已開放遊玩',
    description: '等招牌出現「開槍！」再搶先開火，可用假動作騙對手偷跑、後空翻閃子彈再反擊，子彈相撞時狂按推向對手，先打光對方 6 滴血者勝。',
    route: '/game18'
  },
  18: {
    title: '平台爭霸',
    subtitle: '已開放遊玩',
    description: '像素浮空島大亂鬥：騎士對死神，連段、蓄力重斬、完美格擋與必殺技，把對手打飛出場，三條命用完就輸。',
    route: '/game19'
  },
  19: {
    title: '雙人格鬥',
    subtitle: '已開放遊玩',
    description: '四位鬥士各有技能與奧義：連段、完美格擋、摔投拆招，重招互撞就狂按拚招，三局兩勝。',
    route: '/game20'
  }
}

export const gameLobbyCards = Array.from({ length: 20 }, (_, index) => {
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
    accent
  }
})
