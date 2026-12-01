// ─────────────────────────────────────────────────────────────
// 가상 마을 레이아웃(villageLayout.js) → 게임에서 쓰는 형태로 정리
//  · 길: 가로·세로 선분 → 교차로·가게 진입점·출발점에서 나눠 길 그래프(nodes/edges) — map.js findPath
//  · 가게: 실제 출입문(entrance = door + entry.dx)에서 바로 아래 골목까지 진입로, 아바타는 문 바로 앞(front)에 도착
//  실제 위경도(stores.js lat/lng)는 여기서 쓰지 않음 — 게임 좌표와 실제 위치는 완전히 분리
// ─────────────────────────────────────────────────────────────
import { WORLD, ROADS, PLAZAS, START, SHOPS } from './villageLayout.js'

export const FRONT_DZ = 0.375 // 문 하단 → 아바타 발이 서는 자리 (칸, 남쪽으로 6도트 — 진입로 위 문 바로 앞)
const key = ([x, z]) => `${Math.round(x * 100) / 100},${Math.round(z * 100) / 100}`

// 선분 목록 (모두 가로 또는 세로)
function segments() {
  const out = []
  ROADS.forEach((r) => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1]
      if (a[0] !== b[0] && a[1] !== b[1]) console.warn('[village] 가로·세로가 아닌 길:', r.id, a, b)
      out.push({ road: r, a, b, h: a[1] === b[1], pts: [] })
    }
  })
  return out
}
const onSeg = (s, [x, z]) =>
  s.h ? Math.abs(z - s.a[1]) < 1e-6 && x >= Math.min(s.a[0], s.b[0]) - 1e-6 && x <= Math.max(s.a[0], s.b[0]) + 1e-6
      : Math.abs(x - s.a[0]) < 1e-6 && z >= Math.min(s.a[1], s.b[1]) - 1e-6 && z <= Math.max(s.a[1], s.b[1]) + 1e-6

export function buildVillage(stores) {
  const segs = segments()
  // 1) 교차로: 가로 선분 × 세로 선분이 만나는 점, 끝점이 다른 선분 위에 있는 점
  for (const s of segs) s.pts.push(s.a, s.b)
  for (const s of segs) for (const t of segs) {
    if (s === t) continue
    if (s.h && !t.h) {
      const p = [t.a[0], s.a[1]]
      if (onSeg(s, p) && onSeg(t, p)) { s.pts.push(p); t.pts.push(p) }
    }
    for (const e of [t.a, t.b]) if (onSeg(s, e)) s.pts.push(e)
  }
  const nodes = {}
  const names = {} // 좌표 키 → 노드 이름
  const nodeAt = (p, name) => {
    const k = key(p)
    if (!names[k]) { names[k] = name || 'v' + k; nodes[names[k]] = [p[0], p[1]] }
    return names[k]
  }

  // 2) 가게: 문에서 곧장 아래(남쪽)로 내려가 처음 만나는 가로 골목에 진입점
  stores.forEach((st) => {
    const L = SHOPS[st.id]
    if (!L) { console.warn('[village] 레이아웃에 없는 가게:', st.id); return }
    const [px, dz] = L.door
    const dx = px + (L.entry?.dx || 0) / 16 // 실제 출입문 가운데 (그림 기준점과 다를 수 있음)
    let best = null
    for (const s of segs) {
      if (!s.h) continue
      const z = s.a[1]
      if (z <= dz || !onSeg(s, [dx, z])) continue
      if (!best || z < best.z) best = { s, z }
    }
    if (!best) { console.warn('[village] 문 아래에 골목이 없음:', st.id); return }
    const attach = [dx, best.z] // Road Connection Point: 진입로가 골목과 만나는 곳
    best.s.pts.push(attach)
    st.door = [px, dz] // 그림 기준점
    st.entrance = [dx, dz] // Entrance Anchor: 실제 출입문 하단
    st.entry = L.entry || { style: 'direct' }
    st.front = [dx, dz + FRONT_DZ] // Arrival Point
    st.attach = attach
    st.lane = [dz, best.z - best.s.road.half] // 디딤판: 문 바닥선 → 골목 윗가장자리 (z 범위)
    st.building = [px, dz - 2.2] // 그림 대략 가운데 (종이 지도 핀 등)
    st.zone = L.zone
  })

  // 3) 출발점
  const startSeg = segs.find((s) => onSeg(s, START))
  if (startSeg) startSeg.pts.push(START)
  else console.warn('[village] 출발점이 길 위에 없음')

  // 4) 선분마다 점을 정렬해 이웃끼리 간선
  const attachName = {}
  stores.forEach((st) => st.attach && (attachName[key(st.attach)] = 'a_' + st.id))
  attachName[key(START)] = 'S'
  const edges = []
  const seen = new Set()
  for (const s of segs) {
    const ax = s.h ? 0 : 1
    const uniq = [...new Map(s.pts.map((p) => [key(p), p])).values()].sort((p, q) => p[ax] - q[ax])
    for (let i = 0; i < uniq.length - 1; i++) {
      const A = nodeAt(uniq[i], attachName[key(uniq[i])]), B = nodeAt(uniq[i + 1], attachName[key(uniq[i + 1])])
      const ek = A < B ? A + '|' + B : B + '|' + A
      if (A !== B && !seen.has(ek)) { seen.add(ek); edges.push([A, B]) }
    }
  }
  stores.forEach((st) => {
    if (!st.attach) return
    nodes['f_' + st.id] = st.front
    edges.push(['a_' + st.id, 'f_' + st.id])
  })

  // 길 (그리기·거리 계산용) — 이전 형식과 같게 {id, main, half, pts, len, cum}
  const streets = ROADS.map((r) => {
    const cum = [0]
    for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]))
    return { id: r.id, main: !!r.main, half: r.half, px: r.px, pts: r.pts, len: cum[cum.length - 1], cum }
  })

  return { nodes, edges, streets, plazas: PLAZAS, width: WORLD.w, height: WORLD.h }
}
