import { assetUrl } from '@/utils/assetUrl'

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
