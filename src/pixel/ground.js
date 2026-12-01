// 지면 — 바닥 캔버스 한 장(지도 1px = 도트 하나)에 미리 그림. 움직이는 것(아바타·NPC)은 여기에 합치지 않음
//  1) 길·골목·문 앞 발판을 정수 픽셀 면으로 합친 뒤 바깥에만 낮은 경계석
//  2) 같은 크기의 직사각형 벽돌을 반 장씩 엇갈림 — 지도 전체에서 하나의 패턴
//  3) 눈밭: 기본 면은 맑게 비우고, 명암은 길가 눈둑·큰 눈더미·물체 밑에만 덩어리로
//  4) 접지: 건물·나무·소품은 그림의 실제 밑면 실루엣에서 오른쪽 아래로 계단형 그림자 + 벽 밑 1도트 접지선
//  5) 흔적: NPC 가 왕복하는 동선 따라 발자국, 아이들 놀이터는 밟혀 녹은 두 색 웅덩이 (world.js 가 넘겨주는 tracks·slush)
//  모든 무작위는 MAP_SEED 고정 — 카메라 이동·확대와 무관하게 늘 같은 모양 (매 프레임 다시 그리지 않음)
import { MAP_W, MAP_H, STREETS, PLAZAS, NODES, findPath } from '../data/map.js'
import { PONDS, NPCS, ROAD_ENDS, TERRACES } from '../data/villageLayout.js'
import { GROUND_PAL as G } from './palette.js'
import { C } from './colors.js'
import { canvas, rng, hash } from './draw.js'
import { MAP_SEED, PIXEL_UNIT as T, SHOP, ROAD, GROUND, SHADOW, CORNER, END_SNOW, CURB, EDGE_SNOW } from './design.js'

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

// ═════════════════════════════════════════════════════════════
// 도로 = "영역 정의(Road Geometry)" 와 "그리기(레이어)" 를 분리
//  Road Geometry = 큰길 ∪ 골목 ∪ 광장 ∪ 길 끝 마감(쉼터·앞마당·입구, villageLayout ROAD_ENDS) ∪ 교차로 모서리 계단 ∪ 가게 진입로·디딤판 − 연못
//    → 도트 단위 마스크 한 장 (지도 생성 때 한 번만). 경계석은 이 최종 마스크의 바깥에서 다시 계산
//  레이어 (바닥 캔버스에 이 순서로, 각자 자기 픽셀만 씀)
//   01 paintSnowBase      설원 + 얼음 연못
//   02 paintRoadBase      통합 포장 영역 바탕색 (겹친 곳도 한 번만 — 누적 없음)
//   03 paintPavement      포장 안쪽 석재 패턴 (월드 좌표 기준 하나의 패턴) + 문 앞 디딤돌
//   04~06 paintCurb       통합 영역이 설원과 맞닿는 바깥에만 경계석 (접촉 그림자 → 측면 → 윗면·줄눈), 방향별 단면
//   07~08 paintAccumSnow  쌓인 눈 (경계석 주변 A·B·C + 눈 덮임형 길 끝) — 불투명 도트가 경계석·석재를 덮음 (포장 마스크·이동 영역은 그대로)
//   05 환경 디테일          눈더미·발자국·접지 그림자·가로등 불빛 (drawGround 아래쪽, 포장 위엔 안 그림)
//   06 건물·캐릭터          PixelMap 이 매 프레임 y 순서로 (여기서 안 그림)
//  걷기 경로(map.js NODES/EDGES)는 이 마스크와 별개 데이터. 개발 모드에서 경로가 포장 밖으로 나가면 [ground] 경고
// ═════════════════════════════════════════════════════════════

// ── Road Geometry 공용: 직사각형 / 모서리를 계단으로 깎은 직사각형 (정수 도트, 계단 한 단 = CORNER.step) ──
function fillRect(arr, x0, y0, x1, y1) {
  const left = Math.max(0, Math.round(x0)), right = Math.min(GW, Math.round(x1))
  if (right <= left) return
  for (let y = Math.max(0, Math.round(y0)); y < Math.min(GH, Math.round(y1)); y++) arr.fill(1, y * GW + left, y * GW + right)
}
// cut = { tl, tr, bl, br } 모서리별 계단 수 — 볼록 모서리를 픽셀 계단으로 (벡터 곡선·둥근 모서리 아님)
function steppedRect(arr, x0, y0, x1, y1, cut = {}, s = CORNER.step) {
  const inset = (n, r) => { const k = Math.floor(r / s); return n && k < n ? (n - k) * s : 0 }
  for (let y = Math.round(y0); y < Math.round(y1); y++) {
    const rt = y - Math.round(y0), rb = Math.round(y1) - 1 - y
    fillRect(arr, x0 + Math.max(inset(cut.tl, rt), inset(cut.bl, rb)), y, x1 - Math.max(inset(cut.tr, rt), inset(cut.br, rb)), y + 1)
  }
}

// Entrance Anchor x: 그림 속 실제 출입문 가운데 (villageLayout SHOPS entry.dx 로 보정 — 그림 기준점 DOOR_X 와 다를 수 있음)
const doorX = (o) => Math.round(X(o.store.entrance[0]))
const APRON = Math.round(SHOP.apron * T / 2) // 문 앞 연결로 반폭

// ── Road Geometry 1) 길·광장 + 길 끝 마감 (villageLayout ROAD_ENDS) ──
//  끝마다 골목 끝 위치를 정하고(진입형은 문 앞에서 끊음), 그 끝의 모양(쉼터·앞마당·입구)을 같은 마스크에 더함.
//  눈 덮임형은 포장은 그대로 두고 눈 영역(zone)만 넘김 → 레이어 04b 가 덮음 (이동 영역은 줄지 않음)
function paveStreets(road, buildings) {
  const shopOf = (id) => buildings.find((o) => o.store.id === id)
  const endOf = (id, at) => ROAD_ENDS.find((e) => e.road === id && e.at === at)
  const snowZones = [], heaps = [] // heaps: 길 끝 바깥 모서리 눈더미 [x, y, qx, qy]
  // 구역 (경계석 눈 쌓임 정도를 정함): [종류, x0, y0, x1, y1] — 우선순위 door > end > shelter > plaza > main > alley
  const ctx = []
  STREETS.forEach((s) => {
    if (s.id === 'h7') return // 북쪽 단독 매장 끝: 큰길이 같은 폭 그대로 가게 문턱까지 곧게 이어지므로 쉼터 골목은 따로 깔지 않음
    if (s.main) return paveMain(road, s, endOf, shopOf, snowZones, ctx)
    // 골목 = 가로 직선 하나
    const half = s.px || ROAD.alleyHalf, cy = Y(s.pts[0][1]), y0 = cy - half, y1 = cy + half // px: 골목별 반폭(도트) — 없으면 공통
    const xs = s.pts.map((p) => X(p[0]))
    let w = Math.min(...xs) - half, e = Math.max(...xs) + half
    const ends = [['w', -1], ['e', 1]].map(([at, dir]) => ({ at, dir, cfg: endOf(s.id, at), tip: dir < 0 ? w : e }))
    for (const end of ends) {
      const { cfg, dir } = end
      if (!cfg) continue
      if (cfg.type === 'entrance') {
        // 진입형: 골목은 가게 문 앞마당의 바깥 끝에서 끝남. 앞마당 = 문 디딤판(연결로)을 양옆으로 넓혀 가게 발치~골목 아랫변
        const o = shopOf(cfg.shop), dx = doorX(o)
        const px0 = dx - APRON - cfg.porch[0], px1 = dx + APRON + cfg.porch[1]
        const n = cfg.cut || 0
        steppedRect(road, px0, o.y - ROAD.thresholdOverlap, px1, y1, dir > 0 ? { br: n, tr: n > 1 ? 1 : 0 } : { bl: n, tl: n > 1 ? 1 : 0 })
        end.tip = dir > 0 ? px1 : px0
        ctx.push(['door', px0 - 6, o.y - 8, px1 + 6, y1 + 8])
        if (cfg.heap) heaps.push(cfg.heap === 'bl' ? [px0 - 1, y1, -1, 1] : [px1, y1, 1, 1])
      } else if (cfg.type === 'shelter') {
        // 쉼터형: 끝에서 넓어진 주머니 + 그 안쪽에 반만 넓어진 한 단 (갑자기 네모로 넓어지지 않게 점진적으로)
        const outer = end.tip + dir * cfg.out, inner = end.tip - dir * cfg.len
        const [gn, gs] = cfg.grow, step = CORNER.step * 2
        const half2 = (v) => Math.round(v / 4) * 2
        const n = cfg.cut || 0
        steppedRect(road, Math.min(outer, inner), y0 - gn, Math.max(outer, inner), y1 + gs,
          dir > 0 ? { tr: gn ? n : 1, br: gs ? n : 1 } : { tl: gn ? n : 1, bl: gs ? n : 1 })
        fillRect(road, Math.min(inner, inner - dir * step), y0 - half2(gn), Math.max(inner, inner - dir * step), y1 + half2(gs))
        end.tip = outer
        ctx.push(['shelter', Math.min(outer, inner - dir * step) - 8, y0 - gn - 8, Math.max(outer, inner - dir * step) + 8, y1 + gs + 8])
      } else if (cfg.type === 'landmark') {
        // 랜드마크(역) 앞 끝: 바깥 아래 모서리만 계단, 둘레 눈은 최소
        steppedRect(road, Math.min(end.tip, end.tip - dir * 16), y0, Math.max(end.tip, end.tip - dir * 16), y1, dir > 0 ? { br: 1 } : { bl: 1 })
        ctx.push(['door', Math.min(end.tip, end.tip - dir * 44) - 6, y0 - 16, Math.max(end.tip, end.tip - dir * 44) + 6, y1 + 8])
        end.tip -= dir * 16 // 골목 띠는 계단 끝 조각 앞까지만 (끝 조각의 깎인 모서리가 덮이지 않게)
      } else if (cfg.type === 'snow') {
        snowZones.push({ axis: 'x', tip: end.tip, dir, v0: y0, v1: y1, len: cfg.len, heavy: cfg.heavy, seed: (cy * 31 + end.tip) | 0 })
        const inner = end.tip - dir * (cfg.len + 16)
        ctx.push(['end', Math.min(inner, end.tip + dir * 24), y0 - 16, Math.max(inner, end.tip + dir * 24), y1 + 16])
      }
    }
    w = ends[0].tip; e = ends[1].tip
    fillRect(road, w, y0, e, y1)
    ctx.push(['alley', w - 8, y0 - 8, e + 8, y1 + 8])
  })
  // 광장 (북쪽 단독 매장 앞 넓은 쉼터 포장만 생략)
  PLAZAS.filter((p) => p.id !== 'north').forEach((p) => {
    fillRect(road, X(p.rect[0]), Y(p.rect[1]), X(p.rect[2]), Y(p.rect[3]))
    ctx.push(['plaza', X(p.rect[0]) - 8, Y(p.rect[1]) - 8, X(p.rect[2]) + 8, Y(p.rect[3]) + 8])
  })
  // 작은 테라스 (STEP 06) — 길·광장과 같은 마스크에 더함 (맞닿는 곳은 한 면, 바깥 모서리만 계단)
  TERRACES.filter((t) => !t.paveOnly).forEach((t) => {
    const [x0, y0, x1, y1] = [X(t.rect[0]), Y(t.rect[1]), X(t.rect[2]), Y(t.rect[3])]
    steppedRect(road, x0, y0, x1, y1, { tl: t.cut || 0, tr: t.cutR || 0 })
    ctx.push(['shelter', x0 - 8, y0 - 8, x1 + 8, y1 + 4])
  })
  // 가게 17곳 문 앞 (연결로·디딤돌 둘레) — 눈은 최소한만
  buildings.forEach((o) => {
    if (!o.store.attach) return
    const dx = doorX(o)
    ctx.push(['door', dx - APRON - 8, o.y - 8, dx + APRON + 8, Y(o.store.attach[1]) + ROAD.alleyHalf + 6])
  })
  return { zones: snowZones, ctx, heaps }
}

// 큰길: 꺾은선 구간마다 같은 폭. 남쪽 시작 = 마을 입구형, 북쪽 끝 = 가게 진입형(펠트커피)
function paveMain(road, s, endOf, shopOf, snowZones, ctx) {
  const half = ROAD.mainHalf
  const gate = endOf(s.id, 's'), north = endOf(s.id, 'n')
  const terminal = north?.type === 'entrance' ? shopOf(north.shop) : null
  for (let i = 1; i < s.pts.length; i++) {
    const a = s.pts[i - 1], b = s.pts[i]
    let x0 = X(Math.min(a[0], b[0])) - half, x1 = X(Math.max(a[0], b[0])) + half
    let y0 = Y(Math.min(a[1], b[1])) - half, y1 = Y(Math.max(a[1], b[1])) + half
    if (i === 1 && gate?.type === 'gate' && a[0] === b[0]) y1 = GH - gate.edge // 남쪽 시작: 지도 아래 끝(마을 밖) 가까이까지 이어짐
    if (i === s.pts.length - 1 && terminal && a[0] === b[0] && b[1] < a[1]) y0 = terminal.y - ROAD.thresholdOverlap // 같은 폭 그대로 가게 문턱까지
    fillRect(road, x0, y0, x1, y1)
    ctx.push(['main', x0 - 8, y0 - 8, x1 + 8, y1 + 8])
    if (i === 1 && gate?.type === 'gate') {
      // 울타리 문 아래부터 양쪽으로 한 단씩 계단처럼 넓어짐 (위 모서리만 깎음 — 아래는 지도 밖으로 열림)
      const f = gate.flare, n = Math.round(f / CORNER.step)
      steppedRect(road, x0 - f, Y(gate.from), x1 + f, y1, { tl: n, tr: n })
      // 카메라는 이 끝까지 내려오지 않아 평소엔 길이 화면 밖으로 이어져 보이고, 한눈에 보기에선 눈 속으로 사라짐
      if (gate.snow) snowZones.push({ axis: 'y', tip: y1, dir: 1, v0: x0 - f, v1: x1 + f, len: gate.snow, heavy: gate.heavy, seed: y1 * 7 })
      ctx.push(['end', x0 - f - 8, Y(gate.from) + 8, x1 + f + 8, GH]) // 울타리 문 밖 = 사람이 덜 다니는 마을 밖 길
    }
  }
  if (terminal) {
    // 큰길 끝 앞마당: 펠트커피 실제 문 기준으로 조금 넓게, 아래 모서리는 계단
    const dx = doorX(terminal), top = terminal.y - ROAD.thresholdOverlap, n = north.cut || 0
    steppedRect(road, dx - APRON - north.porch[0], top, dx + APRON + north.porch[1], top + north.depth, { bl: n, br: n })
    ctx.push(['door', dx - APRON - north.porch[0] - 8, top - 8, dx + APRON + north.porch[1] + 8, top + north.depth + 8])
  }
}

// ── Road Geometry 1b) 교차로 안쪽 모서리를 계단으로 채움 ──
//  합쳐진 마스크에서 오목한 모서리(눈 칸인데 두 직교 이웃·대각 이웃이 포장, 두 변이 충분히 곧게 이어짐)를 찾아
//  그 안쪽을 n단 계단(한 단 = CORNER.step)으로 채움. 광장 입구 > 골목 남쪽 > 골목 북쪽 순으로 크게, 물체 발치와 겹치면 줄임.
//  계단으로 깎은 바깥 모서리나 짧은 턱(변이 짧음)은 건드리지 않음 → 다시 네모로 메워지지 않음
function softenCorners(road, objs) {
  const s = CORNER.step, maxN = Math.max(CORNER.plaza, CORNER.south, CORNER.north)
  const at = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && road[y * GW + x]
  const plazaPx = PLAZAS.filter((p) => p.id !== 'north').map((p) => [X(p.rect[0]), Y(p.rect[1]), X(p.rect[2]), Y(p.rect[3])])
  const onPlaza = (x, y) => plazaPx.some(([a, b, c, d]) => x >= a - 1 && x <= c && y >= b - 1 && y <= d)
  // 물체 발치 (그림 아래쪽 몇 줄) — 모서리 계단이 기둥·벤치·나무 밑을 덮지 않게
  const feet = objs.filter((o) => o.kind !== 'npc' && o.kind !== 'shop' && o.spr).map((o) => {
    const x0 = o.x - o.spr.ax
    return [x0 - 1, o.y - Math.min(10, o.spr.h), x0 + o.spr.w + 1, o.y + 3]
  })
  const blocked = (x, y, qx, qy, n) => {
    const L = n * s, ax = qx > 0 ? x : x - L + 1, ay = qy > 0 ? y : y - L + 1
    return feet.some(([a, b, c, d]) => ax < c && ax + L > a && ay < d && ay + L > b)
  }
  const corners = []
  for (let y = 1; y < GH - 1; y++)
    for (let x = 1; x < GW - 1; x++) {
      if (road[y * GW + x]) continue
      for (const [qx, qy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        if (!at(x - qx, y) || !at(x, y - qy) || !at(x - qx, y - qy)) continue
        // 두 변의 곧은 길이 → 넣을 수 있는 최대 단 수
        let arm = 0
        while (arm < (maxN + 1) * s && at(x - qx, y + qy * arm) && at(x + qx * arm, y - qy) && !at(x + qx * arm, y + qy * arm)) arm++
        const fit = Math.floor((arm - 1) / s)
        if (fit < 1) continue
        let n = onPlaza(x - qx, y) || onPlaza(x, y - qy) ? CORNER.plaza : qy > 0 ? CORNER.south : CORNER.north
        n = Math.min(n, fit)
        while (n > 0 && blocked(x, y, qx, qy, n)) n--
        if (n > 0) corners.push([x, y, qx, qy, n])
      }
    }
  for (const [x, y, qx, qy, n] of corners)
    for (let b = 0; b < n * s; b++)
      for (let a = 0; a < n * s; a++) {
        if (Math.floor(a / s) + Math.floor(b / s) >= n) continue
        const px = x + qx * a, py = y + qy * b
        if (px >= 0 && py >= 0 && px < GW && py < GH) road[py * GW + px] = 1
      }
  return corners
}

// ── Road Geometry 1c) 가게 진입로 (STEP 05) — 17곳 모두 실제 출입문(Entrance Anchor) 기준 ──
//  골목에서 갈라지는 작은 석재 길: 가게 발치(F) ~ 골목 윗가장자리 사이(12도트)를 스타일별로 채움.
//   direct 직선: 문 축에 맞춘 폭 w 길 + 골목에 닿는 아래 3줄만 한 단(2도트씩) 넓어짐
//   court  현관 앞 확장: direct + 문 바로 앞 court [폭, 깊이] 앞마당 (아래 모서리 2도트 계단)
//   stones 디딤돌: 포장은 골목에 닿는 짧은 3줄(경계석만 끊음), 그 위로 눈 사이 석재 두 장 (이동은 graph 대로 그대로 가능)
//   end    골목·큰길 끝 앞마당(ROAD_ENDS entrance, paveStreets)이 진입로 — 여기서는 따로 깔지 않음
//  진입로 도트는 entry 마스크에도 표시 → 경계석 없이 석재와 눈이 바로 맞닿음(좁고 짧은 길), 골목 경계석은 진입로 양옆까지 이어짐
//  sill: 발판 없는 둥근 바닥 가게만 문 앞 석재 디딤판 (steps 마스크: 1 윗줄 · 2 가운데 · 3 아랫줄)
function paveShopEntrances(road, steps, entry, buildings) {
  const stones = [] // [x0, y0, w, h]
  const s2 = 2 // 진입로용 작은 계단 (도트)
  buildings.forEach((o) => {
    const st = o.store, e = st.entry || {}
    if (!st.lane) return
    const dx = doorX(o), F = o.y, top = F - ROAD.thresholdOverlap
    const sill = () => {
      if (!e.sill) return
      const h = e.sill >> 1
      for (let k = 0; k < 3; k++) for (let x = dx - h + (k === 2 ? 1 : 0); x < dx + h - (k === 2 ? 1 : 0); x++) { const i = (F + k) * GW + x; if (road[i]) steps[i] = k + 1 }
    }
    if (e.style === 'end') return sill()
    const edge = Y(st.attach[1]) - ROAD.alleyHalf // 골목 윗가장자리
    const both = (x0, y0, x1, y1) => { fillRect(road, x0, y0, x1, y1); fillRect(entry, x0, y0, x1, y1) }
    if (e.style === 'stones') {
      // 골목 쪽 짧은 포장 (경계석 3줄을 끊어 입구를 엶) + 눈 사이 디딤돌 두 장 (문 쪽 하나는 문 축, 다음 하나는 2도트 비껴)
      both(dx - 6, edge - ROAD.curb, dx + 6, edge + 1)
      stones.push([dx - 6, F + 1, 12, 3], [dx - 5 + (hash(dx, F) < 0.5 ? -2 : 2), F + 5, 11, 3])
    } else {
      const w = e.w || 16, h = w >> 1
      both(dx - h, top, dx + h, edge + 1)
      steppedRect(road, dx - h - s2, edge - 3, dx + h + s2, edge + 1, { tl: 1, tr: 1 }, s2) // 골목과 만나는 곳만 한 단 넓게
      steppedRect(entry, dx - h - s2, edge - 3, dx + h + s2, edge + 1, { tl: 1, tr: 1 }, s2)
      if (e.style === 'court') {
        const [cw, ch] = e.court, c2 = cw >> 1
        steppedRect(road, dx - c2, top, dx + c2, F + ch, { bl: 1, br: 1 }, s2)
        steppedRect(entry, dx - c2, top, dx + c2, F + ch, { bl: 1, br: 1 }, s2)
      }
    }
    sill()
  })
  return stones
}

// ── Road Geometry 1d) 길 끝 눈 덮임 (포장과 별개의 불투명 도트 마스크) ──
//  끝(tip)에서 안쪽으로 len 도트를 column 도트 폭의 기둥으로 나눠, 기둥마다 눈이 많이 오는 쪽·적은 쪽에서
//  길 폭의 일부씩 덮음 (기둥 안에선 같은 깊이 → 계단식 덩어리). 끝으로 갈수록 깊어져 마지막엔 석재 몇 장만 드러남.
//  눈 더미는 길 가장자리 밖으로도 조금 불룩 나오고(경계석을 덮음), 끝 너머엔 낮아지는 작은 둔덕. 알파·그라데이션 없음.
//  값: 1 눈 · 3 눈 앞면(아랫줄 그늘) — 레이어 04b 가 색칠
function coverEnds(road, zones) {
  const snow = new Uint8Array(N)
  const S = END_SNOW, c = ROAD.curb, q2 = (v) => Math.max(0, Math.round(v / 2) * 2)
  for (const z of zones) {
    // u = 길 방향, v = 길 폭 방향 (가로 길: u=x, v=y · 세로 길: u=y, v=x)
    const XY = z.axis === 'y' ? (u, v) => [v, u] : (u, v) => [u, v]
    const put = (u, v) => { const [x, y] = XY(u, v); if (x >= 0 && y >= 0 && x < GW && y < GH) snow[y * GW + x] = 1 }
    const top = z.v0 - c, bot = z.v1 + c, W = bot - top
    const heavyA = z.heavy === 'n' || z.heavy === 'w' // 폭의 앞쪽(북·서)이 많이 쌓임
    const kA = heavyA ? S.heavy : S.light, kB = heavyA ? S.light : S.heavy
    const tail = S.tail
    // 끝에서 안쪽으로 거리 d (dir>0 끝은 tip 이 바깥 경계라 미포함, dir<0 끝은 tip 이 첫 칸)
    const dOf = (u) => (z.dir > 0 ? z.tip - u - 0.5 : u - z.tip + 0.5)
    const ua = Math.min(z.tip + z.dir * (c + tail), z.tip - z.dir * z.len), ub = Math.max(z.tip + z.dir * (c + tail), z.tip - z.dir * z.len)
    // 기둥(column)마다 덮는 깊이 — 끝에 가까울수록 단조 증가 (안쪽에서 끝으로 눈이 점점 쌓임 → 침식·부서짐처럼 보이지 않게)
    const nCol = Math.ceil(z.len / S.column)
    const da = new Array(nCol + 1).fill(0), db = new Array(nCol + 1).fill(0)
    for (let col = nCol - 1; col >= 0; col--) {
      const r0 = 1 - ((col + 0.5) * S.column) / z.len
      const r = r0 > 0 ? Math.pow(r0, S.curve) : 0
      da[col] = Math.max(da[col + 1], q2(W * r * (kA + (hash(col + z.seed, 11) - 0.5) * S.jitter)))
      db[col] = Math.max(db[col + 1], q2(W * r * (kB + (hash(col + z.seed, 29) - 0.5) * S.jitter)))
    }
    for (let u = ua; u <= ub; u++) {
      const d = dOf(u)
      if (d < 0) {
        // 끝 너머: 길 폭보다 조금 넓은 눈 둔덕이 경계석까지 덮고, 바깥으로 계단식으로 낮아짐
        const k = Math.floor(-d / 4), steps = Math.ceil(tail / 4) // 4도트마다 한 단씩 낮아짐
        const bul = q2(W * S.endBulge)
        const inset = q2((k / steps) * (W * 0.5 + bul)) + (hash(k + z.seed, 41) < 0.5 ? 2 : 0)
        for (let v = top - bul + inset; v < bot + bul - inset; v++) put(u, v)
        continue
      }
      const col = Math.floor(d / S.column)
      if (col >= nCol) continue
      const a = da[col], b = db[col]
      if (!a && !b) continue
      // 길 밖으로 불룩 나온 정도 (덮은 만큼) — 설원에서 이어진 눈 더미
      const ba = a ? q2(a * S.bulge) + (hash(col + z.seed, 53) < 0.4 ? 2 : 0) : 0
      const bb = b ? q2(b * S.bulge) + (hash(col + z.seed, 67) < 0.4 ? 2 : 0) : 0
      const full = a + b >= W - 2 // 끝 가까이: 길 폭 전체가 덮임 (석재가 군데군데 남는 표현은 쓰지 않음)
      for (let v = top - ba; v < bot + bb; v++) {
        if (!full && v >= top + a && v < bot - b) continue // 드러난 석재 (가운데 줄)
        put(u, v)
      }
    }
  }
  return snow
}

// ── Road Geometry 1e) 경계석 방향 (지도 생성 때 한 번) ──
//  포장 바깥 ROAD.curb 도트 띠 + 그 바깥 한 줄(접촉 그림자 자리)의 각 도트가 "어느 쪽 경계석의 몇 번째 줄"인지.
//  o: 1 북쪽 경계석(길이 아래) · 2 남쪽(길이 위) · 3 서쪽(길이 오른쪽) · 4 동쪽(길이 왼쪽), d: 길에서 몇 번째 도트.
//  가까운 길을 곧게 먼저 찾고(직선), 없으면 대각선(볼록 모서리) → 모서리는 가로 경계석이 감싸 돌아 두 경계석이 겹치지 않음
function curbFrame(road, dRoad, ice, entry) {
  const K = ROAD.curb + 1
  const o = new Uint8Array(N), dd = new Uint8Array(N), ent = new Uint8Array(N)
  // 진입로가 아닌 포장을 먼저 찾음 → 골목 경계석이 진입로 양옆까지 끊김 없이 이어지고, 그 위쪽만 진입로 가장자리(경계석 없음)
  const atR = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && road[y * GW + x] && !entry[y * GW + x]
  const atE = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && road[y * GW + x]
  // [방향, 몇 번째 줄] — 곧은 방향 먼저, 없으면 대각선(볼록 모서리: 가로 경계석이 감싸 돎, 줄 = 두 거리 중 큰 값)
  const find = (x, y, at) => {
    for (let k = 1; k <= K; k++) {
      if (at(x, y + k)) return [1, k]
      if (at(x, y - k)) return [2, k]
      if (at(x + k, y)) return [3, k]
      if (at(x - k, y)) return [4, k]
    }
    for (let m = 1; m <= K; m++)
      for (let j = 1; j <= m; j++)
        for (const [a, b] of [[j, m], [m, j]]) {
          if (at(x - a, y + b) || at(x + a, y + b)) return [1, m]
          if (at(x - a, y - b) || at(x + a, y - b)) return [2, m]
        }
    return null
  }
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x, d = dRoad[i]
      if (!d || d > K || ice[i]) continue
      let f = find(x, y, atR)
      if (!f || f[1] > K - 1) { const fe = find(x, y, atE); if (fe) { f = fe; ent[i] = 1 } } // 골목 경계석 폭 안에 들지 않으면 진입로 가장자리
      if (f) { o[i] = f[0]; dd[i] = f[1] }
    }
  return { curbO: o, curbD: dd, curbEntry: ent }
}

// ── Road Geometry 1f) 경계석 주변 쌓인 눈 (A 얇은 적설 · B 설원에서 넘어온 눈 · C 모서리 눈더미) ──
//  포장의 바깥 가장자리를 방향별 "줄"로 보고(북쪽 가장자리면 같은 행), 줄을 slot 칸으로 나눠 칸마다 덮을지·얼마나 덮을지 정함.
//  칸 길이·덮음·두께는 (방향, 줄 위치, 칸 번호)의 고정 해시 → 확대·드래그·다시 그리기와 무관하게 늘 같은 자리·모양.
//  덮는 비율은 그 칸이 놓인 구역(ctx)에 따라: 사람이 많이 다니는 큰길·가게 문 앞은 적게, 골목 끝은 많이.
//  덩어리 양 끝은 계단으로 얇아지고, 연달아 덮인 칸은 하나의 긴 덩어리(칸마다 두께가 달라 계단). 물체 발치·NPC 동선은 피함.
function edgeSnow(geo, ctxRects, objs, tracks, slush, endHeaps = []) {
  const { road, ice, corners, stone } = geo
  const CW = ROAD.curb, S = EDGE_SNOW
  const acc = new Uint8Array(N)
  const at = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && road[y * GW + x]
  const PRI = ['door', 'end', 'shelter', 'plaza', 'main', 'alley']
  const ctxAt = (x, y) => {
    for (const t of PRI) if (ctxRects.some(([k, a, b, c, d]) => k === t && x >= a && x < c && y >= b && y < d)) return t
    return 'alley'
  }
  // 피할 곳: 물체 발치(가로등은 발치에 눈이 조금 쌓여도 됨) · NPC 동선·놀이터 웅덩이
  const keep = new Uint8Array(N)
  const mark = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0 | 0); y < Math.min(GH, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(GW, x1); x++) keep[y * GW + x] = 1 }
  objs.forEach((o) => {
    if (!o.spr || o.kind === 'shop' || o.kind === 'lamp' || o.deco === 'lights') return // 전구 줄은 공중에 걸림 (기둥은 lamp)
    const x0 = o.x - o.spr.ax
    mark(x0 - 2, o.y - Math.min(12, o.spr.h), x0 + o.spr.w + 2, o.y + 3)
  })
  tracks.forEach(({ pts }) => {
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k]
      mark(Math.min(ax, bx) - 5, Math.min(ay, by) - 5, Math.max(ax, bx) + 6, Math.max(ay, by) + 6)
    }
  })
  slush.forEach(([cx, cy, rx, ry]) => mark(cx - rx - 3, cy - ry - 3, cx + rx + 3, cy + ry + 3))
  const free = (x0, y0, x1, y1) => {
    for (let y = Math.max(0, y0); y < Math.min(GH, y1); y++) for (let x = Math.max(0, x0); x < Math.min(GW, x1); x++) if (keep[y * GW + x]) return false
    return true
  }
  // 줄 o(1 북 2 남 3 서 4 동), key(줄의 행 또는 열), along(줄 방향 좌표), n(길 가장자리에서 바깥쪽으로: 0 = 길 첫 줄, 1..CW 경계석, 그 밖 눈밭)
  const toXY = (o, key, along, n) => (o === 1 ? [along, key - n] : o === 2 ? [along, key + n] : o === 3 ? [key - n, along] : [key + n, along])
  const lines = new Map()
  const slotsOf = (o, key) => {
    const id = o * 4096 + key
    let L = lines.get(id)
    if (L) return L
    const ext = o <= 2 ? GW : GH
    const idx = new Int16Array(ext), list = []
    let pos = -Math.floor(hash(key * 3 + o, 5) * S.slot[1]), k = 0
    while (pos < ext) {
      const h = (m) => hash(key * 31 + o * 7 + m, k * 13 + m * 3)
      const len = S.slot[0] + Math.floor(h(1) * (S.slot[1] - S.slot[0] + 1))
      const a = pos, b = pos + len, mid = Math.round((a + b) / 2)
      const [mx, my] = toXY(o, key, mid, 0)
      const c = ctxAt(mx, my)
      // 덮일 확률을 줄 따라 천천히 오르내리게 (긴 적설 구간 / 긴 노출 구간)
      const wave = 0.35 + 1.3 * vn(mid, key * 0.5, S.cluster, 31 + o)
      const slot = { a, b, on: h(2) < Math.min(0.95, S.cover[c] * wave) }
      if (slot.on) {
        const thin = c === 'door' || h(3) < S.thin
        slot.cover = thin ? 1 + (c !== 'door' && h(4) < 0.5 ? 1 : 0) : CW + Math.floor(h(5) * (S.intrude[c] + 1))
        slot.out = (thin ? 2 : 1) + Math.floor(h(6) * (S.bulge - (thin ? 1 : 0)))
        // 덩어리가 닿을 영역이 물체 발치·동선과 겹치면 이 칸은 비움
        const [x0, y0] = toXY(o, key, a, CW + 1 - slot.cover), [x1, y1] = toXY(o, key, b - 1, CW + slot.out)
        if (!free(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1) + 1, Math.max(y0, y1) + 1)) slot.on = false
      }
      for (let t = Math.max(0, a); t < Math.min(ext, b); t++) idx[t] = list.length
      list.push(slot)
      pos = b; k++
    }
    L = { idx, list }
    lines.set(id, L)
    return L
  }
  const paintEdge = (o, key, along) => {
    const { idx, list } = slotsOf(o, key)
    const i = idx[along], sl = list[i]
    if (!sl.on) return
    const e = Math.min(list[i - 1]?.on ? Infinity : along - sl.a, list[i + 1]?.on ? Infinity : sl.b - 1 - along)
    const cover = Math.min(sl.cover, 1 + Math.floor(e / S.ramp) * 2), out = Math.min(sl.out, 1 + Math.floor(e / (S.ramp * 2)))
    for (let n = CW + 1 - cover; n <= CW + out; n++) {
      const [x, y] = toXY(o, key, along, n)
      if (x < 0 || y < 0 || x >= GW || y >= GH) continue
      const j = y * GW + x
      if (ice[j] || stone[j] || (n <= 0 ? !road[j] : n > CW && road[j])) continue
      acc[j] = 1
    }
  }
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      if (!road[y * GW + x] || geo.entry[y * GW + x]) continue // 가게 진입로 가장자리는 entranceSnow 가 맡음
      if (!at(x, y - 1)) paintEdge(1, y, x)
      if (!at(x, y + 1)) paintEdge(2, y, x)
      if (!at(x - 1, y)) paintEdge(3, x, y)
      if (!at(x + 1, y)) paintEdge(4, x, y)
    }
  // C 모서리 눈더미: 오목 모서리 일부에만 (가게 문 앞 제외), 2도트 단위 계단 둔덕 하나 — 원·구름 반복 아님
  const q2 = (v) => Math.round(v / 2) * 2
  for (const [x, y, qx, qy, , always] of [...corners, ...endHeaps.map(([x, y, qx, qy]) => [x, y, qx, qy, 0, true])]) {
    if (!always && (ctxAt(x, y) === 'door' || hash(x * 3 + 1, y * 5 + 2) >= S.cornerHeap)) continue
    const h = (m) => hash(x + m * 17, y * 3 + m)
    const rw = S.heap.rw[0] + Math.floor(h(1) * (S.heap.rw[1] - S.heap.rw[0] + 1))
    const rh = S.heap.rh[0] + Math.floor(h(2) * (S.heap.rh[1] - S.heap.rh[0] + 1))
    const cx = x + qx * (CW + 1), cy = y + qy * (CW + 1)
    if (!free(cx - rw, cy - rh, cx + rw, cy + rh)) continue
    for (let yy = cy - rh; yy < cy + rh; yy++) {
      const g = Math.floor((yy - (cy - rh)) / 2), rr = (g * 2 + 1 - rh) / rh
      const hw = q2(rw * Math.sqrt(Math.max(0, 1 - rr * rr))) + (hash(g + x, y + 7) < 0.4 ? 2 : 0)
      const shift = qx * (hash(g + y, x + 3) < 0.5 ? 2 : 0) // 줄마다 조금 어긋나 대칭이 되지 않게
      for (let xx = cx - hw + shift; xx < cx + hw + shift; xx++)
        if (xx >= 0 && yy >= 0 && xx < GW && yy < GH && !ice[yy * GW + xx] && !stone[yy * GW + xx]) acc[yy * GW + xx] = 1
    }
  }
  return { acc, ctxAt, keep }
}

// ── Road Geometry 1g) 진입로 옆 눈 — 사람이 드나드는 문 앞은 치워져 있고, 한쪽 가장자리·건물 발치 쪽에만 조금 남음 ──
//  직선·확장형 진입로마다 왼쪽/오른쪽 중 한쪽(고정 해시)만, 건물 발치 바로 아래 3~5줄에 석재 1줄 + 바깥 눈 2줄을 덮는 작은 눈.
//  위쪽 줄이 한 칸 더 넓은 계단 → 건물 발치 눈더미에서 흘러내린 모양. 문 축·도착 지점은 덮지 않음. 디딤돌은 건드리지 않음
function entranceSnow(acc, geo, buildings) {
  const { road, entry } = geo
  buildings.forEach((o) => {
    const e = o.store.entry || {}
    if (!o.store.lane || e.style === 'end' || e.style === 'stones') return
    const dx = doorX(o), F = o.y, h = hash(dx * 3, F)
    if (h > 0.75) return // 네 곳 중 하나는 깨끗하게 치운 문 앞
    const side = h < 0.375 ? -1 : 1, len = 3 + Math.floor(hash(dx, F * 7) * 3)
    // 그 줄에서 진입로 가장자리 (문 축에서 바깥으로 첫 비포장 칸)
    for (let r = 0; r < len; r++) {
      const y = F + 1 + r
      let x = dx
      while (road[y * GW + x + side] && entry[y * GW + x + side] && Math.abs(x - dx) < 40) x += side
      const bite = r < 2 ? 2 : 1 // 위쪽 두 줄은 석재 두 칸까지
      for (let k = -bite + 1; k <= 2; k++) acc[y * GW + x + side * k] = 1
    }
  })
}

// ── Road Geometry 2) 이음선 메우기 ──
//  칸 좌표 → 도트 반올림 때문에 맞닿아야 할 두 포장 사이에 1~몇 도트 눈 틈이 남으면,
//  그 틈 양쪽에 경계석이 생겨 "직사각형을 이어 붙인" 선이 보임 (예: 큰길 ↔ 크리스마스 광장).
//  가로·세로 한 줄씩 보며 양쪽이 모두 포장인 짧은 눈 구간(≤ gap)만 포장으로 채움 — 더 떨어진 영역은 잇지 않음
function closeSeams(road, gap) {
  const scan = (len, count, at) => {
    for (let k = 0; k < count; k++) {
      let last = -1
      for (let t = 0; t < len; t++) {
        if (!road[at(k, t)]) continue
        const run = t - last - 1
        if (last >= 0 && run > 0 && run <= gap) for (let u = last + 1; u < t; u++) road[at(k, u)] = 1
        last = t
      }
    }
  }
  scan(GW, GH, (y, x) => y * GW + x) // 가로 틈
  scan(GH, GW, (x, y) => y * GW + x) // 세로 틈
}

// ── Road Geometry 3) 연못 (2도트 단위 타원) — 포장에서 빼냄 ──
function pondMask() {
  const ice = new Uint8Array(N)
  for (const [x, z, rx, rz] of PONDS) {
    const cx = X(x), cy = Y(z), RX = rx * T, RY = rz * T
    for (let y = Math.floor(cy - RY); y <= cy + RY; y++)
      for (let xx = Math.floor(cx - RX); xx <= cx + RX; xx++) {
        const qx = xx - (xx & 1), qy = y - (y & 1)
        if (((qx + 1 - cx) / RX) ** 2 + ((qy + 1 - cy) / RY) ** 2 > 1) continue
        if (xx >= 0 && y >= 0 && xx < GW && y < GH) ice[y * GW + xx] = 1
      }
  }
  return ice
}

// 통합 도로 영역 — 지도 생성 때 한 번만 계산 (매 프레임 다시 계산하지 않음)
//  road: 포장 1/0 · steps: 문 앞 디딤돌 · ice: 연못 · dRoad: 포장까지 체비쇼프 거리(8방향 이웃 = 도트 단위 autotile 비트마스크와 같음)
export function buildRoadGeometry(buildings, objs = [], tracks = [], slush = []) {
  const road = new Uint8Array(N), steps = new Uint8Array(N), entry = new Uint8Array(N)
  const { zones, ctx, heaps } = paveStreets(road, buildings) // 길·광장·길 끝 마감 + 구역
  closeSeams(road, ROAD.seamGap)
  const corners = softenCorners(road, objs) // 교차로·광장 입구 안쪽 모서리 계단
  const stones = paveShopEntrances(road, steps, entry, buildings) // 가게 진입로 (STEP 05)
  closeSeams(road, ROAD.seamGap)
  const ice = pondMask()
  for (let i = 0; i < N; i++) if (ice[i]) { road[i] = 0; steps[i] = 0; entry[i] = 0 }
  for (let i = 0; i < N; i++) if (!road[i]) entry[i] = 0
  // 디딤돌 마스크 (포장 아님 — 경계석·눈 쌓임·환경 그림자가 건드리지 않게)
  const stone = new Uint8Array(N)
  for (const [x0, y0, w, h] of stones) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) stone[y * GW + x] = 1
  const dRoad = chebDist(road, 32)
  const at = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? 0 : road[y * GW + x])
  const geo = { road, steps, entry, stone, stones, ice, dRoad, at, corners, ...curbFrame(road, dRoad, ice, entry), ...paveStyles(road) }
  // 쌓인 눈 한 장 = 길 끝 눈 덮임(STEP 03) ∪ 경계석 주변 눈(A·B·C). 포장·이동 영역은 그대로
  const { acc, ctxAt, keep } = edgeSnow(geo, ctx, objs, tracks, slush, heaps)
  geo.keep = keep // 개발용 (?debug): 눈을 피하는 물체 발치·동선
  entranceSnow(acc, geo, buildings)
  const ends = coverEnds(road, zones)
  for (let i = 0; i < N; i++) if (ends[i]) acc[i] = 1
  geo.snow = acc
  geo.ctxAt = ctxAt
  return geo
}

// ── 공간별 바닥 무늬 (STEP 06) — 포장 마스크는 하나, 안쪽 무늬만 구역별로 ──
//  style: 0 길 석재(가로로 긴 직사각형) · 1 광장 정방형 · 2 테라스 소형 정방형 · 3 트리 둘레 팔각 띠 · 4 광장 입구 전환 석재 줄
//  styleBox[i]: 그 구역 무늬의 [석재 가로, 세로, 기준점 x, 기준점 y] — 월드 좌표에 고정 (확대·드래그와 무관)
function paveStyles(road) {
  const style = new Uint8Array(N), boxes = [null]
  const mark = (x0, y0, x1, y1, st, box, test) => {
    const k = boxes.push(box) - 1
    for (let y = Math.max(0, y0); y < Math.min(GH, y1); y++)
      for (let x = Math.max(0, x0); x < Math.min(GW, x1); x++) {
        const i = y * GW + x
        if (road[i] && (!test || test(x, y))) { style[i] = st; styleBox[i] = k }
      }
  }
  const styleBox = new Uint8Array(N)
  PLAZAS.filter((p) => p.pave).forEach((p) => {
    const [x0, y0, x1, y1] = [X(p.rect[0]), Y(p.rect[1]), X(p.rect[2]), Y(p.rect[3])]
    const { stone: S, edge: E, ring } = p.pave
    mark(x0 + E, y0, x1, y1, 1, [S, S, x0 + E, y0, p.pave.bond ? S >> 1 : 0])
    // 큰길과 맞닿는 쪽: 세로로 세운 좁은 석재 한 줄 (높이 없는 바닥 무늬 — 경계석 아님)
    mark(x0 - 1, y0, x0 + E, y1, 4, [E + 1, S, x0 - 1, y0])
    if (ring) {
      // 트리 발치 팔각 띠: 2도트 단위로 잰 팔각 거리 — 바깥 r, 안쪽 r-4 사이 (모서리는 2도트 계단)
      const cx = X(ring.at[0]), cy = Y(ring.at[1]), [a, b] = ring.r
      const oct = (x, y, A, B) => { const dx = Math.abs(Math.floor((x - cx) / 2) * 2 + 1), dy = Math.abs(Math.floor((y - cy) / 2) * 2 + 1); return Math.max(dx / A, dy / B, (dx / A + dy / B) / 1.4) }
      mark(cx - a - 2, cy - b - 2, cx + a + 2, cy + b + 2, 3, [4, 4, cx, cy], (x, y) => oct(x, y, a, b) <= 1 && oct(x, y, a - 4, b - 4) > 1)
      // 띠 안쪽: 작은 정방형 석재 (트리 발치 구역만 석재 규격이 다름 — 높이 차 없음)
      mark(cx - a, cy - b, cx + a, cy + b, 2, [6, 6, cx, cy], (x, y) => oct(x, y, a - 4, b - 4) <= 1)
    }
  })
  TERRACES.forEach((t) => {
    const [x0, y0, x1, y1] = [X(t.rect[0]), Y(t.rect[1]), X(t.rect[2]), Y(t.rect[3])]
    mark(x0, y0, x1, y1, 2, [t.stone, t.stone, x0, y0])
  })
  return { style, styleBox, styleBoxes: boxes }
}

// 개발용: 구역별로 경계석(바깥 줄) 길이 중 눈에 가려진 비율 — EDGE_SNOW.cover 조절할 때 확인
function logSnowCover(geo) {
  const CW = ROAD.curb, by = {}
  let tot = 0, cov = 0
  for (let i = 0; i < N; i++) {
    if (geo.curbD[i] !== CW || geo.ice[i]) continue
    const c = geo.ctxAt(i % GW, (i / GW) | 0), b = (by[c] ||= [0, 0])
    b[0]++; tot++
    if (geo.snow[i]) { b[1]++; cov++ }
  }
  const pct = (a, b) => Math.round((b / a) * 100) + '%'
  console.info('[ground] 경계석 눈 덮임', pct(tot, cov), Object.entries(by).map(([k, [a, b]]) => `${k} ${pct(a, b)}`).join(' · '))
}

// 개발용 검사: 아바타가 실제로 걷는 경로(출발점·가게 문 앞 사이 모든 최단 경로)가 포장 위에 있는지.
//  시각 영역(이 마스크)과 이동 영역(map.js 그래프)은 별개 데이터라 어긋나면 [ground] 경고
function checkPaths(geo) {
  const ends = ['S', ...Object.keys(NODES).filter((k) => k.startsWith('f_'))]
  const off = new Set()
  for (const a of ends)
    for (const b of ends) {
      if (a >= b) continue
      const pts = findPath(a, b)
      for (let s = 1; s < pts.length; s++) {
        const [ax, az] = pts[s - 1], [bx, bz] = pts[s]
        const n = Math.max(1, Math.ceil(Math.hypot(X(bx) - X(ax), Y(bz) - Y(az)) / 2))
        for (let k = 0; k <= n; k++) {
          const x = X(ax + (bx - ax) * (k / n)), y = Y(az + (bz - az) * (k / n))
          const i = y * GW + x
          if ((!geo.at(x, y) && !geo.at(x, y - 1) && !geo.stone[i] && !geo.stone[i - GW]) || geo.snow[i]) { off.add(`${a}→${b}`); break }
        }
      }
    }
  if (off.size) console.warn('[ground] 포장 밖(또는 눈 덮인 끝)으로 지나는 걷기 경로:', [...off].join(', '))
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
    for (const [cx, cy, rx, ry, cap = 1] of zones) v = Math.max(v, Math.min(cap, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)) // cap: 이음 띠는 바깥색만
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
      const col = v > 0.55 ? G.slushWet : G.slush // 젖은 안쪽은 놀이기구 바로 밑의 작은 덩어리만 (STEP 06.5: 0.32 → 0.55, 회색 발판처럼 보이지 않게)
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

// ── 레이어 01: 설원 + 얼음 연못 ──
function paintSnowBase(out, geo, P) {
  const { ice } = geo
  const I = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && ice[y * GW + x]
  out.fill(P.snow)
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      if (!ice[y * GW + x]) continue
      out[y * GW + x] = !I(x, y - 2) ? P.iceHi : !I(x, y + 2) || !I(x + 2, y) || !I(x - 2, y) ? P.iceRim : P.ice
    }
}

// ── 레이어 02: 통합 포장 바탕 — 겹친 길·광장·진입로도 한 면 (한 번만 칠함) ──
function paintRoadBase(out, geo, P) {
  const { road } = geo
  for (let i = 0; i < N; i++) if (road[i]) out[i] = P.stone
}

// ── 레이어 03: 석재 패턴 ──
//  지도 전체 월드 좌표(ROAD.origin 기준)의 석재 격자 하나를 가로·세로 길·광장·진입로가 공유 → 교차로에서 끊기거나 회전하지 않음
//  석재 한 장 = BW×BH 칸, 줄눈은 칸의 위·왼쪽 1도트, 줄마다 반 장 엇갈림(running bond)
//  색·흔적은 석재 번호(bx, ry)의 고정 해시 → 카메라·프레임·재생성과 무관하게 같은 석재는 늘 같은 색 (Math.random 없음)
//  바깥 테두리 바로 안쪽 줄눈은 생략: 경계석과 줄눈이 겹쳐 테두리가 두 줄로 두꺼워 보이지 않게
const STONE_LADDER = ['stoneShadow', 'stoneDark', 'stoneMid', 'stone', 'stoneLight', 'stoneHi'] // 어두운 → 밝은
const STONE_SEED = MAP_SEED & 1023

// 석재 한 장의 원래 톤 (분포 ROAD.tones)
function rawTone(bx, ry) {
  const h = hash(bx * 2 + STONE_SEED, ry * 3 + 17)
  let acc = 0
  for (const k in ROAD.tones) { acc += ROAD.tones[k]; if (h < acc) return k }
  return 'stone'
}

// 실제 톤: 밝은·어두운 석재가 왼쪽 이웃이나 바로 윗줄 석재와 같은 톤으로 붙으면 기본색으로 (덩어리·체크무늬 방지)
//  중간 석재는 기본색과 거의 같아 그대로 둠
function stoneTone(bx, ry) {
  const t = rawTone(bx, ry)
  if (t === 'stone' || t === 'stoneMid') return t
  const [BW] = ROAD.brick, sh = (r) => (r & 1) * (BW >> 1)
  const above = Math.floor((bx * BW - sh(ry) + sh(ry - 1)) / BW) // 윗줄에서 이 석재 왼쪽 끝 위에 놓인 석재
  return rawTone(bx - 1, ry) === t || rawTone(above, ry - 1) === t ? 'stone' : t
}

// 표면 흔적 (전체의 ROAD.wear 만큼, 석재 면 안 1도트 단위): 0 짧은 마모 · 1 모서리 이 빠짐 · 2 닳아 밝아진 자국
function stoneWear(bx, ry) {
  const h = hash(bx + 911 + STONE_SEED, ry * 7 + 5)
  return h < ROAD.wear ? Math.floor((h / ROAD.wear) * 3) : -1
}

// 광장·테라스·장식 띠 석재 (STEP 06): 줄을 엇갈리지 않는 정방형(또는 좁은 직사각형) — 길 석재와 같은 팔레트·줄눈·하이라이트·그림자 규칙
//  줄눈은 칸의 위·왼쪽 1도트 (바깥 가장자리 바로 안쪽은 생략), 면: 윗줄 왼쪽 하이라이트 · 아랫줄 오른쪽 그림자. 톤은 석재 번호의 고정 해시
//  3 트리 둘레 띠: 4도트 작은 석재, 한 단 밝은 톤 (높이 없는 바닥 무늬 — 단상·발판처럼 보이지 않게 대비는 낮게)
function squareStone(x, y, st, [SW, SH, OX, OY, bond = 0], at, P, shades) {
  const gy = y - OY, by = Math.floor(gy / SH), gx = x - OX + (by & 1) * bond, bx = Math.floor(gx / SW), u = gx - bx * SW, v = gy - by * SH // bond: 줄마다 엇갈림
  if ((v === 0 && at(x, y - 1) && at(x, y + 1)) || (u === 0 && at(x - 1, y) && at(x + 1, y))) return P.stoneJoint
  const fu = Math.max(0, u - 1), fv = Math.max(0, v - 1), FW = SW - 1, FH = SH - 1
  if (st === 3) return fv === 0 && fu < FW - 1 ? P.stone : P.stoneDark // 트리 둘레 띠: 바닥보다 한 단 어두운 석재 (윗줄만 기본색)
  const seed = st * 977
  let t = rawTone(bx * 3 + seed, by * 5 + seed)
  if (t !== 'stone' && t !== 'stoneMid' && (rawTone((bx - 1) * 3 + seed, by * 5 + seed) === t || rawTone(bx * 3 + seed, (by - 1) * 5 + seed) === t)) t = 'stone'
  const [face, hi, lo] = shades[t]
  if (fv === 0 && fu < FW - 3) return hi
  if (fv === FH - 1 && fu >= 2) return lo
  if (st === 4 && fu === FW - 1) return P.stoneMid // 전환 줄: 오른쪽 한 줄 살짝 어둡게 (광장 석재와 구분)
  return face
}

function paintPavement(out, geo, P) {
  const { road, steps, at, style, styleBox, styleBoxes } = geo
  const [BW, BH] = ROAD.brick, [OX, OY] = ROAD.origin
  const FW = BW - 1, FH = BH - 1 // 석재 면 크기 (줄눈 제외)
  // 톤별 [면, 하이라이트, 그림자] — 사다리에서 한두 단 위·아래 (빛은 왼쪽 위)
  const shades = {}
  for (const k in ROAD.tones) {
    const i = STONE_LADDER.indexOf(k)
    shades[k] = [P[k], P[STONE_LADDER[Math.min(i + 2, 5)]], P[STONE_LADDER[Math.max(i - 2, 0)]]]
  }
  const memo = new Map()
  for (let y = 0; y < GH; y++) {
    const gy = y - OY, ry = Math.floor(gy / BH), v = gy - ry * BH, shift = (ry & 1) * (BW >> 1)
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x
      if (!road[i]) continue
      if (style[i]) { out[i] = squareStone(x, y, style[i], styleBoxes[styleBox[i]], at, P, shades); continue }
      const gx = x - OX + shift, bx = Math.floor(gx / BW), u = gx - bx * BW
      if ((v === 0 && at(x, y - 1) && at(x, y + 1)) || (u === 0 && at(x - 1, y) && at(x + 1, y))) { out[i] = P.stoneJoint; continue }
      const fu = Math.max(0, u - 1), fv = Math.max(0, v - 1) // 석재 면 안 좌표 (생략된 줄눈 자리는 면으로)
      // 석재 한 장의 톤·흔적은 한 번만 계산 (같은 석재의 픽셀들이 공유)
      const key = ry * 4096 + bx
      let st = memo.get(key)
      if (!st) { st = [shades[stoneTone(bx, ry)], stoneWear(bx, ry), hash(bx, ry + 3)]; memo.set(key, st) }
      const [[face, hi, lo], w, wh] = st
      let col = face
      if (fv === 0 && fu < ROAD.hiLen) col = hi
      else if (fv === FH - 1 && fu >= ROAD.loFrom) col = lo
      if (w >= 0 && FH >= 3) {
        const mid = FH >> 1, at0 = 2 + Math.floor(wh * (FW - 4))
        if (w === 0 && fv === mid && (fu === at0 || fu === at0 + 1)) col = lo // 짧은 마모 (2도트)
        else if (w === 1 && fv === 0 && fu === FW - 1) col = lo // 오른쪽 위 모서리 이 빠짐 (1도트)
        else if (w === 2 && fv === mid && fu >= at0 && fu < at0 + 2) col = hi // 닳아 밝아진 자국
      }
      out[i] = col
    }
  }
}

// ── 레이어 03b: 가게 진입로 마감 — 문 앞 석재 디딤판(sill) · 디딤돌 (같은 석재 색, 빛은 왼쪽 위) ──
//  디딤판: 윗줄 하이라이트 · 가운데 밝은 석재 · 아랫줄 그림자 (흰 발판 아님, 문 폭 정도)
//  디딤돌: 눈 위 석재 한 장씩 — 윗줄 왼쪽 하이라이트, 아랫줄 그림자, 바로 아래 눈에 1도트 접촉 그림자
function paintEntrances(out, geo, P) {
  const { steps, stones } = geo
  const sill = [0, P.stoneHi, P.stoneLight, P.stoneShadow]
  for (let i = 0; i < N; i++) if (steps[i]) out[i] = sill[steps[i]]
  for (const [x0, y0, w, h] of stones)
    for (let y = y0; y <= y0 + h; y++)
      for (let x = x0; x < x0 + w; x++) {
        const i = y * GW + x, r = y - y0
        if (r === h) { if (x > x0) out[i] = P.snowContact; continue } // 접촉 그림자 (오른쪽 아래로)
        out[i] = r === 0 ? (x - x0 < w - 3 ? P.stoneHi : P.stone) : r === h - 1 ? (x - x0 > 1 ? P.stoneShadow : P.stoneMid) : x === x0 + w - 1 ? P.stoneMid : P.stone
      }
}

// ── 레이어 04~06: 경계석 — 합쳐진 포장이 설원과 맞닿는 바깥에만, 개별 석재 블록이 이어진 낮은 턱 ──
//  04 접촉 그림자(빛은 왼쪽 위 → 그림자는 아래·오른쪽): 북·서쪽 경계석은 길 첫 줄에, 남·동쪽 경계석은 눈밭 첫 줄에 (전체를 두르지 않음)
//  05 측면·모서리 · 06 윗면·하이라이트·줄눈. 블록 길이 CURB.block, 줄눈은 줄마다 시작점이 달라 위아래·좌우가 맞춰지지 않음
//  교차로·광장 입구 같은 포장끼리 맞닿는 곳은 포장 안쪽이라 경계석이 생기지 않음 (STEP 01)
function paintCurb(out, geo, P) {
  const { road, steps, curbO, curbD, curbEntry } = geo
  const CW = ROAD.curb, L = CURB.block
  // 04 접촉 그림자
  for (let y = 1; y < GH - 1; y++)
    for (let x = 1; x < GW - 1; x++) {
      const i = y * GW + x
      if (road[i]) {
        if (steps[i]) continue
        if ((curbO[i - GW] === 1 && curbD[i - GW] === 1 && !curbEntry[i - GW]) || (curbO[i - 1] === 3 && curbD[i - 1] === 1 && !curbEntry[i - 1])) out[i] = P.stoneShadow
      } else if (curbD[i] === CW + 1 && (curbO[i] === 2 || curbO[i] === 4) && !curbEntry[i]) out[i] = P.snowContact
    }
  // 05·06 경계석 블록
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x, o = curbO[i], d = curbD[i]
      if (!o || d > CW || curbEntry[i]) continue // 가게 진입로 가장자리: 경계석 없이 석재와 눈이 바로 맞닿음
      const horiz = o <= 2, along = horiz ? x : y
      const key = o === 1 ? y + d : o === 2 ? y - d : o === 3 ? x + d : x - d // 이 경계석 줄이 붙은 길 가장자리
      const off = Math.floor(hash(key * 3 + o, 77) * L)
      const blk = Math.floor((along + off) / L), u = along + off - blk * L
      // 이 도트의 역할: 하이라이트 / 윗면 / 측면(가로) / 모서리(세로)
      const role = o === 1 ? (d === CW ? 'hi' : d === 1 ? 'side' : 'top')
        : o === 2 ? (d === 1 ? 'hi' : d === CW ? 'side' : 'top')
          : o === 3 ? (d === CW ? 'hi' : d === 1 ? 'base' : 'top')
            : (d === 1 ? 'hi' : d === CW ? 'base' : 'top')
      let col
      if (u === 0) col = role === 'side' ? P.curbShadow : P.curbJoint
      else if (role === 'hi') col = P.curbHi
      else if (role === 'side') col = P.curbSide
      else if (role === 'base') col = P.curbBase
      else col = hash(blk * 7 + o, key) < CURB.topAlt ? P.curbTopAlt : P.curbTop
      out[i] = col
    }
}

// ── 레이어 07·08: 쌓인 눈 (경계석 주변 A·B·C + 길 끝 눈 덮임) — 불투명 도트, 설원 눈더미 그림(driftSprite)과 같은 화풍 ──
//  표면 = 눈더미 윗면색(가장 밝은 눈) · 아랫줄 = 눈더미 아랫단색(청회) · 그 위 한 줄 = 옅은 측면 · 길 쪽 오른쪽 가장자리 = 측면 그늘
//  07 접촉 그림자: 눈 덩어리 바로 아래·오른쪽의 석재·경계석 도트 (빛은 왼쪽 위)
//  덮인 경계석·줄눈은 다시 그리지 않음. 눈밭 쪽 가장자리엔 외곽선을 두지 않아 설원에서 그대로 이어져 나온 눈 더미로 보임
function paintAccumSnow(out, geo, P) {
  const { snow, road, dRoad } = geo, CW = ROAD.curb
  const pave = (i) => road[i] || (dRoad[i] >= 1 && dRoad[i] <= CW)
  // 접촉 그림자 (STEP 06.5: 눈밭 위로 나온 덩어리도 아래 1줄 — 설원 눈더미 그림과 같은 땅 그늘색)
  for (let i = GW; i < N - GW; i++) {
    if (snow[i]) continue
    if (pave(i)) { if (snow[i - GW] || snow[i - 1]) out[i] = P.snowContact }
    else if (snow[i - GW]) out[i] = P.snowShade
  }
  for (let i = 2 * GW; i < N - 2 * GW; i++) {
    if (!snow[i]) continue
    let col = P.snowTop
    if (!snow[i + GW]) col = P.snowShade // 앞면 아랫단 (땅에 닿는 줄)
    else if (!snow[i + 2 * GW] && snow[i - GW]) col = P.snowSide // 아랫단 바로 위 — 두 단 앞면 (높이 3 이상인 곳만)
    else if (!snow[i + 1]) col = P.snowSide // 오른쪽 면 그늘 (빛은 왼쪽 위) — 길 쪽·눈밭 쪽 모두 (STEP 06.5: 덩어리 입체감)
    out[i] = col
  }
}

export function drawGround({ objs, buildings, lamps, tracks = [], slush = [] }) {
  const cv = canvas(GW, GH)
  const g = cv.getContext('2d')
  const geo = buildRoadGeometry(buildings, objs, tracks, slush)
  if (import.meta.env?.DEV) { checkPaths(geo); logSnowCover(geo); cv.geo = geo } // ?debug 에서 window.__pixel.world.ground.geo 로 확인
  const { road, ice, dRoad } = geo
  const img = g.createImageData(GW, GH)
  const out = new Uint32Array(img.data.buffer)
  const P = {}
  for (const k in G) P[k] = u32(G[k])
  paintSnowBase(out, geo, P) // 01
  paintRoadBase(out, geo, P) // 02
  paintPavement(out, geo, P) // 03
  paintEntrances(out, geo, P) // 03b
  paintCurb(out, geo, P) // 04~06
  paintAccumSnow(out, geo, P) // 07~08
  g.putImageData(img, 0, 0)

  // ── 레이어 05: 환경 디테일 (포장 위에는 그리지 않음 — set) ──
  const { stone } = geo
  const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < GW && y < GH && !road[y * GW + x] && !ice[y * GW + x] && !stone[y * GW + x]) { g.fillStyle = col; g.fillRect(x, y, 1, 1) } }
  const setAny = (x, y, col) => { if (x >= 0 && y >= 0 && x < GW && y < GH && !ice[y * GW + x] && !stone[y * GW + x]) { g.fillStyle = col; g.fillRect(x, y, 1, 1) } }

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
          if (k === 0) setAny(x0 + x, by, road[by * GW + x0 + x] ? G.stoneShadow : o.kind === 'shop' ? G.contact : G.snowDeep) // 벽이 땅에 닿는 1도트 (석재 위에선 석재 그림자색 — 진입로를 가로지르는 청회색 줄이 문턱처럼 보이지 않게)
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
