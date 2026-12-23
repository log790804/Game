import { assetUrl } from '@/utils/assetUrl'

// 用完整網址載入 repo 內既有的 Three.js，不需新增套件
export async function loadThree() {
  const url = new URL(assetUrl('/vendor/three/three.module.js'), document.baseURI).href
  return import(/* @vite-ignore */ url)
}
