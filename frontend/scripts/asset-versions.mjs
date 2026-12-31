// 每個素材資料夾（G01、G20、HOME…）的內容版本。只有內容變過的資料夾會換版本，其他遊戲的圖不必重新下載。
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export function assetVersions(root) {
  const out = {}
  for (const dir of readdirSync(root, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue
    const hash = createHash('sha256')
    const files = readdirSync(join(root, dir.name), { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
      .map((f) => join(f.parentPath ?? f.path, f.name)).sort()
    for (const f of files) hash.update(f.slice(root.length)).update(readFileSync(f))
    out[dir.name] = hash.digest('hex').slice(0, 8)
  }
  return out
}
