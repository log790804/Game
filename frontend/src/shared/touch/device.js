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

// iPhone 會忽略 viewport 的禁止縮放。連點或兩指同時按到沒擋住的地方，整頁就會放大，
// 而遊戲畫面又擋住了縮回去的手勢，所以縮放手勢要全部擋掉
export const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.02

export function lockZoom() {
  const stop = (e) => { if (e.cancelable && !isZoomed()) e.preventDefault() }
  const active = { passive: false }
  document.documentElement.classList.add('touch')
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(type, stop, active)
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e) }, active)

  // 萬一還是放大了：先重寫 viewport 讓瀏覽器自己縮回原本大小，同時放行縮放手勢，玩家也能自己縮回來
  const meta = document.querySelector('meta[name=viewport]')
  const base = meta.content
  let timer = 0
  window.visualViewport?.addEventListener('resize', () => {
    clearTimeout(timer)
    document.documentElement.classList.toggle('zoomed', isZoomed())
    if (!isZoomed()) return
    timer = setTimeout(() => {
      meta.content = `${base}, minimum-scale=1, maximum-scale=1`
      setTimeout(() => { meta.content = base }, 300)
    }, 200)
  })
}
