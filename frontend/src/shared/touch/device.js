// 判斷是不是用手指操作的裝置（手機、平板）。有滑鼠或觸控板的電腦一律走原本的版本。
// 電腦上要預覽手機版：網址加 ?mobile=1；要還原加 ?mobile=0。
const KEY = 'arcade.mobile'

function detect() {
  if (typeof window === 'undefined') return false
  let forced = new URLSearchParams(window.location.search).get('mobile')
  try {
    if (forced !== null) sessionStorage.setItem(KEY, forced)
    else forced = sessionStorage.getItem(KEY)
  } catch { /* 無法存取時只看網址 */ }
  if (forced === '1' || forced === '0') return forced === '1'
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches
}

export const isTouch = detect()

// 手機上沒有鍵盤與滑鼠，跳過只講鍵盤操作的訣竅
export const touchTips = (tips) => tips.filter((t) => !/鍵盤|滑鼠|方向鍵|Esc|上方可以換/.test(t))

// iPhone 的瀏覽器不能進全螢幕，但加到主畫面後會用全螢幕開啟。嵌在別的網頁裡或已經從主畫面開啟時不用提示
export const canInstallHint = isTouch && /iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone && window.top === window

// 進全螢幕並鎖成橫放。iPhone 的瀏覽器不支援，會直接略過，改由畫面提示玩家轉手機。
export async function goLandscape(el) {
  try {
    if (!document.fullscreenElement) await el.requestFullscreen?.({ navigationUI: 'hide' })
  } catch { /* 進不了全螢幕，仍試著鎖方向 */ }
  try {
    await window.screen.orientation?.lock?.('landscape')
  } catch { /* 不支援就維持原狀 */ }
}
