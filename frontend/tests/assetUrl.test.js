import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assetVersions } from '../scripts/asset-versions.mjs'
import { assetUrl } from '../src/utils/assetUrl.js'

test('換圖後只有那個資料夾的網址會變', () => {
  const root = mkdtempSync(join(tmpdir(), 'assets-'))
  try {
    for (const d of ['G01', 'G20']) { mkdirSync(join(root, d, 'pixel'), { recursive: true }); writeFileSync(join(root, d, 'pixel', 'a.png'), 'old') }
    const before = assetVersions(root)
    assert.deepEqual(assetVersions(root), before)
    writeFileSync(join(root, 'G20', 'pixel', 'a.png'), 'new')
    const after = assetVersions(root)
    assert.equal(after.G01, before.G01)
    assert.notEqual(after.G20, before.G20)
    assert.equal(assetUrl('/assets/G20/pixel/a.png', after), `/assets/G20/pixel/a.png?v=${after.G20}`)
    assert.equal(assetUrl('/vendor/three/three.module.js', after), '/vendor/three/three.module.js')
  } finally { rmSync(root, { recursive: true }) }
})
