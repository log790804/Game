// 曲庫。只收公有領域作品：歌詞與旋律的作者都過世超過 50 年（多數超過 100 年），或是作者不詳的傳統歌謠。
// 旋律自行記譜，由程式即時演奏，沒有使用任何錄音。古詩詞與唸謠的旋律是自編的（tune.js）。
// 新增歌曲前請先確認詞和曲都已進入公有領域，不要放流行歌的歌詞。
import { composeTune, joinWords, parseTune } from './tune.js'

export const PACKS = [['all', '全部'], ['zh', '中文老歌'], ['poem', '古詩詞'], ['en', '英文老歌']]

// 有原曲的歌：每句 [歌詞, 旋律]。前面加 * 的句子有不同唱法，只播不考
const TUNES = [
  { pack: 'zh', title: '兩隻老虎', by: '傳統兒歌', bpm: 126, lines: [
    ['兩 隻 老 虎', 'C5/4 D5 E5 C5'], ['兩 隻 老 虎', 'C5/4 D5 E5 C5'], ['跑 得 快', 'E5/4 F5 G5/8'], ['跑 得 快', 'E5/4 F5 G5/8'],
    ['*一 隻 沒 有 耳 朵', 'G5/2 A5 G5 F5 E5/4 C5'], ['一 隻 沒 有 尾 巴', 'G5/2 A5 G5 F5 E5/4 C5'], ['真 奇 怪', 'C5/4 G4 C5/8'], ['真 奇 怪', 'C5/4 G4 C5/8']] },
  { pack: 'zh', title: '送別', by: '李叔同 詞', bpm: 88, lines: [
    ['長 亭 - 外', 'G4/4 E4/2 G4 C5/8'], ['古 道 邊', 'A4/4 C5 G4/8'], ['芳 草 - 碧 連 - 天', 'G4/4 C4/2 D4 E4/4 D4/2 C4 D4/12 r/4'],
    ['晚 風 - 拂 柳 笛 聲 殘', 'G4/4 E4/2 G4 C5/6 B4/2 A4/4 C5 G4/8'], ['夕 陽 - 山 外 山', 'G4/4 D4/2 E4 F4/6 B3/2 C4/12 r/4'],
    ['天 之 涯', 'A4/4 C5 C5/8'], ['地 之 - 角', 'B4/4 A4/2 B4 C5/8'], ['知 - 交 - 半 - 零 - 落', 'A4/2 B4 C5 A4 A4 G4 E4 C4 D4/12 r/4'],
    ['一 壺 - 濁 酒 盡 餘 歡', 'G4/4 E4/2 G4 C5/6 B4/2 A4/4 C5 G4/8'], ['今 宵 - 別 夢 寒', 'G4/4 D4/2 E4 F4/6 B3/2 C4/12 r/4']] },
  { pack: 'zh', title: '平安夜', by: '劉廷芳 譯詞', bpm: 112, lines: [
    ['平 - 安 夜', 'G4/6 A4/2 G4/4 E4/12'], ['聖 - 善 夜', 'G4/6 A4/2 G4/4 E4/12'], ['萬 暗 中', 'D5/8 D5/4 B4/12'], ['光 華 射', 'C5/8 C5/4 G4/12'],
    ['照 著 聖 母 也 照 著 聖 嬰', 'A4/8 A4/4 C5/6 B4/2 A4/4 G4/6 A4/2 G4/4 E4/12'], ['多 少 慈 祥 也 多 少 天 真', 'A4/8 A4/4 C5/6 B4/2 A4/4 G4/6 A4/2 G4/4 E4/12'],
    ['靜 享 天 賜 安 眠 -', 'D5/8 D5/4 F5/6 D5/2 B4/4 C5/12 E5/12'], ['靜 - 享 天 賜 安 眠', 'C5/4 G4 E4 G4/6 F4/2 D4/4 C4/12']] },
  { pack: 'en', title: 'Twinkle, Twinkle', by: 'Jane Taylor 詞', bpm: 116, lines: [
    ['Twin·kle twin·kle lit·tle star', 'C5/4 C5 G5 G5 A5 A5 G5/8'], ['How I won·der what you are', 'F5/4 F5 E5 E5 D5 D5 C5/8'],
    ['Up a·bove the world so high', 'G5/4 G5 F5 F5 E5 E5 D5/8'], ['Like a dia·mond in the sky', 'G5/4 G5 F5 F5 E5 E5 D5/8']] },
  { pack: 'en', title: 'Jingle Bells', by: 'James Pierpont', bpm: 168, lines: [
    ['Jin·gle bells jin·gle bells', 'E5/4 E5 E5/8 E5/4 E5 E5/8'], ['Jin·gle all the way', 'E5/4 G5 C5/6 D5/2 E5/16'], ['Oh what fun it is to ride', 'F5/4 F5 F5/6 F5/2 F5/4 E5 E5'],
    ['In a one horse o·pen sleigh', 'E5/2 E5 E5/4 D5 D5 E5 D5/12 r/4']] },
  { pack: 'en', title: 'Row, Row, Row Your Boat', by: '美國兒歌', bpm: 132, lines: [
    ['Row row row your boat', 'C5/6 C5 C5/4 D5/2 E5/6'], ['Gen·tly down the stream', 'E5/4 D5/2 E5/4 F5/2 G5/12'],
    ['Mer·ri·ly mer·ri·ly mer·ri·ly mer·ri·ly', 'C6/2 C6 C6 G5 G5 G5 E5 E5 E5 C5 C5 C5'], ['Life is but a dream', 'G5/4 F5/2 E5/4 D5/2 C5/12']] },
  { pack: 'en', title: 'Mary Had a Little Lamb', by: 'Sarah Hale 詞', bpm: 126, lines: [
    ['Ma·ry had a lit·tle lamb', 'E5/4 D5 C5 D5 E5 E5 E5/8'], ['Lit·tle lamb lit·tle lamb', 'D5/4 D5 D5/8 E5/4 G5 G5/8'],
    ['Ma·ry had a lit·tle lamb', 'E5/4 D5 C5 D5 E5 E5 E5'], ['Its fleece was white as snow', 'E5/4 D5 D5 E5 D5 C5/12']] },
  { pack: 'en', title: 'London Bridge', by: '英國兒歌', bpm: 126, lines: [
    ['Lon·don Bridge is fall·ing down', 'G5/6 A5/2 G5/4 F5 E5 F5 G5/8'], ['Fall·ing down fall·ing down', 'D5/4 E5 F5/8 E5/4 F5 G5/8'],
    ['Lon·don Bridge is fall·ing down', 'G5/6 A5/2 G5/4 F5 E5 F5 G5/8'], ['My fair la·dy', 'D5/8 G5 E5/4 C5/12']] },
  { pack: 'en', title: 'Auld Lang Syne', by: 'Robert Burns 詞', bpm: 112, lines: [
    ['Should old ac·quaint·ance be for·got', 'G4/4 C5/6 C5/2 C5/4 E5 D5/6 C5/2 D5/4'], ['And nev·er brought to mind', 'E5/4 C5/6 C5/2 E5/4 G5 A5/12'],
    ['Should old ac·quaint·ance be for·got', 'A5/4 G5/6 E5/2 E5/4 C5 D5/6 C5/2 D5/4'], ['*And days of auld lang syne', 'E5/4 C5/6 A4/2 A4/4 G4 C5/12']] },
  { pack: 'en', title: 'When the Saints', by: '美國黑人靈歌', bpm: 144, lines: [
    ['Oh when the saints', 'C5/4 E5 F5 G5/16'], ['Go march·ing in', 'C5/4 E5 F5 G5/16'], ['Oh when the saints go march·ing in', 'C5/4 E5 F5 G5/8 E5 C5 E5 D5/16'],
    ['*Lord I want to be in that num·ber', 'E5/4 E5 D5 C5/8 C5/4 E5/8 G5 G5/4 F5/12']] },
  { pack: 'en', title: 'My Bonnie', by: '蘇格蘭民謠', bpm: 144, lines: [
    ['My Bon·nie lies o·ver the o·cean', 'G4/4 E5/6 D5/2 C5/4 D5 C5 A4 G4 E4/12'], ['My Bon·nie lies o·ver the sea', 'G4/4 E5/6 D5/2 C5/4 C5 B4 C5 D5/16'],
    ['My Bon·nie lies o·ver the o·cean', 'G4/4 E5/6 D5/2 C5/4 D5 C5 A4 G4 E4/12'], ['Oh bring back my Bon·nie to me', 'G4/4 A4 D5 C5 B4 A4 B4 C5/16']] },
  { pack: 'en', title: 'Oh! Susanna', by: 'Stephen Foster', bpm: 132, lines: [
    ['I - come from Al·a·ba·ma', 'C5/2 D5 E5/4 G5 G5/6 A5/2 G5/4 E5'], ['With my ban·jo on my knee', 'C5/6 D5/2 E5/4 E5 D5 C5 D5/12'],
    ['Oh Su·san·na', 'F5/8 F5 A5/4 A5/8'], ['Oh don\'t you cry for me', 'A5/4 G5 G5 E5 C5 D5/12']] },
  { pack: 'en', title: 'Silent Night', by: 'John F. Young 譯詞', bpm: 112, lines: [
    ['Si··lent night', 'G4/6 A4/2 G4/4 E4/12'], ['Ho··ly night', 'G4/6 A4/2 G4/4 E4/12'], ['All is calm', 'D5/8 D5/4 B4/12'], ['All is bright', 'C5/8 C5/4 G4/12'],
    ['Sleep in hea·ven·ly peace', 'D5/8 D5/4 F5/6 D5/2 B4/4 C5/12']] }
]

// 古詩詞與唸謠：一句一段，旋律由 tune.js 編
const VERSES = `
zh|小老鼠|傳統唸謠|小老鼠 上燈臺 偷油吃 下不來
zh|城門城門雞蛋糕|傳統唸謠|城門城門雞蛋糕 三十六把刀 騎白馬 帶把刀 走進城門滑一跤
zh|搖到外婆橋|傳統唸謠|搖啊搖 搖到外婆橋 外婆叫我好寶寶
zh|三輪車|傳統唸謠|三輪車 跑得快 上面坐個老太太 要五毛 給一塊 你說奇怪不奇怪
zh|大頭大頭|傳統唸謠|大頭大頭 下雨不愁 人家有傘 我有大頭
zh|一二三四五|傳統唸謠|一二三四五 上山打老虎 老虎打不到 打到小松鼠
zh|排排坐|傳統唸謠|排排坐 吃果果 你一個 我一個
zh|月光光|傳統唸謠|月光光 秀才郎 騎白馬 過蓮塘
zh|小皮球|傳統唸謠|小皮球 香蕉油 滿地開花二十一
poem|靜夜思|李白|床前明月光 疑是地上霜 舉頭望明月 低頭思故鄉
poem|登鸛雀樓|王之渙|白日依山盡 黃河入海流 欲窮千里目 更上一層樓
poem|春曉|孟浩然|春眠不覺曉 處處聞啼鳥 夜來風雨聲 花落知多少
poem|相思|王維|紅豆生南國 春來發幾枝 願君多采擷 此物最相思
poem|江雪|柳宗元|千山鳥飛絕 萬徑人蹤滅 孤舟蓑笠翁 獨釣寒江雪
poem|憫農|李紳|鋤禾日當午 汗滴禾下土 誰知盤中飧 粒粒皆辛苦
poem|詠鵝|駱賓王|鵝鵝鵝 曲項向天歌 白毛浮綠水 紅掌撥清波
poem|遊子吟|孟郊|慈母手中線 遊子身上衣 臨行密密縫 意恐遲遲歸 誰言寸草心 報得三春暉
poem|楓橋夜泊|張繼|月落烏啼霜滿天 江楓漁火對愁眠 姑蘇城外寒山寺 夜半鐘聲到客船
poem|早發白帝城|李白|朝辭白帝彩雲間 千里江陵一日還 兩岸猿聲啼不住 輕舟已過萬重山
poem|清明|杜牧|清明時節雨紛紛 路上行人欲斷魂 借問酒家何處有 牧童遙指杏花村
poem|望廬山瀑布|李白|日照香爐生紫煙 遙看瀑布掛前川 飛流直下三千尺 疑是銀河落九天
poem|山行|杜牧|遠上寒山石徑斜 白雲生處有人家 停車坐愛楓林晚 霜葉紅於二月花
poem|出塞|王昌齡|秦時明月漢時關 萬里長征人未還 但使龍城飛將在 不教胡馬度陰山
poem|送孟浩然之廣陵|李白|故人西辭黃鶴樓 煙花三月下揚州 孤帆遠影碧山盡 唯見長江天際流
poem|涼州詞|王翰|葡萄美酒夜光杯 欲飲琵琶馬上催 醉臥沙場君莫笑 古來征戰幾人回
poem|回鄉偶書|賀知章|少小離家老大回 鄉音無改鬢毛衰 兒童相見不相識 笑問客從何處來
poem|九月九日憶山東兄弟|王維|獨在異鄉為異客 每逢佳節倍思親 遙知兄弟登高處 遍插茱萸少一人
poem|絕句|杜甫|兩個黃鸝鳴翠柳 一行白鷺上青天 窗含西嶺千秋雪 門泊東吳萬里船
poem|元日|王安石|爆竹聲中一歲除 春風送暖入屠蘇 千門萬戶曈曈日 總把新桃換舊符
poem|水調歌頭|蘇軾|明月幾時有 把酒問青天 不知天上宮闕 今夕是何年
poem|虞美人|李煜|春花秋月何時了 往事知多少 小樓昨夜又東風 故國不堪回首月明中
poem|滿江紅|岳飛|怒髮衝冠 憑欄處 瀟瀟雨歇 抬望眼 仰天長嘯 壯懷激烈
`.trim().split('\n').map((row, n) => {
  const [pack, title, by, text] = row.split('|')
  const lines = text.split(' ').map((l) => [...l])
  const tunes = composeTune(lines.map((l) => l.length), n + 3, { key: pack === 'zh' ? 67 : 62 })
  return { pack, title, by, bpm: pack === 'zh' ? 138 : 104, own: true, lines: lines.map((l, i) => ({ units: joinWords(l.join(' '), tunes[i]), total: tunes[i].total, quiz: true })) }
})

const build = (song) => ({
  ...song,
  own: false,
  lines: song.lines.map(([words, notes]) => {
    const tune = parseTune(notes)
    const skip = words[0] === '*'
    return { units: joinWords(skip ? words.slice(1) : words, tune), total: tune.total, quiz: !skip }
  })
})

export const SONGS = [...TUNES.map(build), ...VERSES]
export const lineText = (line, en) => line.units.map((u) => u.text).join(en ? ' ' : '')
export const inPack = (pack) => SONGS.filter((s) => pack === 'all' || s.pack === pack)
