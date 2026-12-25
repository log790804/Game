"""python tools/build_idioms.py <資料夾> <輸出 idioms.js>：產生成語接龍炸彈（game27）的成語表。

資料夾要先放這些檔案（都是 MIT 授權）：
  thu.txt      https://raw.githubusercontent.com/thunlp/THUOCL/master/data/THUOCL_chengyu.txt（成語清單）
  mc_map.txt   https://raw.githubusercontent.com/openvanilla/McBopomofo/master/Source/Data/BPMFMappings.txt（台灣用詞）
  mc_occ.txt   https://raw.githubusercontent.com/openvanilla/McBopomofo/master/Source/Data/phrase.occ（台灣常用度）
  xinhua.json  https://raw.githubusercontent.com/pwxcoo/chinese-xinhua/master/data/idiom.json（只用來排除「其實也算對」的寫法）
需要 pip install opencc-python-reimplemented（簡轉繁）。
只收「成語清單」和「台灣用詞」都有的詞；錯字版由下方容易混淆的字組產生，改完若剛好是另一個詞就不用。
"""
import json, random, sys
from pathlib import Path
from opencc import OpenCC

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
# 不像成語，或不適合放進派對遊戲
DROP = set('同軸電纜 共商國是 一則以喜 三寸金蓮 十字路口 十二萬分 又紅又專 牛之一毛 大地春回 姦淫擄掠 逼良為娼 男盜女娼 擁政愛民 政教合一 破除迷信 精神百倍 黃金時代 百年難遇 公平交易 公平合理 百事可樂 暴漲暴跌 連鎖反應 重建家園 科班出身 東西南北 陷入僵局 既得利益 既成事實 證據確鑿 震撼人心 振奮人心 閒雜人等 戒急用忍 白色恐怖 殘缺不全 極樂世界 近親繁殖 原來如此 自我表現 神經錯亂 小戶人家 殺人放火'.split())
# 音近的字、形近的字。通用字（反覆／反復、委曲／委屈……）不能放，免得把也算對的寫法當成錯字
GROUPS = '''像象向相 在再 已以 心新欣辛 名明鳴 竟競境 即既 燥躁 拔跋撥 辨辯辦 幣弊蔽 至致置制 事勢世式 力利立厲 意義異億 聲升生 成乘承誠程 情晴清青 氣汽器 其奇棋旗期 實食時石拾 步部 功工公攻 言顏嚴 元源緣 形型刑 知之 枝支隻 有友 人仁任 風鋒蜂豐峰 天添 地帝第 常長嘗 道到倒 見間建劍 手守首 金斤今津 薪心 目木幕 龍籠隆 與雨語 火夥 話化劃 思絲私司 志智 和合何河 同童銅 方芳 德得 理里禮 固故顧 骨鼓古 進近盡 飛非菲 千牽遷 應映硬 歷厲 決絕覺 易異 必畢閉避 腹複 恐孔 慌荒謊 慕募暮墓 迫破魄 聞文紋 獨毒讀 密蜜 連廉簾 偉委尾 為圍維違 貫慣灌 歸規 戰站 爭征 計記 急極及 陽羊洋 楊揚 罪最醉 傷商 視試 始使史 士試 識勢 息惜席習 細系戲 喜洗 小曉 笑效校 玉欲遇喻譽 園員圓 願怨院 月越躍悅 重眾 中忠終鐘衷 珠株 住注柱駐 逐竹燭 資姿滋 字自 子紫 而兒 耳爾 凡繁煩 反返 犯飯範泛 分紛氛 夫膚敷 服福伏浮 斧府腐 負付富赴附 甘肝 敢感趕 歌割 革格隔閣 各個 供恭宮 瓜刮 貴桂跪 寒含涵 汗旱漢憾 後候厚 胡湖壺糊 戶護互 還環 患換幻喚 黃皇惶煌 灰輝揮恢 悔毀 會惠匯慧 禍惑獲貨或 機雞激基 績寂際寄 家佳加嘉 假甲 堅兼尖肩艱 減剪簡檢 將江僵疆 交郊嬌驕 角腳攪 接階街皆 結劫傑 解姐 界借戒 經精驚睛 景井警 靜敬淨鏡 久九酒 舊救就 居拘 舉矩 具俱懼據距拒聚 軍君均 刻克客 快塊 勞牢 累淚類 離梨籬 良涼梁糧 林淋臨鄰 靈零玲凌鈴 流留 路露鹿錄 淪輪 茫忙盲 毛矛 冒貌 眉梅枚 妙廟 末莫沫墨漠 難南男 疲皮 偏篇 平憑瓶屏萍 妻欺期 起啟 前錢潛 強牆 輕青清傾 求球 驅趨區 去趣 權全泉拳 然燃 容融榮溶 殺沙 善擅 設射涉 深身伸申 盛勝聖 施失師詩 受壽授 書殊疏輸 樹術束述 速塑訴素宿 歲碎 貪攤 談潭壇 堂糖塘 提題啼 投頭 徒途圖屠 土吐 完玩丸頑 望忘旺妄 危微威 味位未畏胃 屋烏污 五午武舞 物務悟霧誤 先鮮仙 險顯 現縣線限獻 香鄉箱 想響享 消宵霄 斜邪協鞋 星興腥 性幸姓 雄熊 胸兇 修羞 秀袖 虛須需 序續緒 玄懸旋 尋循 牙芽 沿研 眼演 驗豔厭 養仰癢 搖遙謠 藥耀要 夜業葉 依醫衣 遺疑宜移儀 因音陰 引隱飲 英鷹嬰 營迎贏蠅 勇永泳 油游由猶 又右幼 魚愚餘漁娛 責擇澤則 章張 丈仗帳障 照兆罩 折哲 真針珍 陣鎮 正政症證 直值職植執 止指紙旨 周舟州洲 諸珠 專磚 壯撞狀 捉桌 足卒族 待代帶 暴爆報抱 班斑搬般 川穿 徒途 往枉 璧壁 墮惰 蓬篷 殘慚 末未 己已 土士 天夭 千干 日曰 人入 大太犬 刀刁 免兔 鳥烏 析折 辛幸 侯候 貪貧 徽微 拆折 撒撤 崇祟 茶荼 炙灸 薄簿 狼狠 矢失 戍戌 冶治 肓盲 汨汩 辜幸 刺剌 梁粱 蓋盍 遣遺 徙徒 卷券 掠涼 裸稞 宵霄 陷餡 鞭便 籠寵'''.split()

LIMIT = 4
near = {}
for g in GROUPS:
    for c in g:
        near.setdefault(c, [])
        near[c] += [x for x in g if x != c and x not in near[c]]

tw, twp = OpenCC('s2tw'), OpenCC('s2twp')
lines = lambda n: [l.split() for l in (SRC / n).read_text(encoding='utf8').splitlines() if l.strip()]
words = {l[0] for l in lines('mc_map.txt') if len(l) > 1}
occ = {l[0]: int(l[1]) for l in lines('mc_occ.txt') if len(l) == 2 and l[1].isdigit()}
source = [l[0] for l in lines('thu.txt')]
real = set(words)
for w in source + [x['word'] for x in json.loads((SRC / 'xinhua.json').read_text(encoding='utf8'))]:
    real |= {w, tw.convert(w), twp.convert(w)}

packs = {0: {}, 1: {}}
for w in source:
    if len(w) != 4:
        continue
    t = next((x for x in (tw.convert(w), twp.convert(w)) if x in words), None)
    if not t or t in DROP or occ.get(t, 0) < 1:
        continue
    rnd = random.Random(t)
    typos = [f'{i}{x}' for i in (1, 2, 3) for x in near.get(t[i], []) if t[:i] + x + t[i + 1:] not in real]
    rnd.shuffle(typos)
    packs[0 if occ[t] >= 3 else 1][t] = ''.join(typos[:LIMIT])

rows = [' '.join(f'{w}{t}' for w, t in sorted(p.items())) for p in packs.values()]
OUT.write_text(f'''// 由 tools/build_idioms.py 產生，不要手改。每筆是「成語＋錯字」，錯字為「第幾個字（0 起算）＋寫錯的字」。
// 成語清單取自 THUOCL（MIT，Copyright (c) 2018 THUNLP），台灣用字與常用度取自 McBopomofo（MIT，Copyright (c) 2011-2026 Mengjuei Hsieh et al.）。
// 授權全文見 public/licenses/game27-idioms.txt。
export const COMMON = '{rows[0]}'
export const RARE = '{rows[1]}'
''', encoding='utf8')
n = [len(p) for p in packs.values()]
print('常見', n[0], '少見', n[1], '有錯字版', sum(1 for p in packs.values() for t in p.values() if t))
