// 道具圖示：以少量色塊畫成像素圖並加深色外框。正式素材到位後改用圖檔。
const ART = {
  bun: { pal: { w: '#fff8ea', c: '#f0d0b0', d: '#c08a78', r: '#e8605a' }, rows: ['.......cc.......', '.....wwccww.....', '...wwwcwwcwww...', '..wwwcwwwwcwww..', '.wwwwwwrrwwwwww.', '.wwwwwrrrrwwwwc.', 'wwwwwwwrrwwwwwcc', 'wwwwwwwwwwwwwccc', 'cwwwwwwwwwwwcccd', 'ccwwwwwwwwccccdd', '.cccccccccccddd.', '...dddddddddd...'] },
  chi: { pal: { k: '#c8842a', y: '#ffe27a', w: '#e8fcff', b: '#5fc8ff', d: '#2a6ae0', v: '#3a2ab0' }, rows: ['....kyyk....', '....kkkk....', '.....ww.....', '....wbbd....', '...wbbbbd...', '..wbbyybbd..', '.wwbyybbbdd.', '.wbbyyyybdd.', '.wbbbbyybdv.', '.bbbbyybbdv.', '..bbbybbdv..', '...ddddvv...'] },
  chili: { pal: { g: '#8fe04e', e: '#2f8a45', w: '#ffd8b0', r: '#ff4a2a', d: '#b01a3a' }, rows: ['..........ge.', '.........ge..', '......gggge..', '.....rggree..', '....wrrrrrd..', '...wrrrrrrd..', '...wrrrrrdd..', '..wrrrrrdd...', '..rrrrrrd....', '.rrrrrdd.....', 'rrrrdd.......', 'rddd.........'] }
}
export function createProps(kit, stage, z) {
  const out = {}
  for (const [name, { pal, rows }] of Object.entries(ART)) {
    const k = 2
    const w = rows[0].length * k + 2
    const h = rows.length * k + 2
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')
    const cells = rows.flatMap((r, j) => [...r].map((q, i) => [q, i * k + 1, j * k + 1])).filter(([q]) => q !== '.')
    x.fillStyle = '#120a24'
    for (const [, i, j] of cells) x.fillRect(i - 1, j - 1, k + 2, k + 2)
    for (const [q, i, j] of cells) { x.fillStyle = pal[q]; x.fillRect(i, j, k, k) }
    out[name] = kit.sprite({ map: stage.prepare(new stage.THREE.CanvasTexture(c)), normal: null, w, h, anims: {} }, { z }).show(false)
  }
  return out
}
