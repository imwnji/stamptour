// 길 그래프 — 아바타는 이 노드/간선을 따라 걷는다. (layout.js 가 villageLayout.js 로부터 생성)
// 좌표계: x(서 -, 동 +), z(북 -, 남 +), 1칸 = 16px. 가상 마을 좌표 (실제 위경도와 무관)
// 노드: S = 출발점, v… = 교차로·길 끝, a_매장 = 골목 위 진입점, f_매장 = 가게 문 앞
import { LAYOUT } from './stores.js'

export const MAP_W = LAYOUT.width
export const MAP_H = LAYOUT.height
export const STREETS = LAYOUT.streets
export const PLAZAS = LAYOUT.plazas
export const NODES = LAYOUT.nodes
export const EDGES = LAYOUT.edges
export const START_NODE = 'S'

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

const ADJ = {}
EDGES.forEach(([a, b]) => {
  ;(ADJ[a] ||= []).push(b)
  ;(ADJ[b] ||= []).push(a)
})

// 다익스트라 최단 경로 → 좌표 배열
export function findPath(from, to) {
  if (from === to) return [NODES[from]]
  const d = { [from]: 0 }
  const prev = {}
  const q = new Set(Object.keys(NODES))
  while (q.size) {
    let u = null
    for (const n of q) if (d[n] !== undefined && (u === null || d[n] < d[u])) u = n
    if (u === null) break
    q.delete(u)
    if (u === to) break
    for (const v of ADJ[u] || []) {
      const alt = d[u] + dist(NODES[u], NODES[v])
      if (d[v] === undefined || alt < d[v]) {
        d[v] = alt
        prev[v] = u
      }
    }
  }
  const path = []
  let c = to
  while (c) {
    path.unshift(NODES[c])
    c = prev[c]
  }
  return path
}

// 점 → 가장 가까운 길·광장 가장자리까지 거리 (음수 = 길 위). 나무·소품이 길을 덮지 않게 검사할 때
export function distToStreets(x, z) {
  let best = Infinity
  for (const s of STREETS) {
    for (let i = 0; i < s.pts.length - 1; i++) {
      const a = s.pts[i], b = s.pts[i + 1]
      const x0 = Math.min(a[0], b[0]) - s.half, x1 = Math.max(a[0], b[0]) + s.half
      const z0 = Math.min(a[1], b[1]) - s.half, z1 = Math.max(a[1], b[1]) + s.half
      best = Math.min(best, rectDist(x, z, x0, z0, x1, z1))
    }
  }
  for (const p of PLAZAS) best = Math.min(best, rectDist(x, z, ...p.rect))
  return best
}
// 사각형까지 거리 (안쪽이면 음수)
export function rectDist(x, z, x0, z0, x1, z1) {
  const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1)
  if (dx === 0 && dz === 0) return -Math.min(x - x0, x1 - x, z - z0, z1 - z)
  return Math.hypot(dx, dz)
}
