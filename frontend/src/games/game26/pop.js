// 流行歌歌單。只記歌名、歌手和 YouTube 官方影片的編號，由 YouTube 的播放器播放；這裡不放歌詞，也不存錄音。
// 新增歌曲時請用歌手或唱片公司頻道的影片，並確認影片允許嵌入。
// 最後一欄是停下來的秒數：要停在剛唱完一句、下一句的字幕還沒出現的時候，不然字幕會洩漏答案。
const LIST = `
bu7nU9Mhpyo|告白氣球|周杰倫|81.2
DYptgVvkVLQ|晴天|周杰倫|83.9
Bbp9ZaJD_eA|七里香|周杰倫|83
tffsErz0I2s|稻香|周杰倫|55.9
GtDRcXtDg-4|突然好想你|五月天|89.6
mtAc_bMYBsM|溫柔|五月天|111.1
pd3eV-SG23E|後來的我們|五月天|111.6
_o0oeyCtoFA|知足|五月天|85.2
R2s-H_crYkc|倔強|五月天|82.5
mGeiABBB5f8|泡沫|鄧紫棋|100.7
CFTZSSJyy7A|小幸運|田馥甄|78
LWV-f6dMN3Q|修煉愛情|林俊傑|87.5
G97_rOdHcnY|江南|林俊傑|86.5
1GA8z-Wliew|日不落|蔡依林|96.5
0EN3MnGEBXk|舞孃|蔡依林|89
Ew4VvF0DPMc|以後別做朋友|周興哲|73
wSBXfzgqHtE|你，好不好？|周興哲|91.8
8MG--WuNW1Y|如果可以|韋禮安|101.6
x3bDhtuC5yk|浪子回頭|茄子蛋|104.5
3Y0Ut5ozaKs|浪流連|茄子蛋|105.8
6D79CYTxvOM|愛人錯過|告五人|130.9
4iRupuNet3Q|想見你想見你想見你|八三夭|80.8
nDchQNPuA0k|勇氣|梁靜茹|89.4
t0igPuDjYUE|後來|劉若英|95.8
m78lJuzftcc|刻在我心底的名字|盧廣仲|115.5
JM9rx_hN1Ko|十年|陳奕迅|62
in8NNzwFa-s|小情歌|蘇打綠|93.2
gr5fNKK2FaA|Super Star|S.H.E|71.7
gPpZJlE0Ca8|挪威的森林|伍佰|100.4
Dnj5Tcpev0Q|年少有為|李榮浩|90
qnDlH_S4Fak|王妃|蕭敬騰|80.4
`
export const POP = LIST.trim().split('\n').map((row) => { const [id, title, by, stop] = row.split('|'); return { id, title, by, stop: Number(stop) } })

// 從玩家貼上的文字找出 YouTube 影片編號
export function videoIds(text) {
  const found = String(text).matchAll(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/g)
  return [...new Set([...found].map((m) => m[1]))]
}
