import { assetUrl } from '@/utils/assetUrl'

// 建立畫面時要求哪一顆顯示卡。預設用效能較好的；啟動失敗後重試時改由瀏覽器自己選
export const gpu = { power: 'high-performance' }

// 用完整網址載入 repo 內既有的 Three.js，不需新增套件。
// 有的瀏覽器會記住下載失敗的結果，所以失敗後換一個網址再抓
let fails = 0
export async function loadThree() {
  const url = new URL(assetUrl('/vendor/three/three.module.js'), document.baseURI)
  if (fails) url.searchParams.set('retry', fails)
  try {
    return await import(/* @vite-ignore */ url.href)
  } catch (err) {
    fails += 1
    throw err
  }
}
