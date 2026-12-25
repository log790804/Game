// 流行歌歌單。只記歌名、歌手和 YouTube 官方影片的編號，由 YouTube 的播放器播放；這裡不放歌詞，也不存錄音。
// 新增歌曲時請用歌手或唱片公司頻道的影片，並確認影片允許嵌入。
const LIST = `
bu7nU9Mhpyo|告白氣球|周杰倫
DYptgVvkVLQ|晴天|周杰倫
Bbp9ZaJD_eA|七里香|周杰倫
tffsErz0I2s|稻香|周杰倫
GtDRcXtDg-4|突然好想你|五月天
mtAc_bMYBsM|溫柔|五月天
pd3eV-SG23E|後來的我們|五月天
_o0oeyCtoFA|知足|五月天
R2s-H_crYkc|倔強|五月天
mGeiABBB5f8|泡沫|鄧紫棋
CFTZSSJyy7A|小幸運|田馥甄
LWV-f6dMN3Q|修煉愛情|林俊傑
G97_rOdHcnY|江南|林俊傑
1GA8z-Wliew|日不落|蔡依林
0EN3MnGEBXk|舞孃|蔡依林
Ew4VvF0DPMc|以後別做朋友|周興哲
wSBXfzgqHtE|你，好不好？|周興哲
8MG--WuNW1Y|如果可以|韋禮安
x3bDhtuC5yk|浪子回頭|茄子蛋
3Y0Ut5ozaKs|浪流連|茄子蛋
6D79CYTxvOM|愛人錯過|告五人
4iRupuNet3Q|想見你想見你想見你|八三夭
nDchQNPuA0k|勇氣|梁靜茹
t0igPuDjYUE|後來|劉若英
m78lJuzftcc|刻在我心底的名字|盧廣仲
JM9rx_hN1Ko|十年|陳奕迅
in8NNzwFa-s|小情歌|蘇打綠
gr5fNKK2FaA|Super Star|S.H.E
gPpZJlE0Ca8|挪威的森林|伍佰
Dnj5Tcpev0Q|年少有為|李榮浩
qnDlH_S4Fak|王妃|蕭敬騰
`
export const POP = LIST.trim().split('\n').map((row) => { const [id, title, by] = row.split('|'); return { id, title, by } })

// 從玩家貼上的文字找出 YouTube 影片編號
export function videoIds(text) {
  const found = String(text).matchAll(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/g)
  return [...new Set([...found].map((m) => m[1]))]
}
