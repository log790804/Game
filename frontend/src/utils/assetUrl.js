// 素材網址帶上內容版本（建置時由 vite.config.js 依資料夾內容算出）。
// 圖檔名稱固定，瀏覽器會沿用舊圖一段時間；換圖後版本不同，就不會拿舊圖配新的切格資料。
const VERSIONS = typeof __ASSET_VERSIONS__ === 'undefined' ? {} : __ASSET_VERSIONS__

export function assetUrl(path, versions = VERSIONS) {
  const base = import.meta.env?.BASE_URL ?? '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path
  const version = versions[normalizedPath.match(/^assets\/([^/]+)\//)?.[1]]

  return `${normalizedBase}${normalizedPath}${version ? `?v=${version}` : ''}`
}
