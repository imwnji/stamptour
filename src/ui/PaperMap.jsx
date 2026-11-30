// 마을 지도 — 게임 속 가상 마을을 한눈에 보고, 누르면 그 가게 앞으로 바로 이동
//  왼쪽: 도트로 그린 작은 마을 지도(길·광장·나무 군집) + 번호 핀, 오른쪽: 같은 번호의 목록 (매장 번호 = stores.js 순서)
//  실제 위치가 아님 — 실제 길안내는 매장 카드의 네이버지도 링크
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from '../store.js'
import { STORES, TYPE_LABEL } from '../data/stores.js'
import { STREETS, PLAZAS, NODES, START_NODE } from '../data/map.js'
import { TREES, PONDS } from '../data/villageLayout.js'
import { C } from '../pixel/colors.js'

const LIST = STORES

// 지도에 그릴 범위 (길·광장·가게 + 여백)
const BOUNDS = (() => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  const grow = ([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
  STREETS.forEach((s) => s.pts.forEach(grow))
  PLAZAS.forEach((p) => { grow([p.rect[0], p.rect[1]]); grow([p.rect[2], p.rect[3]]) })
  STORES.forEach((s) => s.door && grow([s.door[0], s.door[1] - 4]))
  const m = 3
  return { x0: x0 - m, z0: z0 - m, w: x1 - x0 + m * 2, h: z1 - z0 + m * 2 }
})()

// 지도 도트 하나 = 화면 PIX px. 길·광장은 사각형, 나무 군집은 작은 소나무 점
function drawMap(cv, k) {
  const c = cv.getContext('2d')
  c.clearRect(0, 0, cv.width, cv.height)
  const P = (x, z) => [Math.round((x - BOUNDS.x0) * k), Math.round((z - BOUNDS.z0) * k)]
  const box = (x0, z0, x1, z1, col, pad = 0) => {
    const [a, b] = P(x0, z0), [e, f] = P(x1, z1)
    c.fillStyle = col
    c.fillRect(a - pad, b - pad, Math.max(1, e - a) + pad * 2, Math.max(1, f - b) + pad * 2)
  }
  const roads = []
  STREETS.forEach((s) => { for (let i = 0; i < s.pts.length - 1; i++) { const a = s.pts[i], b = s.pts[i + 1]; roads.push([Math.min(a[0], b[0]) - s.half, Math.min(a[1], b[1]) - s.half, Math.max(a[0], b[0]) + s.half, Math.max(a[1], b[1]) + s.half]) } })
  PLAZAS.forEach((p) => roads.push(p.rect))
  roads.forEach((r) => box(...r, C.pathDeep, 1))
  roads.forEach((r) => box(...r, C.path))
  // 얼음 연못
  PONDS.forEach(([x, z, rx, rz]) => box(x - rx, z - rz, x + rx, z + rz, C.skyLight))
  // 나무 군집
  TREES.forEach(([x, z, n]) => {
    for (let i = 0; i < Math.min(n, 3); i++) {
      const [px, py] = P(x + (i - 1) * 1.1, z - (i % 2) * 0.9)
      c.fillStyle = C.pine; c.fillRect(px, py - 2, 1, 1); c.fillRect(px - 1, py - 1, 3, 1)
      c.fillStyle = C.pineDark; c.fillRect(px - 1, py, 3, 1)
    }
  })
  // 광장 트리
  const xm = PLAZAS.find((p) => p.id === 'christmas')
  if (xm) {
    const [qx, qy] = P((xm.rect[0] + xm.rect[2]) / 2, (xm.rect[1] + xm.rect[3]) / 2)
    c.fillStyle = C.pine; c.fillRect(qx - 1, qy - 1, 3, 3); c.fillStyle = C.glow; c.fillRect(qx, qy - 2, 1, 1)
  }
}

export default function PaperMap() {
  const stamps = useApp((s) => s.stamps)
  const avatarNode = useApp((s) => s.avatarNode)
  const close = useApp((s) => s.closePaperMap)
  const go = useApp((s) => s.goToStore)
  const body = useRef()
  const cv = useRef()
  const [size, setSize] = useState(null)
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    // 열릴 때 커지는 애니메이션(transform) 영향 없는 실제 레이아웃 폭으로 잼
    const bw = body.current.clientWidth
    const maxH = Math.min(window.innerHeight * 0.66, 560)
    const w = Math.min(bw * 0.56, (maxH * BOUNDS.w) / BOUNDS.h)
    setSize({ w, h: (w * BOUNDS.h) / BOUNDS.w, k: w / BOUNDS.w })
  }, [])
  useEffect(() => {
    if (!size) return
    const PIX = 2 // 지도 도트 하나 = 화면 2px
    cv.current.width = Math.round(size.w / PIX)
    cv.current.height = Math.round(size.h / PIX)
    drawMap(cv.current, size.k / PIX)
  }, [size])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const at = (x, z) => ({ left: (x - BOUNDS.x0) * size.k, top: (z - BOUNDS.z0) * size.k })
  const me = NODES[avatarNode] || NODES[START_NODE]
  const start = NODES[START_NODE]

  return (
    <div className="pm-dim" onClick={close}>
      <div className="pm-card paper" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="서촌 겨울 마을 지도">
        <span className="tape tape-blue pm-tape" />
        <button className="x" onClick={close} aria-label="지도 닫기">✕</button>
        <div className="pm-head">
          <h2>서촌 겨울 마을 지도</h2>
          <p className="hand">가게를 누르면 바로 그 앞으로 데려다줄게요</p>
          <p className="pm-note">그림으로 만든 마을이라 실제 위치와 달라요 · 실제 길은 가게 카드의 네이버지도로</p>
        </div>
        <div className="pm-body" ref={body}>
          <div className="pm-map" style={size ? { width: size.w, height: size.h } : { height: 300 }}>
            <canvas ref={cv} />
            {size && (
              <>
                <span className="pm-compass">N↑</span>
                <span className="pm-start hand" style={at(start[0] - 3.4, start[1])}>출발</span>
                <span className="pm-me" style={at(me[0], me[1])} aria-label="지금 위치"><i />나</span>
                {LIST.map((s, i) => (
                  <button
                    key={s.id}
                    className={'pm-pin' + (stamps[s.id] ? ' done' : '') + (hover === s.id ? ' hot' : '')}
                    style={{ ...at(s.building[0], s.building[1]), background: s.color }}
                    onClick={() => go(s.id)}
                    onPointerEnter={() => setHover(s.id)}
                    onPointerLeave={() => setHover(null)}
                    aria-label={`${i + 1}. ${s.name}으로 이동`}
                  >
                    {i + 1}
                  </button>
                ))}
              </>
            )}
          </div>
          <ol className="pm-list" style={size ? { maxHeight: size.h } : undefined}>
            {LIST.map((s, i) => (
              <li key={s.id}>
                <button
                  className={hover === s.id ? 'hot' : ''}
                  onClick={() => go(s.id)}
                  onPointerEnter={() => setHover(s.id)}
                  onPointerLeave={() => setHover(null)}
                >
                  <span className="num" style={{ background: s.color }}>{i + 1}</span>
                  <span className="nm">
                    <b>{s.name}</b>
                    <small>{s.category || TYPE_LABEL[s.type]}{stamps[s.id] ? ' · 도장 완료' : ''}</small>
                  </span>
                  {stamps[s.id] && <span className="ok">✓</span>}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}
