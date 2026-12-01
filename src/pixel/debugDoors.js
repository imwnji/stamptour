// 개발용 진입로 검증 표시 (?debug=doors, 개발 서버에서만 — 배포 화면엔 그리지 않음)
//  · 이동 가능 영역(포장 + 디딤돌) 옅은 파랑 · 가게 그림 영역 노란 테두리
//  · Entrance Anchor(실제 출입문 하단) 빨강 · Road Connection Point(골목 진입점) 파랑 · Arrival Point(아바타 발) 초록
//  · 지금 걷는 경로(findPath 결과) 분홍 꺾은선
import { X, Y } from './world.js'

export function makeDoorDebug(world) {
  const geo = world.ground.geo
  if (!geo) return null
  const W = world.ground.width, H = world.ground.height
  const tint = document.createElement('canvas')
  tint.width = W; tint.height = H
  const g = tint.getContext('2d'), img = g.createImageData(W, H), px = new Uint32Array(img.data.buffer)
  for (let i = 0; i < W * H; i++) if (geo.road[i] || geo.stone[i]) px[i] = 0x404a90e0 // ABGR: 옅은 파랑
  g.putImageData(img, 0, 0)

  return (ctx, ox, oy, s, walk) => {
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(tint, -ox * s, -oy * s, W * s, H * s)
    const dot = (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round((x - ox) * s - s * 1.5), Math.round((y - oy) * s - s * 1.5), s * 3, s * 3) }
    ctx.lineWidth = Math.max(1, s / 2)
    for (const o of world.buildings) {
      const st = o.store
      ctx.strokeStyle = 'rgba(240,190,0,.9)'
      ctx.strokeRect((o.x - o.spr.ax - ox) * s, (o.y - o.spr.ay - oy) * s, o.spr.w * s, o.spr.h * s)
      dot(X(st.entrance[0]), Y(st.entrance[1]), '#e0302a')
      dot(X(st.attach[0]), Y(st.attach[1]), '#2a6ee0')
      dot(X(st.front[0]), Y(st.front[1]), '#1aa050')
    }
    if (walk?.pts) {
      ctx.strokeStyle = '#e040c0'
      ctx.beginPath()
      walk.pts.forEach(([x, y], k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, (x - ox) * s, (y - oy) * s))
      ctx.stroke()
    }
  }
}
