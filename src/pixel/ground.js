// 지면 — 바닥 캔버스 한 장(지도 1px = 도트 하나)에 미리 그림. 움직이는 것(아바타·NPC)은 여기에 합치지 않음
//  1) 길·골목·문 앞 발판을 정수 픽셀 면으로 합친 뒤 바깥에만 낮은 경계석
//  2) 같은 크기의 직사각형 벽돌을 반 장씩 엇갈림 — 지도 전체에서 하나의 패턴
//  3) 눈밭: 기본 면은 맑게 비우고, 명암은 길가 눈둑·큰 눈더미·물체 밑에만 덩어리로
//  4) 접지: 건물·나무·소품은 그림의 실제 밑면 실루엣에서 오른쪽 아래로 계단형 그림자 + 벽 밑 1도트 접지선
//  5) 흔적: NPC 가 왕복하는 동선 따라 발자국, 아이들 놀이터는 밟혀 녹은 두 색 웅덩이 (world.js 가 넘겨주는 tracks·slush)
//  모든 무작위는 MAP_SEED 고정 — 카메라 이동·확대와 무관하게 늘 같은 모양 (매 프레임 다시 그리지 않음)
import { MAP_W, MAP_H, STREETS, PLAZAS } from '../data/map.js'
import { PONDS, NPCS } from '../data/villageLayout.js'
import { GROUND_PAL as G } from './palette.js'
import { C } from './colors.js'
import { canvas, rng, hash } from './draw.js'
import { MAP_SEED, PIXEL_UNIT as T, SHOP, ROAD, GROUND, SHADOW } from './design.js'

const GW = MAP_W * T, GH = MAP_H * T, N = GW * GH
const X = (x) => Math.round((x + MAP_W / 2) * T)
const Y = (z) => Math.round((z + MAP_H / 2) * T)
const u32 = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return (255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)
}

// 부드러운 값 노이즈 (0~1) — cell 도트 격자의 꼭짓점 해시를 보간. s = 층 구분 씨앗
function vn(x, y, cell, s) {
  const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy)
  const fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  const h = (a, b) => hash(a + s * 7919 + (MAP_SEED & 1023), b + s * 104729)
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

// 체비쇼프 거리(도트, cap 까지): target 인 칸까지의 거리. 2-pass
function chebDist(target, cap) {
  const d = new Uint8Array(N)
  for (let i = 0; i < N; i++) d[i] = target[i] ? 0 : cap
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x
      let v = d[i]
      if (!v) continue
      if (x > 0 && d[i - 1] + 1 < v) v = d[i - 1] + 1
      if (y > 0) {
        if (d[i - GW] + 1 < v) v = d[i - GW] + 1
        if (x > 0 && d[i - GW - 1] + 1 < v) v = d[i - GW - 1] + 1
        if (x < GW - 1 && d[i - GW + 1] + 1 < v) v = d[i - GW + 1] + 1
      }
      d[i] = v
    }
  for (let y = GH - 1; y >= 0; y--)
    for (let x = GW - 1; x >= 0; x--) {
      const i = y * GW + x
      let v = d[i]
      if (!v) continue
      if (x < GW - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1
      if (y < GH - 1) {
        if (d[i + GW] + 1 < v) v = d[i + GW] + 1
        if (x < GW - 1 && d[i + GW + 1] + 1 < v) v = d[i + GW + 1] + 1
        if (x > 0 && d[i + GW - 1] + 1 < v) v = d[i + GW - 1] + 1
      }
      d[i] = v
    }
  return d
}

// ── 1) 포장 합집합 — 도로·경로 데이터는 그대로 두고 바닥의 폭만 조절 ──
function roadMask(buildings) {
  const road = new Uint8Array(N), steps = new Uint8Array(N)
  const fill = (arr, x0, y0, x1, y1) => {
    const left = Math.max(0, Math.round(x0)), right = Math.min(GW, Math.round(x1))
    for (let y = Math.max(0, Math.round(y0)); y < Math.min(GH, Math.round(y1)); y++)
      arr.fill(1, y * GW + left, y * GW + right)
  }
  const main = STREETS.find((s) => s.main)
  const tip = main.pts[main.pts.length - 1]
  const terminalShop = buildings.find((o) => o.store.attach?.[1] === tip[1])
  STREETS.forEach((s) => {
    // 단독 매장 끝에서는 사용하지 않는 쉼터 양옆 포장 대신 실제 진입 구간만 남김.
    // 단독 매장 끝: 큰길이 같은 폭 그대로 가게 문턱까지 곧게 이어지므로 쉼터 골목은 따로 깔지 않음.
    if (s.id === 'h7' && terminalShop) return
    const half = s.id === 'h7' ? ROAD.endHalf : s.main ? ROAD.mainHalf : ROAD.alleyHalf
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i]
      if (s.main && i === s.pts.length - 1 && terminalShop && a[0] === b[0] && b[1] < a[1]) {
        // 큰길 마지막 구간은 좁아지지 않고 같은 폭의 곧은 직사각형으로 가게 문턱까지.
        const x = X(b[0]), top = terminalShop.y - ROAD.thresholdOverlap
        fill(road, x - half, top, x + half, Y(a[1]) + half)
        continue
      }
      fill(road, X(Math.min(a[0], b[0])) - half, Y(Math.min(a[1], b[1])) - half,
        X(Math.max(a[0], b[0])) + half, Y(Math.max(a[1], b[1])) + half)
    }
  })
  // 북쪽 단독 매장 앞 넓은 쉼터 포장만 생략. 골목 중심선과 소품은 유지.
  PLAZAS.filter((p) => p.id !== 'north').forEach((p) =>
    fill(road, X(p.rect[0]), Y(p.rect[1]), X(p.rect[2]), Y(p.rect[3])))
  buildings.forEach((o) => {
    const s = o.store
    if (!s.lane || o === terminalShop) return // 단독 매장은 큰길이 곧장 문턱까지 닿음
    // world.js 와 같은 계산: 원본 그림의 실제 문 중앙 + 가게 발치.
    const dx = o.x - o.spr.ax + Math.round((o.spr.doorX ?? 0.5) * o.spr.w)
    const top = o.y - ROAD.thresholdOverlap
    const bottom = Y(s.attach[1])
    let edge = top
    while (edge < bottom && !road[edge * GW + dx]) edge++
    const near = edge - top <= ROAD.stepReach
    const half = Math.round(SHOP.apron * T / 2)
    // 연결로는 골목 중심까지 합침: 입구의 경계석이 보행 동선을 가로막지 않음.
    fill(road, dx - half, top, dx + half, bottom + 1)
    const end = near ? Math.max(edge + 1, Y(s.front[1]) + 2) : top + ROAD.stepDepth
    fill(road, dx - half - ROAD.stepLip, top, dx + half + ROAD.stepLip, end)
    fill(steps, dx - half - ROAD.stepLip, top, dx + half + ROAD.stepLip, end)
  })
  return { road, steps }
}

// 넓은 눈밭의 큰 눈더미 (계단형 언덕) — 캐릭터 활동 구역·길·물체 근처는 비움
function driftSpots(road, dRoad, objs) {
  const out = []
  const r = rng(MAP_SEED ^ 0xd51f7)
  const busy = []
  NPCS.forEach((g) => {
    if (g.at) busy.push([g.at[0] - 3.5, g.at[1] - 3, g.at[0] + 3.5, g.at[1] + 1.5])
    else if (g.x) busy.push([g.x[0] - 2.5, g.z - 2.5, g.x[1] + 2.5, g.z + 1.5])
  })
  const near = (px, py, w) => objs.some((o) => o.kind !== 'npc' && Math.abs(o.x - px) < o.spr.w / 2 + w / 2 + 10 && py > o.y - o.spr.h - 8 && py < o.y + 14)
  for (let tries = 0; tries < 900 && out.length < GROUND.drifts; tries++) {
    const w = 30 + ((r() * 32) | 0), h = 8 + ((r() * 6) | 0)
    const px = ((8 + r() * (GW - 16 - w)) & ~1), py = ((16 + r() * (GH - 32)) & ~1)
    const cx = px + w / 2
    if (dRoad[py * GW + (cx | 0)] < 14 || dRoad[py * GW + px] < 12 || dRoad[py * GW + px + w] < 12) continue
    const wx = (cx) / T - MAP_W / 2, wz = py / T - MAP_H / 2
    if (busy.some(([x0, z0, x1, z1]) => wx > x0 && wx < x1 && wz > z0 && wz < z1)) continue
    if (PONDS.some(([x, z, rx, rz]) => Math.abs(wx - x) < rx + 2.5 && Math.abs(wz - z) < rz + 2)) continue
    if (near(cx, py, w)) continue
    if (out.some(([ax, ay, aw]) => Math.abs(ax + aw / 2 - cx) < (aw + w) / 2 + 40 && Math.abs(ay - py) < 48)) continue
    out.push([px, py, w, h, (r() * 1e6) | 0])
  }
  return out
}

// 계단형 눈더미 하나: (px, 바닥선 py) 에서 폭 w 높이 h. 빛은 왼쪽 위 → 윗면·왼쪽 밝게, 오른쪽 몸통·앞자락 그늘, 오른쪽 아래로 짧은 그림자
function paintDrift(set, px, py, w, h, seed) {
  for (let x = 0; x < w + 6; x += 2) { // 오른쪽 아래로 드리운 그림자 (몸통보다 먼저)
    const u = x / w
    if (u < 0.35) continue
    const len = u > 1 ? Math.round((1 - (u - 1) * 4) * 2) : 2
    for (let k = 1; k <= len; k++) { set(px + x + 2, py + k, G.snowShade); set(px + x + 3, py + k, G.snowShade) }
  }
  for (let x = 0; x < w; x += 2) {
    const u = (x + 1) / w
    const prof = Math.pow(Math.sin(Math.PI * u), 0.7)
    const top = Math.round((h * prof + (hash(x + seed, 3) - 0.5) * 2.5) / 2) * 2
    if (top <= 0) continue
    for (let k = 0; k < top; k++) {
      const yy = py - k
      let col = G.snowTop
      if (k === 0) col = u > 0.6 ? G.snowDeep : G.snowShade // 앞자락 (땅에 닿는 줄)
      else if (u > 0.68 && k < top - 2) col = G.snowShade // 오른쪽 몸통 그늘
      set(px + x, yy, col); set(px + x + 1, yy, col)
    }
  }
}

// ── 5) 흔적 ──
// 놀이터 웅덩이: 여러 타원을 합친 영역을 2도트 덩어리로, 경계는 크고 느린 굴곡만 (흩뿌린 점 없음)
//  색은 두 가지뿐 — 바깥 테두리는 밟혀 다져진 눈(slush), 안쪽은 녹아 젖은 웅덩이(slushWet)
function paintSlush(set, zones) {
  if (!zones.length) return null
  const field = (x, y) => {
    let v = -1
    for (const [cx, cy, rx, ry] of zones) v = Math.max(v, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)
    return v
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const [cx, cy, rx, ry] of zones) { x0 = Math.min(x0, cx - rx * 1.2); x1 = Math.max(x1, cx + rx * 1.2); y0 = Math.min(y0, cy - ry * 1.2); y1 = Math.max(y1, cy + ry * 1.2) }
  x0 = Math.max(0, Math.floor(x0) & ~1); y0 = Math.max(0, Math.floor(y0) & ~1)
  const inside = new Set() // 웅덩이 덩어리 (발자국 색 고를 때)
  for (let by = y0; by < Math.min(GH, y1); by += 2)
    for (let bx = x0; bx < Math.min(GW, x1); bx += 2) {
      const v = field(bx + 1, by + 1) + (vn(bx, by, 16, 21) - 0.5) * 0.35
      if (v < 0) continue
      const col = v > 0.32 ? G.slushWet : G.slush
      for (let k = 0; k < 4; k++) set(bx + (k & 1), by + (k >> 1), col)
      inside.add(by * GW + bx)
    }
  return inside
}

// 동선 발자국: 꺾은선(pts) 따라 좌우 번갈아 (사람 2도트 · 아이 2도트 촘촘히 · 동물 1도트 두 개씩)
//  발 방향은 걷는 방향, 좌우는 그에 수직. 군데군데 빠진 자국이 있어 찍은 도장처럼 반복돼 보이지 않게
//  놀이터 웅덩이 위에선 웅덩이 안쪽 색 (웅덩이로 들어가며 자국이 스며들어 사라짐)
function paintTrails(set, tracks, slushAt) {
  for (const { pts, foot, lanes } of tracks)
    lanes.forEach((lane, li) => {
      const step = foot === 'shoe' ? 5 : foot === 'kid' ? 4 : 3
      let k = 0, carry = li * 2
      for (let s = 0; s < pts.length - 1; s++) {
        const [ax, ay] = pts[s], [bx, by] = pts[s + 1]
        const len = Math.hypot(bx - ax, by - ay)
        if (!len) continue
        const ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux
        let d = carry
        for (; d <= len; d += step, k++) {
          const side = foot === 'paw' ? (k & 1 ? 0 : 1) : k & 1 ? -1 : 1
          const fx = Math.round(ax + ux * d + nx * (lane + side)), fy = Math.round(ay + uy * d + ny * (lane + side))
          if (hash(fx * 3 + li, fy + 101) < 0.14) continue
          const col = slushAt && slushAt.has((fy & ~1) * GW + (fx & ~1)) ? G.slushWet : G.track
          set(fx, fy, col)
          if (foot === 'paw') set(fx + Math.round(ux), fy + Math.round(uy) + (k & 1 ? 1 : -1) * Math.round(Math.abs(ux)), col)
          else set(fx + Math.round(ux), fy + Math.round(uy), col)
        }
        carry = d - len
      }
    })
}

// ── 4) 접지: 그림의 실제 밑면 실루엣 ──
function bottomSpans(spr) {
  const w = spr.w, h = spr.h
  const c = canvas(w, h), g = c.getContext('2d')
  g.imageSmoothingEnabled = false
  g.drawImage(spr.cv, 0, 0, w, h)
  const a = g.getImageData(0, 0, w, h).data
  let lastRow = -1
  for (let y = h - 1; y >= 0 && lastRow < 0; y--) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 140) { lastRow = y; break }
  const cols = new Uint8Array(w)
  if (lastRow >= 0) for (let y = Math.max(0, lastRow - 3); y <= lastRow; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 140) cols[x] = 1
  return { cols, lastRow }
}

export function drawGround({ objs, buildings, lamps, tracks = [], slush = [] }) {
  const cv = canvas(GW, GH)
  const g = cv.getContext('2d')
  const { road, steps } = roadMask(buildings)
  // 얼음 연못 (2도트 단위 타원)
  const ice = new Uint8Array(N)
  for (const [x, z, rx, rz] of PONDS) {
    const cx = X(x), cy = Y(z), RX = rx * T, RY = rz * T
    for (let y = Math.floor(cy - RY); y <= cy + RY; y++)
      for (let xx = Math.floor(cx - RX); xx <= cx + RX; xx++) {
        const qx = xx - (xx & 1), qy = y - (y & 1)
        if (((qx + 1 - cx) / RX) ** 2 + ((qy + 1 - cy) / RY) ** 2 > 1) continue
        if (xx >= 0 && y >= 0 && xx < GW && y < GH) { ice[y * GW + xx] = 1; road[y * GW + xx] = 0 }
      }
  }
  const dRoad = chebDist(road, 32) // 눈 → 길까지
  const R = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? 0 : road[y * GW + x])
  const img = g.createImageData(GW, GH)
  const out = new Uint32Array(img.data.buffer)
  const P = {}
  for (const k in G) P[k] = u32(G[k])
  for (let y = 0; y < GH; y++) {
    const ry = Math.floor(y / ROAD.brick[1]), offset = (ry % 2) * ROAD.brick[0] / 2
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x
      let col = P.snow
      if (ice[i]) {
        const I = (xx, yy) => xx >= 0 && yy >= 0 && xx < GW && yy < GH && ice[yy * GW + xx]
        col = !I(x, y - 2) ? P.iceHi : !I(x, y + 2) || !I(x + 2, y) || !I(x - 2, y) ? P.iceRim : P.ice
      } else if (road[i]) {
        // 세계 좌표 기준으로 같은 패턴을 사용하므로 T자 접합부에서도 줄눈이 이어짐.
        const bx = Math.floor((x + offset) / ROAD.brick[0])
        const tone = hash(bx + (MAP_SEED & 1023), ry)
        col = steps[i] ? P.step : tone < 0.33 ? P.brickLight : tone < 0.75 ? P.brick : P.brickMid
        if (!steps[i] && (y % ROAD.brick[1] === 0 || (x + offset) % ROAD.brick[0] === 0)) col = P.brickJoint
      } else if (dRoad[i] === 1) {
        // 합쳐진 포장의 바깥 한 도트만 윗면. 입구·교차로 안쪽에는 그리지 않음.
        const snowy = hash(Math.floor(x / ROAD.edgeChunk), Math.floor(y / ROAD.edgeChunk)) < ROAD.edgeSnow
        col = snowy ? P.snowTop : P.curbTop
      } else if (dRoad[i] === 2) {
        col = P.curbSide
      }
      out[i] = col
    }
  }
  g.putImageData(img, 0, 0)

  const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < GW && y < GH && !road[y * GW + x] && !ice[y * GW + x]) { g.fillStyle = col; g.fillRect(x, y, 1, 1) } }
  const setAny = (x, y, col) => { if (x >= 0 && y >= 0 && x < GW && y < GH && !ice[y * GW + x]) { g.fillStyle = col; g.fillRect(x, y, 1, 1) } }

  // 얼음 위 하이라이트 줄 몇 개
  for (const [x, z, rx] of PONDS) {
    const cx = X(x), cy = Y(z), q = (v) => v - (v & 1)
    g.fillStyle = '#FFFFFF'
    g.fillRect(q(cx - rx * T * 0.45), q(cy - 4), 10, 2); g.fillRect(q(cx - rx * T * 0.15), q(cy + 2), 6, 2)
  }

  // 넓은 눈밭의 큰 눈더미
  for (const [px, py, w, h, seed] of driftSpots(road, dRoad, objs)) paintDrift(set, px, py, w, h, seed)

  // 흔적: 놀이터 녹은 눈 얼룩 → 동선 발자국 (그림자보다 먼저 — 놀이기구 그림자가 위에 덮임)
  paintTrails(set, tracks, paintSlush(set, slush))

  // 접지 그림자 + 물체 밑 쌓인 눈 — 빛은 왼쪽 위 → 그림자는 오른쪽 아래로 계단형(행마다 SHADOW.dx 도트씩 밀림)
  const shift = Math.max(1, SHADOW.dx - 1)
  for (const o of objs) {
    if (o.kind === 'npc' || o.kind === 'drift' || o.kind === 'angel') continue
    const x0 = o.x - o.spr.ax
    if (o.kind === 'shop' || o.kind === 'house') {
      const { cols, lastRow } = (o._spans ||= bottomSpans(o.spr))
      if (lastRow < 0) continue
      const by = o.y - o.spr.ay + lastRow + 1
      const W = cols.length
      for (let k = 0; k < 4; k++) {
        for (let x = 0; x < W; x++) {
          const sx = x - k * shift
          if (sx < 0 || !cols[sx]) continue
          if (k === 0) setAny(x0 + x, by, o.kind === 'shop' ? G.contact : G.snowDeep) // 벽이 땅에 닿는 1도트
          else {
            // 끝자락은 덩어리로 들쭉날쭉 (행마다 2~4도트씩 짧게)
            const cut = (hash(x0 + x, by + k) * 3) | 0
            if (sx < cut * 2 || (sx + 1 < W && !cols[sx + 1] && k > 1)) continue
            set(x0 + x, by + k - 1 + 1, k === 1 ? G.snowDeep : G.snowShade)
          }
        }
      }
      continue
    }
    const w = o.spr.w
    if (o.kind === 'tree' || o.kind === 'bush') {
      // 나무 밑: 오른쪽 아래 그림자 덩어리 + 줄기 왼쪽 밑에 쌓인 눈
      const hw = Math.max(4, Math.round(w * (o.kind === 'tree' ? 0.36 : 0.4)))
      for (let k = 0; k < 3; k++) {
        const a = o.x - hw + 2 + k * shift, b = o.x + hw + 2 + k * shift - k * 2
        for (let x = a & ~1; x < b; x++) set(x, o.y + k - 1, k === 0 && Math.abs(x - o.x - 1) < 3 ? G.snowDeep : G.snowShade)
      }
      if (o.kind === 'tree') for (let x = o.x - hw; x < o.x - 1; x++) { set(x, o.y - 2, G.snowTop); set(x, o.y - 1, x < o.x - hw + 2 ? G.snowShade : G.snowTop) }
      continue
    }
    // 작은 소품 (가로등·벤치·이정표·울타리·눈사람·탁자·선물·트리·놀이기구): 짧고 얕은 계단 그림자
    const hw = Math.max(3, Math.round(w * 0.32))
    const deep = o.kind === 'xmas' || o.kind === 'slide' || o.kind === 'swing'
    for (let k = 0; k < (deep ? 3 : 2); k++) for (let x = o.x - hw + 1 + k * shift; x < o.x + hw + 1 + k * shift - k; x++) set(x, o.y + k - 1, k === 0 && deep ? G.snowDeep : G.snowShade)
    if (o.kind === 'lamp' || o.kind === 'bench') { // 벤치·가로등 + 작은 눈더미
      const side = hash(o.x, o.y) > 0.5 ? 1 : -1, mx = o.x + side * (hw + 3)
      for (let x = mx - 3; x < mx + 3; x++) { set(x, o.y - 2, G.snowTop); set(x, o.y - 1, x > mx ? G.snowShade : G.snowTop) }
    }
  }

  // 가로등 아래 은은한 불빛 (작고 옅게, 도트 단위)
  g.fillStyle = C.light
  for (const [x, z] of lamps) {
    const cx = X(x), cy = Y(z) + 1, rx = 10, ry = 3
    for (let yy = -ry; yy <= ry; yy++)
      for (let xx = -rx; xx <= rx; xx++) {
        const d = Math.hypot(xx / rx, yy / ry)
        if (d > 1) continue
        g.globalAlpha = d < 0.6 ? 0.3 : ((xx + yy) & 1) === 0 ? 0.18 : 0
        if (g.globalAlpha) g.fillRect(cx + xx, cy + yy, 1, 1)
      }
  }
  g.globalAlpha = 1
  return cv
}
