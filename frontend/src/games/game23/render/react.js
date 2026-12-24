// 嫌疑人的情緒動作：平常、被盯上、被指認、清白、被捕
const STILL = { face: 'a', dx: 0, dy: 0, tilt: 0, nod: 0 }
export function reactOf(mood, t, i) {
  const wave = Math.sin(t * 2.2 + i * 1.7)
  switch (mood) {
    // 被游標看著時，有人得意、有人緊張；只是性格，和是不是兇手無關
    case 'eyed': return { ...STILL, face: i % 3 ? 'd' : 'c', nod: wave > 0 ? 1 : 0 }
    case 'held': return { ...STILL, face: 'c', dx: Math.round(Math.sin(t * 46)) }
    case 'accused': return { ...STILL, face: 'c', dx: Math.round(Math.sin(t * 60) * 1.4), nod: Math.sin(t * 30) > 0 ? 1 : 0 }
    case 'happy': return { ...STILL, face: 'b', dy: Math.round(Math.abs(Math.sin(t * 7)) * 7) }
    case 'jailed': return { ...STILL, face: 'c', dx: Math.round(Math.sin(t * 14)), tilt: Math.sin(t * 7) * 0.02 }
    case 'sly': return { ...STILL, face: 'd', dy: Math.round(Math.abs(Math.sin(t * 9)) * 3) }
    default: return { ...STILL, nod: 0 }
  }
}
