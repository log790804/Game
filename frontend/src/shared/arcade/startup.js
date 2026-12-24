// 畫面啟動失敗時，分辨真正的原因並給出能照做的說明。
// 瀏覽器回報的原文留在 detail，方便回報問題時查對。

// 顯示卡重設後，Chromium 會停用這個網站的 3D 功能約 2 分鐘；只有按 F5 或重新整理鈕會提早解除，
// 用程式重新載入不算。所以失敗後每隔一段時間自己再試，總時間要超過 2 分鐘。
export const QUICK_WAITS = [600, 1800]
export const SLOW_WAIT = 20000
export const SLOW_TRIES = 8

export const LOST = '顯示卡中斷了畫面（WebGL context lost）'

export function explain(err, reported = '') {
  const message = String(err?.message ?? err ?? '')
  const detail = [message, reported].filter(Boolean).join('｜')
  if (/blocked|context lost|context loss/i.test(detail)) {
    return {
      kind: 'blocked', title: '3D 畫面暫時中斷', detail,
      text: '顯示卡剛才重設過，瀏覽器會先停用 3D 功能約 2 分鐘。留在這一頁會自動重試；想快一點，請按鍵盤的 F5。',
      steps: []
    }
  }
  if (/creating WebGL|WebGL/i.test(detail)) {
    return {
      kind: 'webgl', title: '瀏覽器沒有提供 3D 功能', detail,
      text: '留在這一頁會自動重試。如果一直沒有好，請依序試試：',
      steps: [
        '按鍵盤的 F5 重新整理。',
        '關掉所有瀏覽器視窗，再重新打開。',
        '到瀏覽器的「設定」，在「系統」裡開啟「圖形加速」（也叫硬體加速），再重新啟動瀏覽器。',
        '更新顯示卡驅動程式，再重新開機。'
      ]
    }
  }
  if (/圖片載入失敗|dynamically imported module|importing a module|Failed to fetch|NetworkError/i.test(detail)) {
    return { kind: 'network', title: '遊戲檔案沒有下載完成', detail, text: '請確認網路連線。留在這一頁會自動重試，也可以重新整理頁面。', steps: [] }
  }
  return { kind: 'code', title: '遊戲啟動時發生錯誤', detail, text: '請重新整理頁面。如果還是一樣，請把下面的訊息截圖回報。', steps: [] }
}
