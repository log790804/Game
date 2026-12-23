// 暫代場景：素色背景與地面格線，讓人看得出距離與場邊。新畫風定案後整個檔案換掉。
import { RULES } from '../sim.js'

export function createArena(paint, scene) {
  const { THREE } = paint
  const back = paint.layer(16, 512, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, '#191b2c'); g.addColorStop(0.62, '#3a3f5e'); g.addColorStop(1, '#5a5f80')
    x.fillStyle = g
    x.fillRect(0, 0, 16, 512)
  }, { ox: 0, oy: 0, order: 0, res: 1 })
  back.geometry = new THREE.PlaneGeometry(60, 30)
  scene.add(back)
  const edge = (RULES.wall + 26) / 62
  scene.add(paint.layer(3000, 900, (x) => {
    x.fillStyle = '#7b7f9c'; x.fillRect(-1500, -50, 3000, 110)
    x.fillStyle = '#2a2c40'; x.fillRect(-1500, 60, 3000, 800)
    x.strokeStyle = 'rgba(25,27,44,.35)'; x.lineWidth = 3
    x.beginPath()
    for (let i = -14; i <= 14; i += 1) { x.moveTo(i * 100, -50); x.lineTo(i * 112, 60) }
    x.moveTo(-1500, 5); x.lineTo(1500, 5); x.stroke()
    x.strokeStyle = '#ffd257'; x.lineWidth = 7
    x.beginPath(); for (const s of [-1, 1]) { x.moveTo(s * edge * 100, -50); x.lineTo(s * edge * 111, 60) } x.stroke()
  }, { oy: 50, unit: 100, order: 50, res: 1 }))
  return {
    cheer() {},
    update(dt, camX) { back.position.set(camX, 4, 0) }
  }
}
