// 도트 마을 월드 — 바닥(정적 큰 캔버스) + 위에 세우는 물체(가게·나무·소품) 목록
//  모든 배치는 data/villageLayout.js 에 직접 적은 좌표 그대로 (무작위 대량 배치 없음).
//  무작위는 바닥 질감(돌 판석 톤, 길 가장자리 눈)에만, 고정 씨앗(MAP_SEED)으로.
//  원칙: 가게가 주인공 → 길·광장은 낮은 대비의 판석, 눈밭은 무늬 없이 맑게,
//        나무는 경계·뒤편에 작은 군집으로, 소품은 목적 있는 몇 자리에만.
import { MAP_W, MAP_H, STREETS, PLAZAS, distToStreets, rectDist } from '../data/map.js'
import { STORES } from '../data/stores.js'
import { TREES, PROPS, NPCS, HOUSES, LIGHTS, TRAILS } from '../data/villageLayout.js'
import { C } from './colors.js'
import { rng, mirror } from './draw.js'
import { MAP_SEED, PIXEL_UNIT, SHOP, TREE, VIEW, HOUSE } from './design.js'
import * as S from './sprites.js'
import { drawGround } from './ground.js'

export const T = PIXEL_UNIT
export const GW = MAP_W * T, GH = MAP_H * T
export const X = (x) => Math.round((x + MAP_W / 2) * T)
export const Y = (z) => Math.round((z + MAP_H / 2) * T)
const WX = (px) => px / T - MAP_W / 2, WZ = (py) => py / T - MAP_H / 2

// 카메라가 움직일 수 있는 범위 (px): 길·광장·가게가 있는 곳 + 여백
export const CONTENT = (() => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  const grow = ([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
  STREETS.forEach((s) => s.pts.forEach(grow))
  PLAZAS.forEach((p) => { grow([p.rect[0], p.rect[1]]); grow([p.rect[2], p.rect[3]]) })
  STORES.forEach((s) => s.door && grow([s.door[0], s.door[1] - 5]))
  PROPS.forEach(([k, x, z]) => (k === 'subway' || k === 'hongsalmun') && grow([x, z + 4])) // 아래 모서리 경복궁역·사직단이 버튼에 가리지 않게 끌어 볼 수 있게
  const m = VIEW.bounds
  return { x0: Math.max(0, X(x0 - m)), x1: Math.min(GW, X(x1 + m)), y0: Math.max(0, Y(z0 - m - VIEW.boundsTop)), y1: Math.min(GH, Y(z1 + m)) }
})()


// 나무 군집 구도 (칸 오프셋, 앞=+z) — 삼각형·비대칭, 일렬 없음. n 그루만큼 앞에서부터 사용
const CLUSTER = [
  [[0, 0], [1.5, 0.5], [0.6, -1.1], [-1.3, 0.7], [2.4, -0.8]],
  [[0, 0], [-1.6, 0.4], [0.9, 0.9], [-0.6, -1.1], [1.8, -0.6]],
  [[0, 0], [1.2, -0.9], [2.1, 0.4], [-1.1, -0.5], [0.9, 1.0]],
]

// ── 물체 배치 ──
function placeObjects() {
  const objs = []
  const add = (kind, spr, x, z, extra) => { const o = { kind, spr, x: X(x), y: Y(z), ...extra }; objs.push(o); return o }
  const warn = (...a) => import.meta.env?.DEV && console.warn('[world]', ...a)

  // 1) 가게: 그림 속 실제 문(doorX)이 레이아웃의 문 좌표에 오도록
  const buildings = STORES.filter((s) => s.door).map((s) => {
    const spr = S.shopSprite(s)
    const doorPx = Math.round((spr.doorX ?? 0.5) * spr.w)
    const o = { kind: 'shop', store: s, spr, x: X(s.door[0]) - (doorPx - spr.ax), y: Y(s.door[1]) }
    if (spr.icon) o.postcard = [Math.round(spr.w * 0.28), -Math.round(spr.h * 0.3)]
    objs.push(o)
    return o
  })
  // 가게 그림이 실제로 차지하는 사각형 (칸)
  const shopRects = buildings.map((o) => ({ x0: WX(o.x - o.spr.ax), x1: WX(o.x - o.spr.ax + o.spr.w), z0: WZ(o.y - o.spr.ay), z1: WZ(o.y) + 0.2, o }))
  shopRects.forEach((a, i) => shopRects.slice(i + 1).forEach((b) => {
    if (a.x0 < b.x1 + SHOP.gap && b.x0 < a.x1 + SHOP.gap && a.z0 < b.z1 && b.z0 < a.z1) warn('가게가 너무 가까움:', a.o.store.id, b.o.store.id)
  }))
  shopRects.forEach((r) => { if (distToStreets((r.x0 + r.x1) / 2, r.z0 + 1) < 0 || distToStreets(r.x0 + 0.3, r.z1 - 0.6) < 0 || distToStreets(r.x1 - 0.3, r.z1 - 0.6) < 0) warn('가게가 길을 덮음:', r.o.store.id) })
  const shopDist = (x, z) => Math.min(...shopRects.map((r) => rectDist(x, z, r.x0, r.z0, r.x1, r.z1)))
  const lanes = STORES.filter((s) => s.lane).map((s) => [s.entrance[0], s.lane[0], s.lane[1]]) // 진입로는 실제 출입문 기준
  const onLane = (x, z, pad) => lanes.some(([lx, z0, z1]) => Math.abs(x - lx) < SHOP.apron / 2 + pad && z > z0 - pad && z < z1 + pad)

  // 2) 가게 발치 눈더미: 문 반대쪽 모서리에 하나 (가게마다 크기만 다르게)
  const dr = rng(MAP_SEED ^ 0xd21f7)
  buildings.forEach((o, i) => {
    const away = (o.spr.doorX ?? 0.5) < 0.5 ? 1 : -1
    const w = 12 + ((dr() * 7) | 0)
    objs.push({ kind: 'drift', spr: S.driftSprite(w, (i + 1) * 977), x: Math.round(o.x + away * (o.spr.w * 0.5 - w * 0.3)), y: o.y + 2 })
  })

  // 2.5) 서촌 주택 (villageLayout HOUSES) — 배경 건물. 가게(buildings)와 달리 탭·도장과 연결하지 않음
  const HOUSE_SPR = {
    hanok: () => S.hanokHouseSprite(), hanokWall: () => S.hanokHouseSprite({ wall: true }), hanokLit: () => S.hanokHouseSprite({ lit: true }),
    villa: () => S.brickHouseSprite({ floors: 3, tone: 'red', tank: true, lit: 3 }), villaBrown: () => S.brickHouseSprite({ floors: 3, tone: 'brown', lit: 2 }),
    brick: () => S.brickHouseSprite({ floors: 2, tone: 'red', terrace: true, lit: 1 }), brickBrown: () => S.brickHouseSprite({ floors: 2, tone: 'brown', terrace: true }),
  }
  const houseCache = {}
  const houseRects = []
  HOUSES.forEach(([type, x, z, flip = 1]) => {
    const key = type + flip
    const spr = (houseCache[key] ||= flip < 0 ? mirror(HOUSE_SPR[type]()) : HOUSE_SPR[type]())
    const o = add('house', spr, x, z)
    const r = { x0: WX(o.x - spr.ax), x1: WX(o.x - spr.ax + spr.w), z0: WZ(o.y - spr.ay), z1: z, type }
    const pad = HOUSE.roadClear
    // 길·광장·디딤판: 집 바닥 띠(아래 1칸)와 몸통 가운데가 길에서 떨어져 있어야
    if ([[r.x0, r.z1], [r.x1, r.z1], [(r.x0 + r.x1) / 2, r.z1], [r.x0, (r.z0 + r.z1) / 2], [r.x1, (r.z0 + r.z1) / 2]].some(([px, pz]) => distToStreets(px, pz) < pad)
      || PLAZAS.some((p) => rectDist((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, ...p.rect) < (r.x1 - r.x0) / 2 + pad)) warn('주택이 길·광장에 붙음:', type, x, z)
    if (onLane(x, z, 1)) warn('주택이 가게 디딤판을 막음:', type, x, z)
    for (const b of shopRects) if (r.x0 < b.x1 + HOUSE.shopClear && b.x0 < r.x1 + HOUSE.shopClear && r.z0 < b.z1 + HOUSE.shopClear && b.z0 < r.z1 + HOUSE.shopClear) warn('주택이 가게에 너무 가까움:', type, x, z, b.o.store.id)
    for (const h of houseRects) if (r.x0 < h.x1 + HOUSE.gap && h.x0 < r.x1 + HOUSE.gap && r.z0 < h.z1 - 1 && h.z0 < r.z1 - 1 && Math.abs(r.z1 - h.z1) < 1.5) warn('주택끼리 겹침:', type, x, z, h.type)
    houseRects.push(r)
  })
  // 점(발치)이 집 그림 안(아래 여백 pad 포함)에 들어가는지 — 나무·소품·NPC 가 집을 가리거나 집 안에 서지 않게
  const inHouse = (x, z, w = 0, pad = 0.2) => houseRects.some((r) => x + w > r.x0 - pad && x - w < r.x1 + pad && z > r.z0 && z < r.z1 + pad + 0.6)

  // 3) 나무 군집 (villageLayout TREES) — 길·디딤판·가게 둘레는 건너뜀
  const pines = [S.pineSprite(TREE.pine[0]), S.pineSprite(TREE.pine[1]), S.pineSprite(TREE.pine[2])]
  const rounds = [S.roundTreeSprite(0), S.roundTreeSprite(1)]
  const bushes = [S.bushSprite(false), S.bushSprite(true)]
  const treeOK = (x, z, spr) => {
    const w = spr.w / T / 2, h = spr.h / T
    if (Math.abs(x) > MAP_W / 2 - 0.5 || Math.abs(z) > MAP_H / 2 - 0.2) return false
    if (distToStreets(x, z) < TREE.roadClear || distToStreets(x, z - h * 0.6) < 0.4 || distToStreets(x - w, z - 0.3) < 0.3 || distToStreets(x + w, z - 0.3) < 0.3) return false
    if (onLane(x, z, 1)) return false
    // 가게 앞(아래)·옆은 넉넉히, 가게 뒤(위)는 붙어도 됨 — 건물 뒤편 나무
    for (const r of shopRects) {
      const behind = z < r.z0 + (r.z1 - r.z0) * 0.55
      const pad = behind ? TREE.shopClearBehind : TREE.shopClear
      if (x + w > r.x0 - pad && x - w < r.x1 + pad && z > r.z0 - 0.3 && z - h < r.z1 + pad) return false
    }
    return true
  }
  let dropped = 0
  const houseDropped = []
  TREES.forEach(([cx, cz, n, type, flip = 1], ci) => {
    const lay = CLUSTER[ci % CLUSTER.length]
    const r = rng(MAP_SEED + ci * 131)
    let front = null
    for (let k = 0; k < Math.min(n, lay.length); k++) {
      const [ox, oz] = lay[k]
      const x = cx + ox * flip + (r() - 0.5) * 0.2, z = cz + oz + (r() - 0.5) * 0.15
      const round = type === 'round' || (type === 'mixed' && k % 2 === 1)
      const spr = round ? rounds[(ci + k) % 2] : pines[(ci + k * 2) % 3]
      if (!treeOK(x, z, spr)) { dropped++; continue }
      if (inHouse(x, z, spr.w / T / 2 - 0.3)) { houseDropped.push([+x.toFixed(1), +z.toFixed(1)]); continue }
      add('tree', spr, x, z)
      if (!front || z > front[1]) front = [x, z]
    }
    // 발치 관목 (군집 셋 중 하나 정도)
    if (front && n >= 3 && ci % 3 === 0) {
      const bx = front[0] + 1.0 * flip, bz = front[1] + 0.35
      if (treeOK(bx, bz, bushes[0]) && !inHouse(bx, bz, 0.4)) add('bush', bushes[ci % 2], bx, bz)
    }
  })
  if (dropped) warn('길·가게와 겹쳐 빠진 나무:', dropped)
  if (houseDropped.length) warn('주택과 겹쳐 빠진 나무:', JSON.stringify(houseDropped))

  // 4) 소품 (villageLayout PROPS) — 정해진 자리에만
  const SPR = {
    lamp: () => S.festiveLampSprite(false), lampBanner: () => S.festiveLampSprite(true), bench: () => S.benchSprite(),
    snowman: () => S.snowmanSprite(0), snowman2: () => S.snowmanSprite(1), sign: () => S.signpostSprite(), fence: () => S.fenceSprite(),
    xmas: () => S.plazaTreeSprite(), gift: () => S.giftSprite(C.roof, C.snowHi),
    gift2: () => S.giftSprite(C.sky, C.roof), table: () => S.outdoorTableSprite(0), table2: () => S.outdoorTableSprite(1), table3: () => mirror(S.outdoorTableSprite(2)), bistro: () => S.bistroSetSprite(), subway: () => S.subwaySprite(), hongsalmun: () => S.hongsalmunSprite(), ribbonPine: () => S.ribbonPineSprite(), rock: () => S.buriedRockSprite(0),
  }
  const cache = {}
  const lamps = []
  PROPS.forEach(([kind, x, z]) => {
    const spr = (cache[kind] ||= SPR[kind]())
    if ((shopDist(x, z) < 0.3 && kind !== 'bistro') || onLane(x, z, 0.2)) warn('소품이 가게·입구를 가림:', kind, x, z) // bistro = 일부러 가게 바로 앞에 붙임
    if (inHouse(x, z)) warn('소품이 주택과 겹침:', kind, x, z)
    add(kind === 'lampBanner' ? 'lamp' : kind.startsWith('table') ? 'table' : kind, spr, x, z)
    if (kind.startsWith('lamp')) lamps.push([x, z])
  })

  // 5) 마을 사람들 (villageLayout NPCS) — 물체 하나씩 y 순서에 섞여 그려지고, PixelMap 이 매 프레임 o.anim(t) 로 모습·위치를 정함
  const N = S.npcSprites()
  const npc = (x, z, anim, cull = 24) => { if (distToStreets(x, z) < 0.2 && !PLAZAS.some((p) => rectDist(x, z, ...p.rect) < 0)) warn('NPC 가 길 위:', x, z); if (inHouse(x, z)) warn('NPC 가 주택과 겹침:', x, z); return add('npc', N.kidA.left[0], x, z, { anim, cull }) }
  const frameAt = (t, fps, n) => Math.floor(t * fps) % n
  // 눈 위 흔적 (ground.js 가 바닥에 미리 찍음): 동선 발자국 + 아이들 놀이터의 밟혀 녹은 얼룩
  const tracks = [] // { pts: [[x, y]…] (px, 꺾은선), foot: 'shoe'|'kid'|'paw', lanes: [옆 오프셋…] }
  const slush = [] // [cx, cy, rx, ry] (px) — 겹치는 타원들을 합친 영역이 얼룩
  const trail = (xa, xb, y, foot, lanes = [0]) => tracks.push({ pts: [[Math.min(xa, xb), y], [Math.max(xa, xb), y]], foot, lanes })
  // 가장 가까운 길·광장 가장자리 점 (칸) — 사각형에 가두면 바깥 점의 최근접점
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const nearestRoad = (x, z) => {
    let best = null, bd = Infinity
    const see = (px, pz) => { const d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = [px, pz] } }
    STREETS.forEach((s) => {
      for (let i = 0; i < s.pts.length - 1; i++) {
        const [a, b] = [s.pts[i], s.pts[i + 1]]
        see(clamp(x, Math.min(a[0], b[0]) - s.half, Math.max(a[0], b[0]) + s.half), clamp(z, Math.min(a[1], b[1]) - s.half, Math.max(a[1], b[1]) + s.half))
      }
    })
    PLAZAS.forEach((p) => see(clamp(x, p.rect[0], p.rect[2]), clamp(z, p.rect[1], p.rect[3])))
    return best
  }
  // 길가에서 걸어 들어온 발자국: 가장 가까운 길 가장자리 → 목적지(칸), 살짝 구불구불. stop = 목적지 앞에서 멈추는 거리(칸)
  const walkIn = (x, z, foot = 'kid', lanes = [0], stop = 0.4, seed = 0) => {
    const [rx, rz] = nearestRoad(x, z)
    const L = Math.hypot(x - rx, z - rz)
    if (L < 0.8) return
    const ux = (x - rx) / L, uz = (z - rz) / L, ex = x - ux * stop, ez = z - uz * stop
    const pts = [[X(rx), Y(rz)]]
    const wob = [0.33, 0.66].map((f, k) => (Math.sin(seed * 2.3 + k * 1.9) * 0.35) * Math.min(1, L / 4))
    ;[0.33, 0.66].forEach((f, k) => pts.push([X(rx + (ex - rx) * f - uz * wob[k]), Y(rz + (ez - rz) * f + ux * wob[k])]))
    pts.push([X(ex), Y(ez)])
    tracks.push({ pts, foot, lanes })
  }
  const trodden = (x, z, rx, ry) => slush.push([X(x), Y(z), rx * T, ry * T])
  // 포장 없이 발자국으로만 잇는 길 (villageLayout TRAILS)
  TRAILS.forEach(([foot, pts]) => tracks.push({ pts: pts.map(([x, z]) => [X(x), Y(z)]), foot, lanes: [-2, 2] }))
  // 0..1 왕복 위치 (끝에서 pause 초 쉼) → { u, dir, moving }
  const pingpong = (t, dur, pause) => {
    const P = 2 * (dur + pause)
    let p = ((t % P) + P) % P
    if (p < dur) return { u: p / dur, dir: 1, moving: true }
    p -= dur
    if (p < pause) return { u: 1, dir: 1, moving: false }
    p -= pause
    if (p < dur) return { u: 1 - p / dur, dir: -1, moving: true }
    return { u: 0, dir: -1, moving: false }
  }
  NPCS.forEach((g, gi) => {
    const ph = gi * 1.37 // 무리마다 박자를 다르게
    if (g.kind === 'snowball') {
      const [cx, cz] = g.at, gap = 2.4
      const kids = [[N.kidA, -1], [N.kidB, 1]] // [-1 = 왼쪽 아이(오른쪽 보기), 1 = 오른쪽 아이]
      const CYC = 3.2, HALF = CYC / 2
      kids.forEach(([K, side], k) => {
        const face = side < 0 ? K.right : K.left
        npc(cx + side * gap, cz, (t) => {
          const p = (t + ph) % CYC, thrower = p < HALF ? 0 : 1, q = p % HALF
          let f = 0, lift = 0
          if (thrower === k && q < 0.3) f = 3 // 던지기
          else if (thrower !== k && q > 0.85 && q < 1.1) { f = 2; lift = 1 } // 맞고 움찔
          return { spr: face[f], lift }
        })
        objs.push({ kind: 'drift', spr: S.driftSprite(14, 300 + k * 41 + gi), x: X(cx + side * (gap + 0.9)), y: Y(cz) + 2 }) // 눈 방벽
      })
      trodden(cx, cz, gap + 1.6, 1.7)
      walkIn(cx - gap, cz, 'kid', [0], 0.3, 1); walkIn(cx + gap, cz, 'kid', [0], 0.3, 2)
      // 날아가는 눈덩이 (두 아이 사이 포물선)
      npc(cx, cz + 0.05, (t) => {
        const p = (t + ph) % CYC, thrower = p < HALF ? 0 : 1, q = p % HALF
        if (q < 0.3 || q > 0.85) return null
        const u = (q - 0.3) / 0.55, from = thrower ? 1 : -1
        return { spr: N.ball, dx: Math.round(from * (gap * T - 6) * (1 - 2 * u)), lift: Math.round(12 + Math.sin(u * Math.PI) * 12) }
      }, gap * T + 8)
    } else if (g.kind === 'snowman') {
      const [x, z] = g.at
      add('snowman', S.snowmanSprite(1), x, z)
      trodden(x, z + 0.1, 2.4, 1.3)
      walkIn(x - 1.25, z + 0.1, 'kid', [0], 0.3, 3); walkIn(x + 1.3, z + 0.15, 'kid', [0], 0.3, 4)
      npc(x - 1.25, z + 0.1, (t) => { const f = frameAt(t + ph, 2.5, 2) ? 3 : 0; return { spr: N.kidC.right[f], lift: f ? 1 : 0 } })
      npc(x + 1.3, z + 0.15, (t) => { const f = frameAt(t + ph + 0.2, 2.5, 2) ? 0 : 3; return { spr: N.kidD.left[f], lift: f ? 1 : 0 } })
    } else if (g.kind === 'stroll' || g.kind === 'walkDog') {
      const [x0, x1] = g.x, L = (x1 - x0) * T, mid = (x0 + x1) / 2
      const speed = g.kind === 'stroll' ? 1.0 : 1.3 // 칸/초
      const dur = (x1 - x0) / speed, pause = 1.6
      const pos = (t, lead = 0) => {
        const m = pingpong(t + ph, dur, pause)
        return { dx: Math.round(-L / 2 + m.u * L + lead * m.dir * T), dir: m.dir, moving: m.moving }
      }
      // 발자국: 끝에서 끝까지 왕복한 길 (앞서가는 만큼 양끝을 늘림)
      if (g.kind === 'stroll') trail(X(x0 - 0.5), X(x1 + 0.5), Y(g.z), 'shoe', [-2, 2]) // 두 사람 → 두 줄
      else { trail(X(x0), X(x1), Y(g.z), 'shoe', [0]); trail(X(x0 - 1.5), X(x1 + 1.5), Y(g.z + 0.05), 'paw', [2]) }
      if (g.kind === 'stroll') {
        // 커플: 앞뒤로 나란히 (여자가 0.95칸 앞), 걸을 때 다리 번갈아
        for (const [who, lead] of [['woman', 0.5], ['man', -0.45]]) {
          npc(mid, g.z, (t) => {
            const m = pos(t, lead), K = N[who]
            const f = m.moving ? [1, 0, 2, 0][frameAt(t, 6, 4)] : 0
            return { spr: (m.dir > 0 ? K.right : K.left)[f], dx: m.dx, lift: m.moving && f ? 1 : 0 }
          }, L / 2 + 24)
        }
        npc(mid, g.z - 0.01, (t) => { // 쉬는 동안 하트 하나
          const m = pos(t)
          if (m.moving) return null
          const k = ((t + ph) % (dur + pause) - dur) / pause
          return { spr: N.heart, dx: m.dx, lift: Math.round(28 + k * 6) }
        }, L / 2 + 24)
      } else {
        // 주인 + 앞서 달리는 강아지 (목줄은 PixelMap 이 선으로)
        npc(mid, g.z, (t) => {
          const m = pos(t), K = N.walker
          const f = m.moving ? [1, 0, 2, 0][frameAt(t, 5, 4)] : 0
          return { spr: (m.dir > 0 ? K.right : K.left)[f], dx: m.dx, lift: m.moving && f ? 1 : 0, leash: { dir: m.dir } }
        }, L / 2 + 40)
        npc(mid, g.z + 0.05, (t) => {
          const m = pos(t, 1.5), D = N.dog
          const f = m.moving ? 1 + frameAt(t, 8, 2) : frameAt(t, 3, 2) * 2 // 쉴 땐 꼬리 흔들기
          return { spr: (m.dir > 0 ? D.right : D.left)[f], dx: m.dx, lift: m.moving && f === 1 ? 1 : 0, dogOf: m }
        }, L / 2 + 40)
      }
    } else if (g.kind === 'cat') {
      // 고양이: 천천히 왔다 갔다, 끝에서는 앉아서 꼬리 흔들기
      const [x0, x1] = g.x, L = (x1 - x0) * T, dur = (x1 - x0) / 0.8, pause = 2.4
      trail(X(x0), X(x1), Y(g.z), 'paw', [0])
      npc((x0 + x1) / 2, g.z, (t) => {
        const m = pingpong(t + ph, dur, pause), C2 = N.cat
        const f = m.moving ? [1, 0, 2, 0][frameAt(t, 6, 4)] : frameAt(t, 1.5, 2) ? 3 : 0
        return { spr: (m.dir > 0 ? C2.right : C2.left)[f], dx: Math.round(-L / 2 + m.u * L) }
      }, L / 2 + 16)
    } else if (g.kind === 'magpie') {
      // 탁자 상판 위 (발치에서 13px 위): 2.4초마다 동작 하나 — 서 있기 · 쪼기 · 꼬리 · 깡충 돌아서기
      const [x, z] = g.at
      npc(x, z + 0.03, (t) => {
        const tt = t + ph, beat = Math.floor(tt / 2.4), q = tt % 2.4
        const face = beat % 3 === 2 ? 1 : -1 // 가끔 반대쪽 보기
        const act = beat % 4
        let f = 0, lift = 13
        if (act === 1 && q < 1.2) f = frameAt(tt, 5, 2) ? 1 : 0 // 콕콕 쪼기
        else if (act === 2 && q < 0.6) f = 2 // 꼬리 치켜들기
        else if (act === 3 && q < 0.35) lift += Math.round(Math.sin((q / 0.35) * Math.PI) * 4) // 깡충
        return { spr: (face > 0 ? N.magpie.right : N.magpie.left)[f], dx: face > 0 ? 3 : -2, lift }
      })
    } else if (g.kind === 'slide') {
      // 미끄럼틀: 그림은 add('slide'), 아이들은 3도트 앞(아래) 줄에서 — 그래서 늘 미끄럼틀 앞에 그려짐
      const [x, z] = g.at, L = S.SLIDE, F = 3, AX = Math.floor((L.w + 2) / 2)
      add('slide', S.slideSprite(), x, z)
      const gx = (px) => px + 1 - AX // 그림 x → 발치 기준 dx
      const sitDrop = 2 // 앉은 그림은 엉덩이가 발바닥보다 위 → 그만큼 내림
      const walkFrom = gx(L.chute[1] + 6), walkTo = gx(L.ladderX)
      trail(X(x) + walkFrom, X(x) + walkTo, Y(z) + F, 'kid', [-1, 2])
      trodden(x - 0.6, z + 0.1, 3.6, 1.6)
      walkIn(x, z + 0.3, 'kid', [-2, 2], 0.6, 5)
      const P = [2.2, 0.9, 0.5, 0.8, 0.5] // 돌아오기 · 사다리 · 발판 · 미끄럼 · 착지
      const CYC = P.reduce((a, b) => a + b, 0)
      ;[[N.kidA, 0], [N.kidB, CYC / 2]].forEach(([K, off]) => {
        npc(x, z + F / T, (t) => {
          let q = (t + off + ph) % CYC
          if (q < P[0]) { // 땅 위로 뛰어 사다리로
            const u = q / P[0], f = [1, 0, 2, 0][frameAt(t, 8, 4)]
            return { spr: K.left[f], dx: Math.round(walkFrom + (walkTo - walkFrom) * u), lift: f ? 1 : 0 }
          }
          q -= P[0]
          if (q < P[1]) { // 사다리 오르기 (뒷모습, 팔다리 번갈아)
            const u = q / P[1]
            return { spr: K.up[1 + frameAt(t, 6, 2)], dx: walkTo, lift: F + Math.round(u * (L.ground - L.deck)) }
          }
          q -= P[1]
          if (q < P[2]) return { spr: K.right[0], dx: gx(L.ladderX + 5), lift: F + L.ground - L.deck } // 발판에서 잠깐
          q -= P[2]
          if (q < P[3]) { // 쭉 미끄러져 내려옴 (점점 빨라짐)
            const u = Math.pow(q / P[3], 1.6), px = Math.round(L.chute[0] - 3 + (L.chute[1] + 3 - (L.chute[0] - 3)) * u)
            return { spr: K.right[4], dx: gx(px), lift: F + L.ground - S.slideY(px) - sitDrop }
          }
          q -= P[3]
          return { spr: K.right[3], dx: gx(L.chute[1] + 6), lift: Math.round(Math.sin((q / P[4]) * Math.PI) * 3) } // 착지 · 손 번쩍
        }, L.w)
      })
    } else if (g.kind === 'seesaw') {
      // 시소: 판 기울기(-4..4)에 맞춰 양 끝 아이가 오르내림
      const [x, z] = g.at, SS = S.SEESAW, AX = Math.floor((SS.w + 2) / 2)
      const frames = Array.from({ length: 9 }, (_, i) => S.seesawSprite(i - 4))
      trodden(x, z + 0.1, 2.8, 1.3)
      walkIn(x, z + 0.3, 'kid', [-2, 2], 0.6, 6)
      const tilt = (t) => Math.round(4 * Math.sin((t + ph) * 1.9))
      npc(x, z, (t) => ({ spr: frames[tilt(t) + 4] }), SS.w)
      for (const [K, px, face] of [[N.kidC, 6, 'right'], [N.kidD, 37, 'left']]) {
        npc(x, z + 0.02, (t) => ({ spr: K[face][4], dx: px + 1 - AX + (face === 'right' ? 2 : -2), lift: SS.ground - S.seesawY(px, tilt(t)) - 3 }), SS.w)
      }
    } else if (g.kind === 'swing') {
      // 그네: 그네틀(정지) → 줄·의자 → 아이 순서로 1도트씩 앞줄에 둬서 늘 이 순서로 겹침
      const [x, z] = g.at, SW = S.SWING, AX = Math.floor((SW.w + 2) / 2), d = 1 / T
      add('swing', S.swingFrameSprite(), x, z)
      trodden(x, z + 0.2, 2.6, 1.3)
      walkIn(x, z + 0.4, 'kid', [-2, 2], 0.6, 7)
      const PER = 2.6 // 한 번 왕복 (초)
      SW.seats.forEach((sx, i) => {
        const K = i ? N.kidB : N.kidC
        const off = i * PER * 0.37 // 엇박자
        // 흔들림 각도 → 의자 y: 높이(줄 길이 × cos) + 앞뒤(앞으로 오면 화면 아래로) — 정수 도트
        const seatY = (t) => {
          const th = 0.7 * Math.sin(((t + off + ph) / PER) * Math.PI * 2)
          return Math.round(SW.beam + SW.chain * Math.cos(th) + SW.chain * 0.3 * Math.sin(th))
        }
        const dx = sx + 1 - AX
        // 줄·의자: 1도트 앞줄 → 1 올려 그네틀과 맞춤
        npc(x, z + d, (t) => ({ spr: S.swingChainSprite(seatY(t)), dx, lift: 1, noShadow: true }), SW.w)
        // 아이: 2도트 앞줄 보정 · 엉덩이가 발치보다 4도트 위
        npc(x, z + 2 * d, (t) => ({ spr: K.down[4], dx, lift: 2 + SW.ground - seatY(t) - 4 }), SW.w)
      })
    } else if (g.kind === 'angel') {
      // 눈천사: 바닥에 천사 자국(정지) → 그 위에 누운 아이. 휘젓기 4번(0→1→2→1) 하고 잠깐 가만히 누워 쉼
      const [x, z] = g.at
      add('angel', S.angelImprintSprite(), x, z)
      walkIn(x, z - 0.4, 'kid', [0], 1.0, 8) // 길에서 걸어와 눕기 직전 자리까지
      const F = S.angelKidSprites(), seq = [0, 1, 2, 1], FLAP = 0.18, N4 = 4 * seq.length * FLAP, REST = 1.8
      npc(x, z + 1 / T, (t) => {
        const q = (t + ph) % (N4 + REST)
        return { spr: F[q < N4 ? seq[Math.floor(q / FLAP) % seq.length] : 0], lift: 2, noShadow: true }
      }, S.ANGEL.w)
    } else if (g.kind === 'dragDog') {
      // 강아지가 위아래로 뛰고, 주인은 같은 길을 LAG 초 늦게 따라 끌려감 → 끝에서 강아지가 돌면 주인을 지나쳐 다시 끌고 감
      //  두 물체 모두 구간 가운데를 땅 위치로 두고, 위아래 움직임은 lift(위 +)로
      const { x } = g, [zN, zS] = g.z, mid = (zN + zS) / 2, L = (zS - zN) * T
      const RUN = (zS - zN) / 3.2, PAUSE = 0.3, LAG = 0.7 // 강아지 3.2칸/초 · 끝에서 킁킁 · 주인은 0.7초(≈2.2칸) 뒤 → 위로 갈 때 강아지가 주인 머리에 겹치지 않게
      const at = (tt) => { const m = pingpong(tt + ph, RUN, PAUSE); return { off: -L / 2 + m.u * L, dir: m.dir, moving: m.moving } } // off: 가운데 기준 아래(+) px
      // 발자국: 주인 구두 자국 + 그 옆 강아지 발자국 (위아래로 오간 길 전체)
      tracks.push({ pts: [[X(x) - 2, Y(zN)], [X(x) - 2, Y(zS)]], foot: 'shoe', lanes: [0] })
      tracks.push({ pts: [[X(x) + 3, Y(zN) - 4], [X(x) + 3, Y(zS) + 2]], foot: 'paw', lanes: [0] })
      // 주인 (산책하던 사람 그림 재사용): 끌려가며 몸이 좌우로 휘청, 강아지가 방향을 틀 때 팔이 확 당겨짐(손 든 프레임)
      npc(x, mid, (t) => {
        const m = at(t - LAG), d = at(t), K = N.walker
        const face = m.dir > 0 ? K.down : K.up
        const yank = d.dir !== m.dir // 강아지는 벌써 돌았는데 주인은 아직 → 확 당겨짐
        const f = yank ? 3 : m.moving ? [1, 0, 2, 0][frameAt(t, 10, 4)] : 0
        const wob = m.moving ? (frameAt(t, 7, 2) ? 1 : -1) : 0
        const hx = X(x) + wob + (m.dir > 0 ? 4 : -4), hy = Y(mid) + Math.round(m.off) - 12 // 손
        const gx = X(x), gy = Y(mid) + Math.round(d.off) - 6 // 강아지 목
        return { spr: face[f], dx: wob, lift: -Math.round(m.off) + (m.moving && f % 2 ? 1 : 0), shadowDy: Math.round(m.off), rope: [hx, hy, gx, gy] }
      }, 16)
      npc(x, mid - 0.02, (t) => { // 강아지를 주인보다 먼저(뒤에) 그림 — 지나칠 때 주인 뒤로
        const d = at(t), D = N.dog
        const f = d.moving ? 1 + frameAt(t, 10, 2) : frameAt(t, 2, 2) * 2 // 쉴 땐 꼬리 흔들며 킁킁
        return { spr: (d.dir > 0 ? D.down : D.up)[f], lift: -Math.round(d.off) + (d.moving && f === 1 ? 1 : 0), shadowDy: Math.round(d.off) }
      }, 16)
    } else if (g.kind === 'couple') {
      const [x, z] = g.at
      // 트리(왼쪽)를 바라보는 커플 — 가끔 여자가 트리를 가리킴
      npc(x - 0.5, z, (t) => ({ spr: N.woman.left[frameAt(t + ph, 0.5, 2) ? 3 : 0] }))
      npc(x + 0.5, z + 0.02, () => ({ spr: N.man.left[0] }))
      npc(x, z - 0.01, (t) => { const p = (t + ph) % 5; return p < 1.2 ? { spr: N.heart, lift: Math.round(30 + p * 5) } : null })
    }
  })

  // 6) 크리스마스 전구 줄 (villageLayout LIGHTS) — 양 끝 나무 기둥(모서리는 함께 씀) + 처진 전구 줄
  //  가로 줄은 한 장(땅 위치로 y 정렬), 세로 줄은 16도트씩 잘라 조각마다 y 정렬 → 지나가는 사람과 앞뒤가 자연스럽게
  //  전구는 0.7초마다 색이 한 칸씩 돌아감 (움직임 줄이기 설정이면 멈춤 — PixelMap 이 t=0 으로 그림)
  const pole = S.lightPoleSprite(), poles = new Set()
  const lit = (spr0, spr1, x, y, ph) => objs.push({ kind: 'npc', deco: 'lights', spr: spr0, x, y, cull: Math.max(8, spr0.w), anim: (t) => ({ spr: Math.floor((t + ph) / 0.7) % 2 ? spr1 : spr0, noShadow: true }) })
  LIGHTS.forEach(([x0, z0, x1, z1], li) => {
    for (const [x, z] of [[x0, z0], [x1, z1]]) {
      const key = x + ',' + z
      if (poles.has(key)) continue
      poles.add(key); add('lamp', pole, x, z)
      if (distToStreets(x, z) < 0.2 && !PLAZAS.some((p) => rectDist(x, z, ...p.rect) < 0.6)) warn('전구 기둥이 길 위:', x, z)
    }
    const ph = li * 0.31
    if (z0 === z1) { // 가로 줄
      const len = X(x1) - X(x0)
      lit(S.lightStrandH(len, 0), S.lightStrandH(len, 1), X(x0), Y(z0), ph)
    } else { // 세로 줄: 처지며 가장 가까운 광장 가운데 쪽으로 살짝 휨
      const near = PLAZAS.reduce((m, p) => { const d = rectDist(x0, (z0 + z1) / 2, ...p.rect); return d < m.d ? { d, p } : m }, { d: Infinity, p: null }).p
      const px = X(x0), py0 = Y(z0), len = Y(z1) - py0, dir = near ? Math.sign((near.rect[0] + near.rect[2]) / 2 - x0) || 1 : 1
      for (let a = 0; a < len; a += T) {
        const b = Math.min(len, a + T)
        lit(S.lightStrandSlice(len, a, b, 0, dir), S.lightStrandSlice(len, a, b, 1, dir), px, py0 + b, ph)
      }
    }
  })

  objs.sort((a, b) => a.y - b.y)
  // 놀이터 (STEP 06): 놀이기구마다 따로 있던 다져진 눈 얼룩을 아이들이 오가며 밟은 띠로 이어 하나의 놀이 공간으로
  //  이음 띠는 바깥색(다져진 눈)만 — 녹아 젖은 안쪽색은 놀이기구 바로 밑에만 남김(얼음판·고무 바닥처럼 보이지 않게)
  //  진입: 큰길 서쪽 전구 줄 사이로 눈사람 쪽에서 짧게 이어 들어옴. 석재 포장은 하지 않음
  const PLAY = ['swing', 'slide', 'seesaw', 'snowman']
  const at = Object.fromEntries(NPCS.filter((g) => PLAY.includes(g.kind)).map((g) => [g.kind, g.at]))
  const bridge = ([ax, az], [bx, bz], w) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / 0.9))
    for (let k = 1; k < n; k++) slush.push([X(ax + ((bx - ax) * k) / n), Y(az + ((bz - az) * k) / n + 0.15), w * T * (0.85 + 0.3 * ((k * 7) % 3) / 2), w * 0.7 * T, 0.28])
  }
  if (at.swing && at.slide) bridge(at.swing, at.slide, 1.1)
  if (at.slide && at.seesaw) bridge(at.slide, at.seesaw, 1.0)
  if (at.swing && at.seesaw) bridge([at.swing[0] - 0.4, at.swing[1] + 0.4], [at.seesaw[0], at.seesaw[1] - 0.4], 0.9)
  if (at.slide && at.snowman) bridge([at.slide[0] + 1.6, at.slide[1]], at.snowman, 1.0)
  if (at.snowman) bridge(at.snowman, [-1.4, at.snowman[1] - 0.6], 0.8) // 큰길 쪽 진입

  return { objs, buildings, lamps, shopRects, tracks, slush }
}

// ── 바닥 ── ground.js (길 실루엣·돌바닥·눈밭 명암·접지 그림자). 움직이는 아바타·NPC 는 바닥에 합치지 않음

export function buildWorld() {
  const placed = placeObjects()
  const ground = drawGround(placed)
  const postcards = Object.fromEntries(STORES.map((s) => [s.id, S.postcardSprite(s.color)]))
  return { ground, ...placed, avatar: S.avatarSprites(), postcards }
}

// 가게별 엽서 붙는 자리 (코드로 그린 예비 가게 그림용, 정면 바닥선 기준 px)
export const POSTCARD_AT = Object.fromEntries(
  Object.entries({ bag: [12, -18], hanok: [-16, -16], sweater: [-20, -14], cat: [-3, -12], alpaca: [9, -16], glass: [-6, -12], default: [11, -15] })
    .map(([k, [x, y]]) => [k, [Math.round(x * S.SHOP_K), Math.round(y * S.SHOP_K)]]),
)
