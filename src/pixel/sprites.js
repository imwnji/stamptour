// 도트 스프라이트 — 전부 코드로 한 픽셀씩 그림 (외부 이미지 없음)
//  1칸(월드 1) = 16px. 빛은 왼쪽 위에서. 외곽선은 draw.js autoOutline 이 자동으로.
import { C, shade, mix } from './colors.js'
import { sprite, mirror, withScale, canvas, mirrorRows } from './draw.js'
import { shopIcon } from './shopIcons.js'
import { OUTLINE, HOUSE } from './design.js'

export const SHOP_K = 1.5 // 코드로 그린 예비 가게 그림 배율 (아이콘 가게와 비슷한 크기)

const lt = (h, k = 1.16) => shade(h, k)
const dk = (h, k = 0.84) => shade(h, k)

// ── 공통 조각 ──
function pineTier(P, cx, top, h, w, snowy = true) {
  for (let r = 0; r < h; r++) {
    const hw = Math.max(1, Math.round(((r + 1) / h) * (w / 2)))
    P.rect(cx - hw, top + r, hw * 2, 1, r === h - 1 ? C.pineDark : C.pine)
    const sh = Math.round(hw * 0.38)
    P.rect(cx + hw - sh, top + r, sh, 1, r === h - 1 ? C.pineDeep : C.pineDark)
    if (hw > 2) P.px(cx - hw, top + r, C.pineLight)
    if (snowy && r < Math.ceil(h * 0.45)) {
      const sw = Math.round(hw * (r === Math.ceil(h * 0.45) - 1 ? 1.2 : 1.45))
      P.rect(cx - hw, top + r, Math.min(sw, hw * 2), 1, C.snow)
      if (r === 0 || r === 1) P.rect(cx - hw, top + r, Math.max(1, Math.round(hw * 0.8)), 1, C.snowHi)
    }
  }
  // 눈이 끝나는 자리를 들쭉날쭉하게
  if (snowy) {
    const r = Math.ceil(h * 0.45)
    const hw = Math.round(((r + 1) / h) * (w / 2))
    for (let x = cx - hw + 1; x < cx + hw * 0.7; x += 3) P.px(x, top + r, C.snowMid)
  }
}

function snowLumps(P, x0, x1, y, r = 2, col = C.snow) {
  for (let x = x0; x <= x1; x += r * 2 + 1) P.ellipse(x + r, y, r + 0.5, r * 0.8, col)
}

function glowWindow(P, x, y, w, h, frame = C.woodDark, { cross = true, sill = true } = {}) {
  P.rect(x - 1, y - 1, w + 2, h + 2, frame)
  P.rect(x, y, w, h, C.glow)
  P.rect(x, y, Math.max(1, Math.round(w * 0.35)), Math.max(1, Math.round(h * 0.35)), C.glowLight)
  P.rect(x, y + h - 1, w, 1, C.glowDark)
  if (cross) {
    P.rect(x + Math.floor(w / 2), y, 1, h, frame)
    P.rect(x, y + Math.floor(h / 2), w, 1, frame)
  }
  if (sill) {
    P.rect(x - 2, y + h + 1, w + 4, 2, C.wood)
    P.rect(x - 2, y + h, w + 4, 1, C.snow)
  }
}

function archDoor(P, x, y, w, h) {
  P.arch(x - 1, y - 1, w + 2, h + 1, C.woodDeep)
  P.arch(x, y, w, h, C.wood)
  P.rect(x, y + h - 1, w, 1, C.woodDark)
  for (let px = x + 2; px < x + w - 1; px += 3) P.rect(px, y + Math.round(w / 2) + 6, 1, h - Math.round(w / 2) - 7, C.woodDark)
  P.rect(x + 2, y + 2, w - 4, Math.max(3, Math.round(w / 2)), C.glow)
  P.rect(x + 2, y + 2, Math.max(1, Math.round((w - 4) / 2)), 2, C.glowLight)
  P.rect(x + Math.floor(w / 2), y + 2, 1, Math.max(3, Math.round(w / 2)), C.woodDark)
  P.px(x + w - 3, y + Math.round(h * 0.6), C.glowDark)
}

function stripedAwning(P, x, y, w, h, col, solid = false) {
  const light = C.snowHi
  for (let i = 0; i < w; i++) {
    const c = solid ? col : Math.floor(i / 4) % 2 ? light : col
    P.rect(x + i, y, 1, h, c)
    // 아래 둥근 술
    if (i % 4 !== 3) P.px(x + i, y + h, c)
  }
  P.rect(x, y, w, 1, dk(solid ? col : col, 0.8))
  for (let i = 0; i < w; i += 4) P.px(x + i + 1, y + h + 1, solid ? col : (Math.floor(i / 4) % 2 ? light : col))
  // 차양 위 눈
  P.rect(x - 1, y - 2, w + 2, 2, C.snow)
  P.rect(x, y - 2, w, 1, C.snowHi)
}

function snowBase(P, x, w, y) {
  P.rect(x, y, w, 2, C.snow)
  for (let i = x; i < x + w; i += 7) P.ellipse(i + 3, y + 0.5, 3.5, 1.6, C.snow)
  P.rect(x + 2, y + 1, w - 4, 1, C.snowMid)
}

// 업종 아이콘 (간판용 6x6)
function icon(P, type, x, y, col) {
  if (type === 'cafe') {
    P.rect(x, y + 2, 5, 4, col); P.px(x + 5, y + 3, col); P.px(x + 5, y + 4, col)
    P.px(x + 1, y, col); P.px(x + 3, y + 1, col)
  } else if (type === 'gift') {
    P.rect(x, y + 2, 6, 4, col); P.rect(x + 2, y + 2, 2, 4, C.paper); P.px(x + 1, y + 1, col); P.px(x + 4, y + 1, col)
  } else {
    P.rect(x, y + 3, 6, 2, col); P.rect(x + 1, y + 5, 4, 1, col); P.px(x + 1, y + 1, col); P.px(x + 3, y, col); P.px(x + 4, y + 1, col)
  }
}

// ── 공통 가게 (11곳) — 가게마다 벽·차양·간판 색이 다름 ──
function genericShop(s) {
  const wall = s.wall, aw = s.awning
  return sprite(60, 66, (P) => {
    // 벽
    P.rect(4, 34, 52, 28, wall)
    P.rect(4, 34, 2, 28, lt(wall, 1.3))
    P.rect(52, 34, 4, 28, dk(wall, 0.9))
    P.rect(4, 56, 52, 6, dk(wall, 0.86))
    P.rect(4, 56, 52, 1, dk(wall, 0.78))
    // 처마 (테라코타) + 그늘
    P.rect(1, 30, 58, 5, C.roof)
    P.rect(1, 30, 58, 1, C.roofLight)
    P.rect(1, 34, 58, 1, C.roofDark)
    P.rect(4, 35, 52, 2, dk(wall, 0.78))
    // 구름 같은 눈 지붕
    P.rrect(0, 4, 60, 28, 9, C.snowMid)
    P.rrect(0, 3, 60, 27, 9, C.snow)
    P.rrect(6, 4, 30, 6, 3, C.snowHi)
    for (const [x, r] of [[5, 3], [13, 3.5], [22, 3], [31, 3.5], [40, 3], [49, 3.5], [56, 2.5]]) {
      P.ellipse(x, 30.5, r, 2.6, C.snowMid)
      P.ellipse(x, 29.5, r, 2.4, C.snow)
    }
    // 지붕 위 간판 (업종 아이콘 + 가게 색)
    P.rrect(18, 15, 24, 13, 3, C.woodDark)
    P.rect(20, 17, 20, 9, C.paper)
    P.rect(20, 25, 20, 1, dk(C.paper, 0.9))
    icon(P, s.type, 27, 18, s.color)
    P.rect(19, 13, 22, 2, C.snow)
    P.rect(21, 13, 10, 1, C.snowHi)
    // 차양
    stripedAwning(P, 6, 39, 48, 5, aw, s.awningStyle === 'solid')
    // 창문 · 문
    glowWindow(P, 9, 47, 13, 9)
    glowWindow(P, 41, 47, 9, 9)
    P.rect(26, 46, 11, 16, C.woodDeep)
    P.rect(27, 47, 9, 15, C.wood)
    P.rect(29, 49, 5, 4, C.glow)
    P.rect(29, 49, 2, 2, C.glowLight)
    P.rect(28, 55, 7, 1, C.woodDark)
    P.px(34, 56, C.glowDark)
    // 리스
    P.ellipse(31.5, 45, 3, 2, C.pine)
    P.px(31, 47, C.roof)
    // 업종 소품 (오른쪽 아래)
    if (s.type === 'cafe') {
      P.rect(53, 53, 6, 8, C.woodDark); P.rect(54, 54, 4, 5, '#3E3B3A'); P.px(55, 55, C.paper); P.px(56, 57, C.paper)
      P.rect(53, 52, 6, 1, C.snow)
    } else if (s.type === 'gift') {
      P.rect(54, 58, 5, 4, C.roof); P.tri(56.5, 48, 10, 7, C.pine); P.px(56, 48, C.glowLight); P.px(55, 53, C.glow); P.px(57, 55, C.roofLight)
    } else {
      P.rect(53, 52, 6, 9, C.woodDark); P.rect(54, 53, 4, 6, C.paper); P.rect(54, 54, 4, 1, C.roof); P.rect(54, 56, 3, 1, C.roofLight)
    }
    snowBase(P, 1, 58, 62)
    P.rect(25, 62, 13, 1, C.roofDark)
  })
}

// ── 6곳 고유 모양 (일러스트 시안) ──
// 1) 원모어백 — 가방
function bagShop() {
  const B = '#EFE2CB', BL = '#F7EEDF', BD = '#DCCAAD'
  return sprite(60, 70, (P) => {
    // 손잡이 (고리 윗부분)
    for (let y = 2; y <= 26; y++)
      for (let x = 10; x <= 50; x++) {
        const d = Math.hypot(x + 0.5 - 30, y + 0.5 - 26)
        if (d <= 18 && d >= 13) P.px(x, y, d > 16.5 ? BD : d < 14 ? lt(B, 1.3) : B)
        if (d <= 18.5 && d >= 15 && y < 11) P.px(x, y, y < 7 ? C.snowHi : C.snow) // 손잡이 위 눈
      }
    // 가방 몸통
    P.rrect(4, 24, 52, 40, 6, B)
    P.rrect(6, 26, 7, 34, 3, BL)
    P.rect(50, 27, 5, 35, BD)
    for (let y = 28; y < 60; y += 3) { P.px(9, y, BD); P.px(50, y, dk(BD, 0.9)) }
    // 위 눈
    P.rrect(3, 21, 54, 6, 3, C.snow)
    P.rect(6, 21, 24, 1, C.snowHi)
    snowLumps(P, 3, 54, 26, 2)
    // 튤립 패치
    P.rect(36, 30, 11, 11, '#F8F1E4')
    for (let i = 0; i < 11; i += 2) { P.px(36 + i, 30, BD); P.px(36 + i, 40, BD); P.px(36, 30 + i, BD); P.px(46, 30 + i, BD) }
    P.rect(41, 35, 1, 4, C.pine); P.px(40, 37, C.pine); P.px(42, 36, C.pineLight)
    P.rect(39, 32, 5, 3, C.roof); P.px(39, 31, C.roof); P.px(41, 31, C.roof); P.px(43, 31, C.roof); P.px(43, 33, C.roofDark); P.px(40, 32, C.roofLight)
    // 하늘색 줄무늬 차양 + 창 · 문
    stripedAwning(P, 7, 43, 28, 4, C.sky)
    glowWindow(P, 9, 50, 14, 8)
    P.rect(27, 49, 10, 14, C.woodDeep); P.rect(28, 50, 8, 13, C.wood); P.rect(29, 52, 6, 4, C.glow); P.px(34, 58, C.glowDark)
    // 벽 등불
    P.rect(45, 40, 6, 1, C.iron); P.rect(49, 41, 5, 6, C.iron); P.rect(50, 42, 3, 4, C.glow); P.px(50, 42, C.glowLight); P.rect(48, 39, 7, 2, C.snow)
    snowBase(P, 1, 58, 63)
  })
}

// 2) 도틀 — 크림색 마시멜로우 + 짙은 회갈색 기와지붕
function hanokShop() {
  const M = '#F3E6D0', ML = '#F9F2E6', MD = '#E3D2B8'
  const T = '#58514C', TL = '#736A63', TD = '#433D39', TDD = '#36312E'
  const W = 64
  const e = (x) => Math.min(1, Math.abs(x + 0.5 - W / 2) / (W / 2 - 1))
  const eave = (x) => 33 - Math.round(8 * Math.pow(e(x), 2.6)) // 처마선: 양 끝이 휘어 올라감
  const ridge = (x) => 10 - Math.round(4 * Math.pow(e(x), 2.6))
  return sprite(W, 66, (P) => {
    // 마시멜로우 몸통
    P.rrect(9, 30, 46, 34, 11, M)
    P.rrect(12, 34, 10, 25, 5, ML)
    P.rrect(46, 35, 7, 24, 4, MD)
    P.rect(16, 61, 32, 2, MD)
    // 지붕 밑 서까래 그늘
    for (let x = 6; x < W - 6; x++) { P.px(x, eave(x) + 1, C.wood); P.px(x, eave(x) + 2, C.woodDark) }
    P.rect(12, eave(32) + 3, 40, 1, MD)
    // 기와: 세로로 흐르는 둥근 기와 줄 (3칸 밝게 + 1칸 골)
    for (let x = 2; x < W - 2; x++) {
      const yt = ridge(x), yb = eave(x), g = x % 4
      for (let y = yt; y <= yb; y++) P.px(x, y, g === 0 ? TD : g === 1 ? TL : T)
      P.px(x, yb, g === 0 ? TDD : TD) // 처마 끝
      if (g === 2) { P.px(x, yb - 1, TL); P.px(x - 1, yb - 1, TL) } // 둥근 막새
    }
    // 용마루 + 살짝 말려 올라간 양 끝
    for (let x = 3; x < W - 3; x++) { P.px(x, ridge(x) - 1, TD); P.px(x, ridge(x) - 2, TDD) }
    for (const [x, k] of [[3, 1], [W - 4, -1]]) {
      P.rect(x - (k < 0 ? 1 : 0), ridge(x) - 4, 2, 3, TD)
      P.px(x + k * -1, ridge(x) - 5, TL)
    }
    // 지붕 위 두툼한 눈: 용마루를 따라가고 가장자리는 넓게 둥근 물결
    for (let x = 5; x < W - 5; x++) {
      const k = 1 - Math.pow(e(x), 3)
      const yt = ridge(x) - 3
      const lump = Math.round(2.2 * Math.sin(x * 0.4 + 0.6) + 0.8 * Math.sin(x * 0.95))
      const yb = Math.round(ridge(x) + 2 + 9 * k + lump * k)
      for (let y = yt; y <= yb; y++) P.px(x, y, y === yb ? C.snowMid : y <= yt + 1 ? C.snowHi : C.snow)
      P.px(x, yb + 1, TDD) // 눈 아래 그늘
    }
    // 아치 문
    archDoor(P, 22, 42, 12, 21)
    // 걸린 케이크 간판
    P.rect(37, 39, 16, 1, C.woodDark); P.px(37, 38, C.woodDark)
    P.rect(40, 40, 1, 2, C.woodDark); P.rect(50, 40, 1, 2, C.woodDark)
    P.rect(38, 42, 15, 10, C.paper); P.rect(38, 51, 15, 1, dk(C.paper, 0.9))
    P.rect(41, 46, 9, 4, '#E7C7A3'); P.rect(41, 45, 9, 1, C.snowHi); P.rect(41, 47, 9, 1, '#F4E6D4'); P.px(45, 44, C.roof); P.px(46, 43, C.pine)
    // 바닥 등불
    P.rect(53, 61, 5, 2, C.woodDark); P.rect(53, 55, 5, 6, C.woodDark); P.rect(54, 56, 3, 4, C.glow); P.px(54, 56, C.glowLight)
    P.rect(52, 54, 7, 1, C.woodDark); P.rect(52, 53, 7, 1, C.snow)
    snowBase(P, 4, 56, 63)
  })
}

// 3) VINTAGE UNIVERSE — 니트 스웨터
function sweaterShop() {
  const K = C.roof, KL = C.roofLight, KD = C.roofDark, KDD = C.roofDeep, CR = '#F1E5CF', CRD = '#DCCBAE'
  return sprite(64, 64, (P) => {
    // 소매
    for (const k of [-1, 1]) {
      for (let y = 21; y <= 47; y++) {
        const off = Math.round((y - 21) * 0.36)
        const x = k < 0 ? 13 - off - 9 : 51 + off - 1
        P.rect(x, y, 10, 1, y > 43 ? CR : K)
        if (y > 43) for (let i = 0; i < 10; i += 2) P.px(x + i, y, CRD)
        else P.px(k < 0 ? x : x + 9, y, k < 0 ? KL : KD)
      }
    }
    // 몸통
    P.rrect(12, 17, 40, 45, 8, K)
    P.rect(14, 22, 2, 34, KL)
    P.rect(47, 22, 4, 34, KD)
    // 꽈배기 무늬
    for (let y = 23; y < 54; y++) {
      const o = y % 6 < 3 ? 0 : 1
      for (const bx of [17, 45]) { P.px(bx + o, y, KL); P.px(bx + 2 - o, y, KD) }
    }
    // 아가일 다이아
    for (const [cx, col] of [[25, CR], [32, C.sky], [39, CR]])
      for (let dy = -4; dy <= 4; dy++) { const hw = 4 - Math.abs(dy); P.rect(cx - hw, 28 + dy, hw * 2 + 1, 1, col) }
    // 밑단 고무단
    P.rect(12, 56, 40, 6, KD)
    for (let x = 13; x < 51; x += 2) P.rect(x, 56, 1, 6, K)
    // 터틀넥
    P.ellipse(32, 17, 13, 6, CR)
    P.ellipse(32, 16, 9, 3.5, KDD)
    for (let x = 21; x < 44; x += 2) P.px(x, 21, CRD)
    // 어깨·목 위 눈
    P.ellipse(19, 18, 7, 2.6, C.snow); P.ellipse(45, 18, 7, 2.6, C.snow); P.ellipse(32, 11.5, 9, 2.4, C.snow); P.rect(26, 10, 8, 1, C.snowHi)
    // 문 · 창
    archDoor(P, 27, 43, 10, 18)
    P.arch(41, 41, 8, 10, C.woodDeep); P.arch(42, 42, 6, 8, C.glow); P.rect(42, 42, 2, 3, C.glowLight); P.rect(45, 42, 1, 8, C.woodDeep)
    // 옷 간판
    P.rect(1, 51, 10, 7, C.woodDark); P.rect(2, 52, 8, 5, C.woodLight)
    P.rect(4, 53, 4, 3, C.sky); P.px(3, 53, C.sky); P.px(8, 53, C.sky)
    P.rect(2, 58, 1, 4, C.woodDark); P.rect(9, 58, 1, 4, C.woodDark); P.rect(1, 50, 10, 1, C.snow)
    snowBase(P, 2, 60, 62)
  })
}

// 4) 올라이트 — 고양이
function catShop() {
  const M = '#F2E7D3', ML = '#F9F2E6', MD = '#E5D7BF', PK = C.roofLight
  return sprite(64, 64, (P) => {
    // 귀
    for (const cx of [15, 48]) {
      for (let y = 3; y < 22; y++) {
        const hw = Math.round(((y - 3) / 18) * 8)
        P.rect(cx - hw, y, hw * 2 + 1, 1, M)
        const iw = Math.round(((y - 8) / 18) * 6)
        if (y > 8 && y < 20) P.rect(cx - iw, y, iw * 2 + 1, 1, PK)
      }
      P.rect(cx - 1, 3, 3, 2, C.snow); P.px(cx, 2, C.snowHi)
    }
    // 몸통 (큰 둥근 덩어리)
    P.rrect(4, 15, 56, 47, 17, M)
    P.rrect(8, 22, 8, 30, 4, ML)
    P.rrect(49, 24, 9, 32, 4, MD)
    // 머리 위 눈
    P.ellipse(32, 16.5, 17, 3.6, C.snow); P.ellipse(24, 15, 7, 2.2, C.snowHi)
    snowLumps(P, 17, 44, 19, 1.5)
    // 얼굴
    for (const ex of [21, 41]) { P.px(ex, 28, C.ink); P.rect(ex + 1, 29, 3, 1, C.ink); P.px(ex + 4, 28, C.ink) }
    P.rect(31, 31, 3, 1, C.woodDark); P.px(32, 32, C.woodDark)
    P.px(30, 33, C.woodDark); P.px(31, 34, C.woodDark); P.px(32, 33, C.woodDark); P.px(33, 34, C.woodDark); P.px(34, 33, C.woodDark)
    P.rect(16, 32, 3, 2, PK); P.rect(46, 32, 3, 2, PK)
    for (const [x0, y, dir] of [[8, 30, 1], [8, 33, 1], [50, 30, -1], [50, 33, -1]]) P.rect(x0, y + (dir > 0 ? 0 : 0), 7, 1, dk(MD, 0.75))
    // 초록 줄무늬 차양 + 책방 창
    stripedAwning(P, 8, 39, 27, 4, C.pineLight)
    P.rect(9, 46, 25, 12, C.woodDark)
    P.rect(10, 47, 23, 10, C.glow)
    P.rect(10, 47, 8, 3, C.glowLight)
    for (const [x, h, c] of [[11, 5, C.roof], [13, 6, C.sky], [15, 4, C.pine], [17, 6, C.woodLight], [19, 5, C.roofLight], [24, 6, C.sky], [26, 4, C.roof], [28, 5, C.pineLight], [30, 6, C.woodLight]])
      P.rect(x, 57 - h, 2, h, c)
    P.rect(10, 52, 23, 1, C.woodDark)
    P.rect(8, 58, 27, 2, C.wood); P.rect(8, 57, 27, 1, C.snow)
    archDoor(P, 39, 43, 10, 18)
    snowBase(P, 2, 60, 62)
  })
}

// 5) 서촌 파보르 — 알파카
function alpacaShop() {
  const W = '#F5EFE3', WL = '#FCF9F3', WD = '#E6DCCB'
  return sprite(66, 66, (P) => {
    // 몸통
    P.rrect(14, 29, 50, 33, 12, W)
    for (let x = 18; x < 62; x += 6) P.ellipse(x, 30, 4, 3, W)
    for (let x = 20; x < 62; x += 7) P.ellipse(x, 61, 3.5, 2, WD)
    P.rrect(54, 33, 8, 24, 4, WD)
    // 목 + 머리
    P.rrect(8, 15, 16, 31, 7, W)
    P.rect(10, 18, 3, 24, WL)
    for (let y = 20; y < 42; y += 4) { P.px(21, y, WD); P.px(20, y + 2, WD) } // 복슬 털결
    P.rect(10, 0, 3, 7, W); P.rect(21, 0, 3, 7, W); P.rect(11, 2, 1, 4, C.roofLight); P.rect(22, 2, 1, 4, C.roofLight)
    P.ellipse(17, 11, 10, 8.5, W)
    P.ellipse(17, 5, 7, 3.6, WL) // 머리 위 복슬 털
    P.ellipse(12.5, 15.5, 5.5, 3.6, '#EEE4D2') // 주둥이
    P.rect(9, 14, 2, 1, C.ink); P.px(10, 15, C.woodDark)
    P.px(13, 10, C.ink); P.rect(14, 11, 2, 1, C.ink); P.px(16, 10, C.ink) // 감은 눈
    P.rect(17, 13, 2, 1, C.roofLight)
    P.ellipse(17, 3, 6.5, 2.2, C.snow); P.rect(13, 2, 5, 1, C.snowHi)
    // 등 위 담요 + 술
    P.rect(31, 24, 27, 6, C.roof); P.rect(31, 24, 27, 1, C.roofLight)
    P.rect(31, 30, 27, 9, C.roof); P.rect(31, 38, 27, 1, C.roofDark)
    for (const cx of [37, 44, 51]) for (let dy = -3; dy <= 3; dy++) { const hw = 3 - Math.abs(dy); P.rect(cx - hw, 34 + dy, hw * 2 + 1, 1, cx === 44 ? C.sky : C.paper) }
    for (let x = 32; x < 58; x += 4) { P.px(x, 39, C.roofDark); P.px(x, 40, C.roofDark); P.px(x, 41, C.roofDeep) }
    P.ellipse(44, 23.5, 11, 2.2, C.snow)
    // 문 · 창
    archDoor(P, 22, 43, 10, 18)
    P.arch(42, 44, 8, 9, C.woodDeep); P.arch(43, 45, 6, 7, C.glow); P.rect(43, 45, 2, 2, C.glowLight); P.rect(46, 45, 1, 7, C.woodDeep)
    // 기둥 등불 (왼쪽)
    P.rect(2, 46, 2, 16, C.woodDark); P.rect(0, 40, 6, 6, C.woodDark); P.rect(1, 41, 4, 4, C.glow); P.px(1, 41, C.glowLight); P.rect(0, 39, 6, 1, C.snow)
    snowBase(P, 6, 58, 62)
  })
}

// 6) 인왕산 대충유원지 — 큰 유리창 카페 + 소나무
function glassCafe() {
  // 폭 72: 둥근 눈 지붕(오른쪽 끝 x≈69.5)과 컵 간판(x 59~68)이 캔버스 밖으로 잘리지 않게 여유
  return sprite(72, 64, (P) => {
    // 나무 몸체 + 유리
    P.rect(14, 25, 51, 37, C.wood)
    P.rect(14, 25, 2, 37, C.woodLight)
    P.rect(62, 25, 3, 37, C.woodDark)
    P.rect(18, 29, 42, 28, C.glow)
    P.rect(18, 29, 16, 8, C.glowLight)
    P.rect(18, 56, 42, 1, C.glowDark)
    for (const x of [28, 39, 49]) P.rect(x, 29, 2, 28, C.woodDark)
    P.rect(18, 42, 42, 2, C.woodDark)
    // 안쪽 실루엣 (드리퍼 · 테이블)
    P.rect(21, 52, 36, 2, dk(C.glowDark, 0.85))
    P.rect(33, 37, 1, 4, C.woodDark); P.rect(31, 36, 5, 1, C.woodDark); P.rect(32, 41, 3, 1, C.woodDark)
    P.rect(52, 34, 5, 3, dk(C.glowDark, 0.9))
    P.rect(14, 57, 51, 5, C.woodDark)
    // 둥근 눈 지붕
    P.rect(11, 22, 57, 4, C.woodDeep)
    P.ellipse(39.5, 17, 30, 9.5, C.snowMid)
    P.ellipse(39.5, 16, 30, 9, C.snow)
    P.ellipse(32, 11, 14, 3, C.snowHi)
    for (const x of [15, 24, 34, 45, 55, 63]) P.ellipse(x, 24.5, 2.6, 2, C.snow)
    // 컵 간판
    P.rect(59, 50, 9, 8, C.woodDark); P.rect(60, 51, 7, 6, C.woodLight); P.rect(61, 53, 4, 3, C.woodDark); P.px(65, 54, C.woodDark); P.px(62, 52, C.woodDark)
    P.rect(60, 58, 1, 4, C.woodDark); P.rect(66, 58, 1, 4, C.woodDark); P.rect(59, 49, 9, 1, C.snow)
    // 소나무 (휘어진 줄기 + 구름 잎)
    for (let y = 26; y < 62; y++) { const x = 7 + Math.round(Math.sin(y * 0.18) * 2.2); P.rect(x, y, 3, 1, C.woodDark); P.px(x, y, C.wood) }
    P.rect(9, 34, 6, 2, C.woodDark); P.rect(3, 40, 5, 2, C.woodDark)
    for (const [x, y, rx, ry] of [[10, 23, 9, 4], [3.5, 34, 5.5, 3], [14, 31, 5, 2.6], [8, 15, 6, 3]]) {
      P.ellipse(x, y, rx, ry, C.pine)
      P.ellipse(x + 1.5, y + 1, rx * 0.7, ry * 0.6, C.pineDark)
      P.ellipse(x - 0.5, y - ry * 0.55, rx * 0.85, ry * 0.5, C.snow)
    }
    // 눈 덮인 바위
    P.ellipse(6, 58, 6, 4, C.stone); P.ellipse(7, 59.5, 5, 2.4, C.stoneDark); P.ellipse(5.5, 56, 4.5, 2, C.snow)
    snowBase(P, 1, 66, 62)
  })
}

const SPECIAL = { bag: bagShop, hanok: hanokShop, sweater: sweaterShop, cat: catShop, alpaca: alpacaShop, glass: glassCafe }
export function shopSprite(store) {
  const icon = shopIcon(store.icon) // 물건 모양 집 아이콘 (stores.js icon, pixel/shopIcons.js)
  if (icon) return icon
  return withScale(SHOP_K, () => (SPECIAL[store.model] || (() => genericShop(store)))())
}

// 방문 엽서 (도장 찍은 가게 벽에)
export function postcardSprite(color) {
  return sprite(9, 11, (P) => {
    P.rect(0, 0, 9, 11, C.paper)
    P.rect(1, 1, 7, 6, color)
    P.rect(2, 2, 5, 4, shade(color, 1.35))
    P.px(4, 3, color)
    P.rect(1, 8, 5, 1, C.pathDark)
    P.rect(1, 9, 3, 1, C.pathDark)
  })
}

// ── 자연 · 소품 ──
export function pineSprite(size = 1) {
  const w = Math.round(26 * size), h = Math.round(42 * size)
  return sprite(w, h, (P) => {
    const cx = Math.round(w / 2)
    P.rect(cx - 2, h - 8, 4, 8, C.woodDark); P.rect(cx - 2, h - 8, 1, 8, C.wood)
    pineTier(P, cx, Math.round(h * 0.42), Math.round(h * 0.42), w)
    pineTier(P, cx, Math.round(h * 0.2), Math.round(h * 0.36), Math.round(w * 0.78))
    pineTier(P, cx, 0, Math.round(h * 0.32), Math.round(w * 0.55))
  }, { outline: OUTLINE.background })
}

export function roundTreeSprite(v = 0) {
  return sprite(28, 36, (P) => {
    P.rect(12, 26, 4, 10, C.woodDark); P.rect(12, 26, 1, 10, C.wood); P.px(11, 35, C.woodDark); P.px(16, 35, C.woodDark)
    P.ellipse(14, 16, 13.5, 11.5, C.pineDark)
    P.ellipse(13, 15, 12.5, 10.5, v ? C.pineLight : C.pine)
    P.ellipse(9, 13, 6, 5, v ? lt(C.pineLight, 1.12) : C.pineLight)
    P.ellipse(19, 20, 7, 5, C.pineDark)
    P.ellipse(13, 10, 10.5, 6, C.snowMid)
    P.ellipse(13, 9, 10, 5.6, C.snow)
    P.ellipse(6, 12, 3.6, 2.4, C.snow); P.ellipse(21, 11, 4, 2.6, C.snow)
    P.ellipse(10, 7, 5, 2, C.snowHi)
  }, { outline: OUTLINE.background })
}

export function bushSprite(berries = true) {
  return sprite(16, 12, (P) => {
    P.ellipse(8, 7, 8, 5.2, C.pineDark)
    P.ellipse(7.5, 6.5, 7.5, 4.8, C.pine)
    P.ellipse(5, 6, 3.5, 2.5, C.pineLight)
    P.ellipse(8, 4, 6.5, 2.8, C.snowMid)
    P.ellipse(7.5, 3.4, 6, 2.5, C.snow)
    if (berries) { P.px(4, 8, C.roof); P.px(11, 7, C.roof); P.px(8, 9, C.roof); P.px(11, 6, C.roofLight) }
  }, { outline: OUTLINE.background })
}

export function rockSprite() {
  return sprite(14, 9, (P) => {
    P.ellipse(7, 5.5, 7, 3.8, C.stone)
    P.ellipse(8.5, 6.8, 5.5, 2.2, C.stoneDark)
    P.ellipse(6, 3.4, 5, 2.2, C.snow)
  }, { outline: OUTLINE.background })
}

export function snowmanSprite(v = 0) {
  return sprite(16, 24, (P) => {
    P.ellipse(8, 17, 7, 6.5, C.snowMid); P.ellipse(7.3, 16.5, 6.2, 6, C.snow)
    P.ellipse(8, 8.5, 5, 4.8, C.snowMid); P.ellipse(7.5, 8, 4.4, 4.4, C.snow)
    P.px(6, 7, C.ink); P.px(9, 7, C.ink); P.rect(8, 9, 3, 1, C.roof)
    const sc = v ? C.skyDark : C.roof, scd = v ? '#7C9FAC' : C.roofDark
    P.rect(3, 11, 10, 2, sc); P.rect(10, 12, 2, 4, scd)
    P.px(8, 15, C.ink); P.px(8, 18, C.ink)
    if (v) { // 파란 털모자
      P.ellipse(7.5, 3.6, 4.5, 3, C.skyDark); P.rect(3, 4, 9, 1, '#7C9FAC'); P.rect(6, 0, 3, 2, C.snowHi)
      for (let x = 4; x < 12; x += 2) P.px(x, 4, C.sky)
    } else { P.rect(4, 2, 7, 3, C.iron); P.rect(3, 4, 9, 1, C.iron); P.rect(4, 3, 7, 1, C.roof) }
    P.px(1, 14, C.woodDark); P.px(2, 15, C.woodDark); P.px(0, 13, C.woodDark); P.px(14, 14, C.woodDark); P.px(13, 15, C.woodDark); P.px(15, 13, C.woodDark)
  }, { outline: OUTLINE.decor })
}

// ── 축제 길가 소품 ──
// 리본·리스를 단 가로등 (banner: 눈꽃 배너)
export function festiveLampSprite(banner = false) {
  return sprite(banner ? 18 : 12, 37, (P) => {
    const x = 4
    P.rect(x - 2, 34, 6, 3, C.iron)
    P.rect(x, 11, 2, 24, C.iron); P.rect(x, 11, 1, 24, C.ironLight)
    P.rect(x - 3, 3, 8, 8, C.iron); P.rect(x - 2, 4, 6, 6, C.glow); P.rect(x - 2, 4, 2, 2, C.glowLight); P.rect(x, 4, 1, 6, C.iron)
    P.rect(x - 4, 2, 10, 1, C.iron); P.rect(x - 3, 0, 8, 2, C.snow)
    // 리본
    P.rect(x - 3, 12, 3, 2, C.roof); P.rect(x + 2, 12, 3, 2, C.roof); P.rect(x, 12, 2, 2, C.roofDark)
    P.px(x - 1, 14, C.roof); P.px(x + 2, 14, C.roof); P.px(x - 1, 15, C.roofDark); P.px(x + 3, 15, C.roofDark)
    // 리스
    P.ellipse(x + 1, 19, 4, 3.2, C.pine); P.ellipse(x + 1, 19, 2, 1.4, C.iron)
    P.px(x - 2, 18, C.roof); P.px(x + 3, 21, C.roof); P.px(x + 4, 17, C.glowLight); P.px(x, 21, C.snowHi)
    if (banner) {
      P.rect(x + 2, 13, 9, 1, C.iron)
      P.rect(x + 4, 14, 7, 12, C.roof); P.rect(x + 4, 14, 1, 12, C.roofLight); P.rect(x + 10, 14, 1, 12, C.roofDark)
      P.px(x + 4, 26, C.roof); P.px(x + 6, 26, C.roof); P.px(x + 8, 26, C.roof); P.px(x + 10, 26, C.roof)
      const cx = x + 7, cy = 19 // 눈꽃
      P.rect(cx, cy - 3, 1, 7, C.snowHi); P.rect(cx - 3, cy, 7, 1, C.snowHi)
      P.px(cx - 2, cy - 2, C.snowHi); P.px(cx + 2, cy - 2, C.snowHi); P.px(cx - 2, cy + 2, C.snowHi); P.px(cx + 2, cy + 2, C.snowHi)
    }
  }, { ax: 5, outline: OUTLINE.decor })
}

// 기둥 두 개 사이 늘어진 줄 + 전구
export function stringLightsSprite() {
  return sprite(40, 20, (P) => {
    for (const x of [2, 35]) {
      P.rect(x, 4, 3, 16, C.woodDark); P.rect(x, 4, 1, 16, C.wood)
      P.ellipse(x + 1.5, 3.6, 2.4, 1.8, C.snow)
    }
    for (let x = 5; x < 35; x++) {
      const t = (x - 5) / 30
      const y = Math.round(6 + Math.sin(t * Math.PI) * 5)
      P.px(x, y, C.woodDeep)
      if ((x - 5) % 6 === 3) { P.rect(x - 1, y + 1, 3, 3, C.glow); P.px(x - 1, y + 1, C.glowLight); P.px(x, y + 4, C.glowDark) }
      else if (x % 3 === 0) P.px(x, y - 1, C.snow)
    }
  }, { outline: OUTLINE.decor })
}

// 지팡이 사탕을 꽂은 나무 화분
export function planterSprite() {
  return sprite(20, 17, (P) => {
    for (const [x, h] of [[5, 7], [9, 9], [13, 6]]) {
      const top = 11 - h
      for (let y = top; y < 11; y++) P.px(x, y, (y >> 1) % 2 ? C.roof : C.snowHi)
      P.px(x + 1, top - 1, C.roof); P.px(x + 2, top, C.snowHi); P.px(x + 2, top + 1, C.roof)
    }
    P.px(15, 7, C.roof); P.px(16, 6, C.pine); P.px(3, 8, C.pine); P.px(4, 7, C.roof)
    P.rect(1, 10, 18, 7, C.wood); P.rect(1, 10, 18, 1, C.woodLight); P.rect(1, 13, 18, 1, C.woodDark); P.rect(1, 16, 18, 1, C.woodDark)
    P.rect(1, 10, 1, 7, C.woodDark); P.rect(18, 10, 1, 7, C.woodDark)
    P.rect(0, 9, 20, 2, C.snow); P.rect(2, 9, 8, 1, C.snowHi)
  }, { outline: OUTLINE.decor })
}

// 커피잔 그림이 있는 나무 그루터기 + 작은 등불
export function stumpSprite() {
  return sprite(26, 18, (P) => {
    P.rect(2, 6, 16, 12, C.wood); P.rect(2, 6, 2, 12, C.woodLight); P.rect(15, 6, 3, 12, C.woodDark)
    for (let y = 8; y < 17; y += 3) P.px(5 + (y % 2), y, C.woodDark)
    P.ellipse(10, 6, 8, 3.2, C.woodLight); P.ellipse(10, 6, 5, 2, C.wood); P.ellipse(10, 6, 2, 1, C.woodLight)
    P.ellipse(9, 4.6, 7, 2.4, C.snow); P.rect(5, 3, 6, 1, C.snowHi)
    P.rect(7, 10, 7, 6, C.paper); P.rect(8, 12, 4, 3, C.woodDark); P.px(12, 13, C.woodDark); P.px(9, 11, C.woodDark); P.px(10, 10, C.woodDark)
    // 작은 등불
    P.rect(20, 16, 5, 2, C.iron); P.rect(20, 10, 5, 6, C.iron); P.rect(21, 11, 3, 4, C.glow); P.px(21, 11, C.glowLight)
    P.rect(19, 9, 7, 1, C.iron); P.rect(21, 8, 3, 1, C.iron); P.rect(20, 7, 5, 1, C.snow)
  }, { outline: OUTLINE.decor })
}

// 커피잔 간판
export function cafeSignSprite() {
  return sprite(16, 20, (P) => {
    P.rect(7, 10, 2, 10, C.woodDark)
    P.rect(1, 2, 14, 10, C.woodDark); P.rect(2, 3, 12, 8, C.woodLight)
    P.rect(5, 6, 5, 4, C.woodDark); P.px(10, 7, C.woodDark); P.px(10, 8, C.woodDark); P.rect(4, 10, 7, 1, C.woodDark)
    P.px(6, 4, C.woodDark); P.px(8, 5, C.woodDark)
    P.rect(1, 1, 14, 1, C.snow); P.rect(3, 0, 8, 1, C.snowHi)
  }, { outline: OUTLINE.decor })
}

// 앉아 있는 고양이 (털 색 여러 가지)
export function catSprite(coat = C.woodLight, dark = C.woodDark, belly = C.paper) {
  return sprite(13, 13, (P) => {
    // 꼬리 (말려 올라감)
    P.rect(10, 6, 2, 6, coat); P.px(11, 5, coat); P.px(12, 4, dark)
    // 몸
    P.ellipse(6, 9.5, 4.6, 3.6, coat); P.ellipse(5.5, 10.5, 2.4, 2.2, belly)
    // 머리 + 귀
    P.ellipse(5.5, 4.6, 3.6, 3.2, coat)
    P.px(2, 1, coat); P.rect(2, 2, 2, 1, coat); P.px(9, 1, coat); P.rect(8, 2, 2, 1, coat)
    P.px(3, 2, C.roofLight); P.px(8, 2, C.roofLight)
    // 줄무늬
    P.px(5, 2, dark); P.px(6, 2, dark); P.px(9, 8, dark); P.px(9, 10, dark)
    // 얼굴
    P.px(4, 4, C.ink); P.px(7, 4, C.ink); P.px(5, 5, C.roofLight); P.px(6, 6, dark)
    // 앞발
    P.rect(3, 12, 2, 1, belly); P.rect(7, 12, 2, 1, belly)
  }, { outline: OUTLINE.decor })
}

// 하얀 토끼
export function bunnySprite() {
  return sprite(11, 11, (P) => {
    P.ellipse(5.5, 8, 4.5, 3, C.snowHi)
    P.ellipse(4, 5, 2.8, 2.6, C.snowHi)
    P.rect(2, 0, 2, 4, C.snowHi); P.rect(5, 0, 2, 4, C.snowHi); P.px(2, 1, C.roofLight); P.px(5, 1, C.roofLight); P.px(2, 2, C.roofLight); P.px(5, 2, C.roofLight)
    P.px(3, 5, C.ink); P.px(1, 6, C.roofLight); P.px(9, 7, C.snowMid)
    P.rect(3, 10, 2, 1, C.snowMid); P.rect(7, 10, 2, 1, C.snowMid)
  }, { outline: OUTLINE.decor })
}

export function lampSprite() {
  return sprite(10, 36, (P) => {
    P.rect(2, 33, 6, 3, C.iron)
    P.rect(4, 11, 2, 23, C.iron); P.rect(4, 11, 1, 23, C.ironLight)
    P.rect(1, 3, 8, 8, C.iron)
    P.rect(2, 4, 6, 6, C.glow); P.rect(2, 4, 2, 2, C.glowLight)
    P.rect(4, 4, 1, 6, C.iron)
    P.rect(0, 2, 10, 1, C.iron)
    P.rect(1, 0, 8, 2, C.snow)
  }, { outline: OUTLINE.decor })
}

export function benchSprite() {
  return sprite(26, 13, (P) => {
    P.rect(3, 8, 2, 5, C.woodDark); P.rect(21, 8, 2, 5, C.woodDark)
    P.rect(3, 1, 2, 8, C.woodDark); P.rect(21, 1, 2, 8, C.woodDark)
    P.rect(1, 2, 24, 2, C.wood); P.rect(1, 5, 24, 2, C.wood); P.rect(1, 2, 24, 1, C.woodLight)
    P.rect(0, 8, 26, 2, C.wood); P.rect(0, 8, 26, 1, C.woodLight)
    P.rect(1, 7, 24, 1, C.snow); P.ellipse(8, 7, 4, 1.2, C.snow); P.ellipse(18, 7, 5, 1.2, C.snow)
    P.rect(1, 1, 24, 1, C.snow)
  }, { outline: OUTLINE.decor })
}

// 광장 가운데 크리스마스 트리
export function plazaTreeSprite() {
  return sprite(44, 62, (P) => {
    P.ellipse(22, 57, 15, 4.5, C.woodDark)
    P.ellipse(22, 56, 14, 3.6, C.wood)
    P.ellipse(22, 55, 12, 2.4, C.snow)
    P.rect(20, 48, 4, 8, C.woodDark)
    pineTier(P, 22, 30, 20, 40)
    pineTier(P, 22, 17, 17, 31)
    pineTier(P, 22, 6, 14, 22)
    // 장식
    for (const [x, y, c] of [[14, 44, C.roof], [28, 46, C.glow], [21, 40, C.sky], [33, 42, C.roof], [10, 47, C.glow], [18, 33, C.glow], [26, 30, C.roof], [16, 26, C.sky], [24, 22, C.glow], [20, 14, C.roof], [25, 16, C.glow], [30, 36, C.glowLight], [12, 39, C.glowLight]])
      { P.px(x, y, c); P.px(x, y + 1, shade(c, 0.8)) }
    // 별
    P.rect(21, 0, 2, 6, C.glow); P.rect(19, 2, 6, 2, C.glow); P.px(21, 1, C.glowLight); P.px(22, 2, C.glowLight)
  }, { outline: OUTLINE.decor })
}

export function signpostSprite() {
  return sprite(22, 28, (P) => {
    P.rect(9, 5, 3, 23, C.woodDark); P.rect(9, 5, 1, 23, C.wood)
    P.rect(2, 6, 15, 5, C.woodLight); P.rect(2, 10, 15, 1, C.wood); P.px(17, 7, C.woodLight); P.px(17, 8, C.woodLight); P.px(18, 8, C.woodLight); P.px(17, 9, C.woodLight)
    P.rect(5, 13, 15, 4, C.wood); P.rect(5, 16, 15, 1, C.woodDark); P.px(4, 14, C.wood); P.px(4, 15, C.wood); P.px(3, 14, C.wood)
    P.rect(4, 8, 9, 1, C.woodDark); P.rect(8, 14, 9, 1, C.woodLight)
    P.rect(2, 5, 15, 1, C.snow); P.rect(5, 12, 15, 1, C.snow); P.rect(8, 3, 5, 2, C.snow)
    P.ellipse(10.5, 27, 6, 1.6, C.snow)
  }, { outline: OUTLINE.decor })
}

// ── 공간 연출용 작은 소품 (홀리데이 포인트·눈밭 변화) ──
// 눈 쌓인 나무 울타리 (기둥 3개 + 가로대 2줄)
export function fenceSprite() {
  return sprite(30, 15, (P) => {
    for (const x of [1, 13, 25]) {
      P.rect(x, 3, 3, 12, C.woodDark); P.rect(x, 3, 1, 12, C.wood)
      P.rect(x - 1, 1, 5, 2, C.snow); P.rect(x, 0, 3, 1, C.snowHi)
    }
    for (const y of [6, 10]) { P.rect(0, y, 30, 2, C.wood); P.rect(0, y, 30, 1, C.woodLight) }
    P.rect(4, 5, 9, 1, C.snow); P.rect(16, 5, 9, 1, C.snow); P.rect(6, 9, 6, 1, C.snow); P.rect(18, 9, 5, 1, C.snow)
    P.ellipse(15, 14.4, 15, 1.4, C.snow)
  }, { outline: OUTLINE.decor })
}
// 리본 묶은 작은 선물 상자
export function giftSprite(col = C.roof, ribbon = C.snowHi) {
  return sprite(11, 11, (P) => {
    P.rect(1, 4, 9, 7, col); P.rect(1, 4, 9, 1, shade(col, 1.25)); P.rect(8, 5, 2, 6, shade(col, 0.82))
    P.rect(5, 4, 1, 7, ribbon); P.rect(1, 7, 9, 1, ribbon)
    P.px(3, 2, ribbon); P.px(4, 3, ribbon); P.px(6, 3, ribbon); P.px(7, 2, ribbon); P.px(2, 2, ribbon); P.px(8, 2, ribbon)
    P.rect(1, 3, 9, 1, C.snow)
  }, { outline: OUTLINE.decor })
}
// 빨간 리본 단 작은 침엽수 (홀리데이 포인트)
export function ribbonPineSprite() {
  const w = 20, h = 31
  return sprite(w, h, (P) => {
    const cx = 10
    P.rect(cx - 1, h - 6, 3, 6, C.woodDark)
    pineTier(P, cx, 13, 13, w)
    pineTier(P, cx, 5, 11, 15)
    pineTier(P, cx, 0, 8, 10)
    // 리본 (꼭대기 아래)
    P.rect(cx - 3, 9, 3, 2, C.roof); P.rect(cx + 1, 9, 3, 2, C.roof); P.rect(cx, 9, 1, 2, C.roofDark)
    P.px(cx - 1, 11, C.roof); P.px(cx - 2, 12, C.roofDark); P.px(cx + 1, 11, C.roof); P.px(cx + 2, 12, C.roofDark)
    // 작은 방울 두 개
    P.px(cx - 4, 18, C.glow); P.px(cx + 4, 21, C.roof)
  }, { outline: OUTLINE.background })
}
// 눈에 반쯤 묻힌 바위
export function buriedRockSprite(v = 0) {
  return sprite(16, 9, (P) => {
    P.ellipse(8, 6, 7, 3.6, C.stone)
    P.ellipse(9.5, 7, 5, 2, C.stoneDark)
    P.ellipse(7, 3.6, 5.5, 2.4, C.snow); P.rect(4, 2, 4, 1, C.snowHi)
    P.ellipse(v ? 3 : 13, 7.6, 4, 1.6, C.snow) // 옆에 쌓인 눈
    P.ellipse(8, 8.4, 8, 0.8, C.snow)
  }, { outline: OUTLINE.background })
}
// 건물 발치 눈더미 (가게마다 다른 모양: w 폭, seed)
export function driftSprite(w, seed) {
  const h = 7
  return sprite(w, h, (P) => {
    let s = seed
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const n = 2 + Math.floor(r() * 2)
    for (let k = 0; k < n; k++) {
      const cx = w * (0.25 + 0.5 * (k / Math.max(1, n - 1))) + (r() - 0.5) * 2
      const rx = w * (0.22 + r() * 0.12), ry = 2.2 + r() * 1.6
      P.ellipse(cx, h - ry + 0.6, rx, ry, C.groundShade) // 아랫단 = 지면 눈 명암
      P.ellipse(cx - 0.6, h - ry + 0.1, rx - 0.6, ry - 0.5, C.groundTop) // 윗면 = 가장 밝은 눈
    }
    P.rect(Math.round(w * 0.3), Math.max(1, h - 5), Math.max(2, Math.round(w * 0.22)), 1, C.snowHi)
  }, { outline: OUTLINE.background * 0.6 })
}

// ── 아바타: 주홍 니트 모자 + 남색 더플코트 + 겨자색 목도리 여행자 (아래·위·왼쪽·오른쪽, 걷기 3프레임 + 손 흔들기) ──
// 내 아바타 (가게 탐방하는 플레이어) — 마을 사람들과 같은 그림체지만 한눈에 튀게:
//  빨간 니트 모자 + 남색 코트는 그대로, 빨강·흰 줄무늬 목도리 + 겨자색 도장책 배낭 + 진한 외곽선 + 4/3배 (AVATAR_LOOK)
const AVATAR = {
  hat: '#D6553F', hatD: '#A9402F', hatL: '#EC8A72', hair: '#6B4433', hairD: '#4E3127', skin: '#FFDCC4', skinD: '#F0B89F', coat: '#43507A', coatD: '#2F3858', leg: '#5A5150', blush: '#F3A3A3',
  scarf: '#D6553F', scarfD: '#A9402F', stripe: '#F7F2E8', // 줄무늬 목도리
  pack: '#E9A93A', packD: '#B97F22', packL: '#F6CB72', // 도장책 배낭
}
export const AVATAR_LOOK = { scale: 4 / 3, outline: 0.85 } // scale: 정수면 1배로 그린 뒤 도트를 scale×scale 블록으로 키움(가장 깔끔), 아니면 그 배율로 다시 그림

function avatarPaint(dir, frame, AV = AVATAR) {
  return (P) => {
    const step = frame === 1 ? 1 : frame === 2 ? -1 : 0
    if (AV.hat) {
      // 모자 + 방울
      P.rect(7, 0, 3, 2, C.snowHi)
      P.rect(5, 2, 7, 1, AV.hat); P.rect(4, 3, 9, 3, AV.hat); P.rect(4, 6, 9, 1, AV.hatD)
      if (dir !== 'down') { P.px(5, 3, AV.hatL); P.px(6, 3, AV.hatL) } // 앞모습은 대칭 복사 뒤에 칠함
      for (let x = 4; x < 13; x += 2) P.px(x, 6, AV.hatL)
    } else {
      // 모자 없이 머리카락 (NPC)
      P.rect(5, 3, 7, 1, AV.hair); P.rect(4, 4, 9, 3, AV.hair); P.px(6, 4, AV.hairD); P.px(10, 5, AV.hairD)
    }
    if (AV.long && dir !== 'down') P.rect(dir === 'up' ? 4 : 10, 12, dir === 'up' ? 9 : 4, 4, AV.hair) // 긴 머리
    if (dir === 'down') {
      P.rect(3, 7, 11, 1, AV.hair); P.rect(3, 8, 2, 5, AV.hair); P.rect(12, 8, 2, 5, AV.hair)
      P.rect(5, 8, 7, 4, AV.skin); P.rect(5, 8, 7, 1, AV.hair); P.px(8, 8, AV.skin)
      P.px(6, 10, C.ink); P.px(10, 10, C.ink); P.px(5, 11, AV.blush); P.px(11, 11, AV.blush); P.px(8, 11, AV.skinD)
      mirrorRows(P, 0, 13, 8) // 앞모습 머리(모자·얼굴)는 가운데 8칸 기준 좌우 대칭 (배율 반올림 비뚤어짐 방지)
      if (AV.hat) { P.px(5, 3, AV.hatL); P.px(6, 3, AV.hatL) } // 모자 빛은 왼쪽 위만
    } else if (dir === 'up') {
      P.rect(3, 7, 11, 6, AV.hair); P.rect(5, 8, 1, 4, AV.hairD); P.rect(10, 9, 1, 3, AV.hairD)
      P.rect(7, 11, 3, 2, AV.hairD) // 묶은 머리
    } else {
      // 왼쪽 보기 (오른쪽은 뒤집기)
      P.rect(6, 7, 8, 6, AV.hair); P.rect(4, 8, 6, 4, AV.skin); P.rect(4, 7, 4, 1, AV.hair)
      P.px(5, 10, C.ink); P.px(4, 11, AV.blush); P.px(3, 10, AV.skin); P.rect(12, 9, 2, 4, AV.hairD)
    }
    // 목도리
    const sc = AV.scarf || C.glow, scD = AV.scarfD || C.glowDark
    P.rect(4, 13, 9, 2, sc); P.rect(4, 14, 9, 1, scD)
    if (AV.stripe) for (let x = 5; x < 13; x += 3) P.rect(x, 13, 1, 2, AV.stripe) // 줄무늬
    if (dir !== 'up') { P.rect(dir === 'down' ? 10 : 9, 15, 2, 2, sc); if (AV.stripe) P.rect(dir === 'down' ? 10 : 9, 16, 2, 1, AV.stripe) }
    // 코트
    P.rect(4, 15, 9, 6, AV.coat); P.rect(11, 15, 2, 6, AV.coatD); P.rect(4, 20, 9, 1, AV.coatD)
    if (dir === 'down') { P.px(8, 17, C.snowHi); P.px(8, 19, C.snowHi) }
    // 도장책 배낭: 뒷모습은 등 전체, 옆모습은 등 쪽으로 볼록, 앞모습은 어깨끈만
    if (AV.pack) {
      if (dir === 'up') { P.rect(5, 15, 7, 6, AV.pack); P.rect(5, 15, 7, 1, AV.packL); P.rect(10, 16, 2, 5, AV.packD); P.rect(6, 18, 5, 1, AV.packD); P.px(8, 19, C.roof) }
      else if (dir === 'left') { P.rect(12, 15, 3, 6, AV.pack); P.rect(12, 15, 3, 1, AV.packL); P.rect(14, 16, 1, 5, AV.packD); P.rect(10, 15, 1, 4, AV.packD) }
      else if (dir === 'down') { P.rect(5, 15, 1, 4, AV.packD); P.rect(11, 15, 1, 4, AV.packD) }
    }
    // 팔
    if (frame === 4) {
      // 앉아서 두 팔 번쩍 (미끄럼틀·시소)
      P.rect(3, 10, 1, 5, AV.coat); P.px(3, 9, C.roofDark)
      P.rect(13, 10, 1, 5, AV.coat); P.px(13, 9, C.roofDark)
    } else if (frame === 3) {
      P.rect(3, 15, 1, 4, AV.coat); P.px(3, 19, C.roofDark)
      P.rect(13, 10, 1, 5, AV.coat); P.px(13, 9, C.roofDark) // 손 흔들기
    } else if (dir === 'down' || dir === 'up') {
      P.rect(3, 15 + (step > 0 ? -1 : 0), 1, 4, AV.coat); P.px(3, 19 + (step > 0 ? -1 : 0), C.roofDark)
      P.rect(13, 15 + (step < 0 ? -1 : 0), 1, 4, AV.coatD); P.px(13, 19 + (step < 0 ? -1 : 0), C.roofDark)
    } else {
      P.rect(7 + step, 16, 2, 4, AV.coatD); P.px(7 + step, 20, C.roofDark)
    }
    // 다리 · 장화
    if (frame === 4 && dir === 'down') {
      // 앞을 보고 앉은 다리 (그네): 무릎이 앞으로 → 짧게 보이는 다리 + 장화
      P.rect(5, 21, 2, 1, AV.leg); P.rect(10, 21, 2, 1, AV.leg)
      P.rect(5, 22, 2, 1, C.woodDark); P.rect(10, 22, 2, 1, C.woodDark)
    } else if (frame === 4) {
      // 앉은 다리: 보는 쪽(왼쪽)으로 쭉 뻗음
      P.rect(1, 19, 5, 2, AV.leg); P.rect(0, 18, 1, 3, C.woodDark)
    } else if (dir === 'down' || dir === 'up') {
      P.rect(5, 21, 2, step > 0 ? 1 : 2, AV.leg); P.rect(5, step > 0 ? 22 : 23, 2, 1, C.woodDark)
      P.rect(10, 21, 2, step < 0 ? 1 : 2, AV.leg); P.rect(10, step < 0 ? 22 : 23, 2, 1, C.woodDark)
    } else {
      P.rect(6 - step, 21, 2, 2, AV.leg); P.rect(6 - step, 23, 2, 1, C.woodDark)
      P.rect(9 + step, 21, 2, 2, AV.leg); P.rect(9 + step, 23, 2, 1, C.woodDark)
    }
  }
}

export function avatarSprites() {
  const k = AVATAR_LOOK.scale
  const up = (spr) => { // 최근접 확대 (번짐 없음)
    const cv = canvas(spr.w * k, spr.h * k), c = cv.getContext('2d')
    c.imageSmoothingEnabled = false
    c.drawImage(spr.cv, 0, 0, spr.w * k, spr.h * k)
    return { cv, w: spr.w * k, h: spr.h * k, ax: spr.ax * k, ay: spr.ay * k }
  }
  const make = (dir) => Number.isInteger(k)
    ? [0, 1, 2, 3].map((f) => up(sprite(17, 24, avatarPaint(dir, f), { outline: AVATAR_LOOK.outline })))
    : withScale(k, () => [0, 1, 2, 3].map((f) => sprite(17, 24, avatarPaint(dir, f), { outline: AVATAR_LOOK.outline })))
  const left = make('left')
  return { down: make('down'), up: make('up'), left, right: left.map(mirror) }
}

// ── 마을 사람들 (NPC) — 아바타와 같은 그림체, 색만 다르게. 아이는 작게(0.78배) ──
//  프레임: 0 서기 · 1/2 걷기 · 3 팔 들기(던지기·토닥이기·손 흔들기) · 4 앉아서 두 팔 번쩍(left/right 만). 방향: left / right / down / up
const NPC_PAL = {
  kidA: { hat: '#5F8F7A', hatD: '#456E5D', hatL: '#8DB5A3', hair: '#4E3127', hairD: '#3A241C', skin: '#FFDCC4', skinD: '#F0B89F', coat: '#D6553F', coatD: '#A9402F', leg: '#43507A', blush: '#F3A3A3', scarf: '#F7F2E8', scarfD: '#D9D2C4' },
  kidB: { hat: '#F4B860', hatD: '#D3A158', hatL: '#F7DFAE', hair: '#6B4433', hairD: '#4E3127', skin: '#FFE3CF', skinD: '#F0B89F', coat: '#6F8FAA', coatD: '#4F6F8A', leg: '#5A5150', blush: '#F3A3A3', scarf: '#D6553F', scarfD: '#A9402F' },
  kidC: { hat: '#AFC3DA', hatD: '#8FA6C0', hatL: '#DCE6F0', hair: '#3A2A22', hairD: '#2A1E18', skin: '#F6D2B8', skinD: '#E6AF92', coat: '#F4B860', coatD: '#D3A158', leg: '#43507A', blush: '#F3A3A3', scarf: '#3B6655', scarfD: '#2C4F42' },
  kidD: { hat: '#D6553F', hatD: '#A9402F', hatL: '#EC8A72', hair: '#2F2420', hairD: '#1F1814', skin: '#FFDCC4', skinD: '#F0B89F', coat: '#3B6655', coatD: '#2C4F42', leg: '#5A5150', blush: '#F3A3A3', scarf: '#F4B860', scarfD: '#D3A158' },
  man: { hat: null, hair: '#3A2A22', hairD: '#2A1E18', skin: '#F6D2B8', skinD: '#E6AF92', coat: '#5C6B57', coatD: '#46523F', leg: '#3B3F4E', blush: '#EDB2A0', scarf: '#D6553F', scarfD: '#A9402F' },
  woman: { hat: '#F7F2E8', hatD: '#D9D2C4', hatL: '#FFFFFF', hair: '#6B4433', hairD: '#4E3127', long: true, skin: '#FFE3CF', skinD: '#F0B89F', coat: '#C98A7A', coatD: '#A76E60', leg: '#5A5150', blush: '#F3A3A3', scarf: '#F4B860', scarfD: '#D3A158' },
  walker: { hat: '#43507A', hatD: '#2F3858', hatL: '#6F7CA6', hair: '#4E3127', hairD: '#3A241C', skin: '#F6D2B8', skinD: '#E6AF92', coat: '#8E6E58', coatD: '#6B5242', leg: '#3B3F4E', blush: '#EDB2A0', scarf: '#AFC3DA', scarfD: '#8FA6C0' },
}
export function npcSprites() {
  const person = (pal, k) => withScale(k, () => {
    const make = (dir, n = 4) => Array.from({ length: n }, (_, f) => sprite(17, 24, avatarPaint(dir, f, pal)))
    const left = make('left', 5) // 4 = 앉아서 팔 번쩍 (미끄럼틀·시소)
    return { left, right: left.map(mirror), down: make('down', 5), up: make('up') } // down[4] = 앞 보고 앉기 (그네)
  })
  const out = {}
  for (const id of ['kidA', 'kidB', 'kidC', 'kidD']) out[id] = person(NPC_PAL[id], 0.78)
  for (const id of ['man', 'woman', 'walker']) out[id] = person(NPC_PAL[id], 1)
  const left = [0, 1, 2].map((f) => sprite(15, 11, dogPaint(f), { outline: OUTLINE.decor }))
  out.dog = { left, right: left.map(mirror) }
  // 위아래로 뛰는 강아지: down = 앞모습(이쪽으로), up = 뒷모습(멀어짐). 0 서기 · 1/2 달리기
  out.dog.down = [0, 1, 2].map((f) => sprite(11, 12, dogFrontPaint(f), { outline: OUTLINE.decor }))
  out.dog.up = [0, 1, 2].map((f) => sprite(11, 12, dogBackPaint(f), { outline: OUTLINE.decor }))
  const catL = [0, 1, 2, 3].map((f) => sprite(13, 10, catWalkPaint(f), { outline: OUTLINE.decor }))
  out.cat = { left: catL, right: catL.map(mirror) }
  const magL = [0, 1, 2].map((f) => sprite(10, 8, magpiePaint(f), { outline: 0.3 }))
  out.magpie = { left: magL, right: magL.map(mirror) }
  out.ball = sprite(3, 3, (P) => { P.rect(0, 0, 3, 3, C.snowHi); P.px(2, 2, C.snowMid) }, { outline: 0.3 })
  out.heart = sprite(5, 4, (P) => { P.rect(0, 0, 2, 2, C.roof); P.rect(3, 0, 2, 2, C.roof); P.rect(0, 1, 5, 1, C.roof); P.rect(1, 2, 3, 1, C.roof); P.px(2, 3, C.roof); P.px(1, 0, C.roofLight) }, { outline: false })
  return out
}
// 강아지 (왼쪽 보기): f 0 서기(꼬리 위) · 1/2 달리기(다리·꼬리 번갈아)
// 강아지 앞모습 (이쪽으로 달려옴): 귀 펄럭 · 혀 · 앞다리 번갈아
function dogFrontPaint(f) {
  const fur = '#D9A66B', furD = '#B4834F', furL = '#EDC995'
  return (P) => {
    const flap = f === 1 ? 1 : 0
    P.rect(1, 1 + flap, 2, 3, furD); P.rect(8, 2 - flap, 2, 3, furD) // 귀 (달릴 때 펄럭)
    P.rect(3, 1, 5, 4, fur); P.rect(3, 1, 5, 1, furL) // 머리
    P.px(4, 2, C.ink); P.px(6, 2, C.ink) // 눈
    P.rect(4, 3, 3, 2, furL); P.px(5, 3, C.ink) // 주둥이 · 코
    if (f) P.px(5, 5, '#E58FA0') // 헥헥 혀
    P.rect(3, 6, 5, 1, C.roof) // 빨간 목줄
    P.rect(3, 7, 5, 3, fur); P.rect(4, 7, 3, 2, furL); P.rect(7, 7, 1, 3, furD) // 가슴
    const a = f === 1 ? 1 : 0, b = f === 2 ? 1 : 0
    P.rect(3, 10, 1, 2 - b, fur); P.rect(7, 10, 1, 2 - a, furD) // 앞다리
    P.px(2, 9 + a, furD); P.px(8, 9 + b, furD) // 뒷다리 끝 살짝
  }
}
// 강아지 뒷모습 (멀어져 달림): 꼬리 좌우 · 뒷다리 번갈아
function dogBackPaint(f) {
  const fur = '#D9A66B', furD = '#B4834F', furL = '#EDC995'
  return (P) => {
    P.rect(2, 0, 2, 2, furD); P.rect(7, 0, 2, 2, furD) // 귀
    P.rect(3, 0, 5, 3, fur); P.rect(3, 0, 5, 1, furL) // 뒤통수
    P.rect(3, 3, 5, 1, C.roof) // 목줄
    P.rect(2, 4, 7, 5, fur); P.rect(7, 4, 2, 5, furD); P.rect(3, 4, 2, 3, furL) // 등
    if (f === 2) P.rect(1, 4, 1, 3, furD); else P.rect(9, 4 - (f ? 1 : 0), 1, 3, furD) // 꼬리 흔들기
    const a = f === 1 ? 1 : 0, b = f === 2 ? 1 : 0
    P.rect(3, 9, 1, 3 - a, fur); P.rect(7, 9, 1, 3 - b, furD) // 뒷다리
  }
}
function dogPaint(f) {
  const fur = '#D9A66B', furD = '#B4834F', furL = '#EDC995'
  return (P) => {
    P.ellipse(8, 6, 5, 2.6, fur); P.rect(4, 6, 8, 2, fur); P.rect(5, 4, 6, 1, furL) // 몸
    P.rect(1, 2, 5, 4, fur); P.rect(0, 4, 2, 2, furL); P.px(0, 4, C.ink) // 머리 · 코
    P.px(2, 3, C.ink); P.rect(4, 1, 2, 3, furD) // 눈 · 귀
    P.rect(3, 6, 4, 1, C.roof) // 빨간 목줄
    const a = f === 1 ? 1 : 0, b = f === 2 ? 1 : 0
    P.rect(4 - a, 8, 1, 3 - b, furD); P.rect(6 + a, 8, 1, 3 - a, fur) // 앞다리
    P.rect(10 - b, 8, 1, 3 - a, furD); P.rect(12 + b, 8, 1, 3 - b, fur) // 뒷다리
    if (f === 2) P.rect(13, 4, 2, 1, furD); else { P.px(13, 4, furD); P.px(14, 3, furD); P.px(14, 2, furD) } // 꼬리
  }
}

// 고양이 (왼쪽 보기, 치즈 줄무늬): f 0 서기 · 1/2 걷기 · 3 앉아서 꼬리 흔들기
function catWalkPaint(f) {
  const fur = '#E9A55C', furD = '#C47F3E', furL = '#F6CF9A'
  return (P) => {
    if (f === 3) { // 앉기: 몸이 짧고 높게
      P.rect(4, 3, 6, 5, fur); P.rect(5, 3, 4, 1, furL); P.rect(7, 4, 1, 3, furD) // 몸
      P.rect(1, 1, 5, 4, fur); P.px(1, 0, fur); P.px(5, 0, fur); P.px(2, 2, C.ink); P.px(0, 3, furL) // 머리·귀·눈
      P.rect(4, 8, 2, 2, furD); P.rect(8, 8, 2, 2, fur) // 발
      P.rect(10, 6, 2, 1, furD); P.px(12, 5, furD) // 꼬리 (말아 올림)
      return
    }
    P.rect(4, 4, 7, 3, fur); P.rect(5, 4, 5, 1, furL); P.px(7, 5, furD); P.px(9, 5, furD) // 몸 + 줄무늬
    P.rect(1, 2, 4, 4, fur); P.px(1, 1, fur); P.px(4, 1, fur); P.px(2, 3, C.ink); P.px(0, 4, furL) // 머리·귀·눈
    const a = f === 1 ? 1 : 0, b = f === 2 ? 1 : 0
    P.rect(4 - a, 7, 1, 3 - b, furD); P.rect(5 + a, 7, 1, 3 - a, fur) // 앞다리
    P.rect(9 - b, 7, 1, 3 - a, furD); P.rect(10 + b, 7, 1, 3 - b, fur) // 뒷다리
    P.rect(11, 3, 1, 2, furD); P.px(12, 2 - (f === 2 ? 1 : 0), furD) // 꼬리 (위로)
  }
}

// 까치 (왼쪽 보기): f 0 서기 · 1 쪼기(고개 숙임) · 2 꼬리 치켜들기
function magpiePaint(f) {
  const blk = '#272A40', wht = '#FBFAF6', blue = '#4F6F9A'
  return (P) => {
    const hy = f === 1 ? 2 : 0 // 고개 숙이면 머리가 내려감
    P.rect(1, 1 + hy, 3, 3, blk); P.px(1, 2 + hy, '#5A5F78'); P.px(0, 2 + hy + (f === 1 ? 1 : 0), blk) // 머리 · 부리
    P.rect(3, 3, 4, 3, blk); P.rect(4, 4, 3, 2, wht); P.rect(5, 3, 2, 1, blue) // 몸 · 흰 배 · 푸른 날개
    if (f === 2) { P.rect(7, 2, 2, 1, blk); P.px(9, 1, blue); P.px(8, 1, blk) } else { P.rect(7, 4, 2, 1, blk); P.px(9, 4, blue) } // 긴 꼬리
    P.px(4, 6, '#454B5E'); P.px(6, 6, '#454B5E'); P.px(4, 7, '#454B5E'); P.px(6, 7, '#454B5E') // 다리
  }
}

// 야외 테이블 세트: 둥근 나무 탁자 + 의자, 위에 눈 살짝
//  v 0: 양옆 의자 가지런히 · 1: 왼쪽 의자를 빼서 비스듬히(아래로 밀림), 오른쪽 의자 옆으로 돌아감 · 2: 의자 하나만 (손님이 가져간 듯)
//  지도에선 좌우 뒤집기와 조금씩 어긋난 자리로 "삐뚤게 놓인" 느낌을 냄 (도트라 회전 대신)
export function outdoorTableSprite(v = 0) {
  return sprite(36, 22, (P) => {
    // 의자: 등받이(back 쪽) + 앉는 판 + 다리. dy = 아래로 밀린 정도, side = 옆으로 돌아간 의자(등받이가 옆선으로)
    const chair = (x, dy, back, side = false) => {
      if (side) { P.rect(x, 4 + dy, 5, 1, C.woodDark); P.rect(x, 3 + dy, 5, 1, C.snow) } else P.rect(x + back, 4 + dy, 1, 9, C.woodDark)
      P.rect(x, 10 + dy, 6, 2, C.wood); P.rect(x, 10 + dy, 6, 1, C.woodLight)
      P.rect(x, 12 + dy, 1, 7, C.woodDark); P.rect(x + 5, 12 + dy, 1, 7, C.woodDark)
      P.rect(x, 9 + dy, 6, 1, C.snow); if (!side) P.rect(x + back - 1, 3 + dy, 3, 1, C.snow)
    }
    if (v === 0) { chair(1, 0, 0); chair(27, 0, 5) }
    else if (v === 1) { chair(0, 2, 0); chair(28, 1, 5, true) }
    else chair(27, 1, 5)
    // 탁자: 상판(타원) + 기둥 + 받침
    P.rect(16, 9, 2, 9, C.woodDark); P.rect(16, 9, 1, 9, C.wood)
    P.rect(12, 18, 10, 1, C.woodDark)
    P.ellipse(17, 7.5, 10, 2.8, C.woodDark)
    P.ellipse(17, 6.8, 9.5, 2.4, C.wood)
    P.ellipse(15, 6.2, 6, 1.3, C.woodLight)
    P.ellipse(20, 6.4, 3.5, 1, C.snow) // 상판에 쌓인 눈 조금
    // 찻잔 (첫 탁자만)
    if (v === 0) { P.rect(11, 4, 3, 2, C.paper); P.px(14, 4, C.paper); P.px(11, 3, C.snowMid) }
  }, { outline: OUTLINE.decor })
}

// ── 서촌 주택 (배경 건물 · 탭 없음) — 가게보다 작고, 채도·대비 낮게 ──
//  모든 색을 눈빛(C.snow) 쪽으로 HOUSE.haze 만큼 섞어 겨울 공기에 한 발 물러나게. 1px = 도트 하나 (배율 없음)
const hz = (col) => mix(col, C.snow, HOUSE.haze)

// 현대 한옥: 회청색 기와지붕(양끝이 살짝 들림) + 두툼한 눈 + 흰 회벽 · 나무 기둥 · 창살 + 돌 기단
//  wall: true 면 오른쪽에 기와를 얹은 낮은 담장이 이어짐
export function hanokHouseSprite({ wall = false, lit = false } = {}) {
  const HW = 54, W = HW + (wall ? 14 : 0), H = 38
  const T = hz('#767E88'), TL = hz('#8E959E'), TD = hz('#626973'), TDD = hz('#50565F')
  const WALL = hz('#F2F1EB'), WALLD = hz('#E2E0D7'), POST = hz('#9C806A'), POSTD = hz('#7E6552'), PAPER = hz('#F5EEDF'), LAT = hz('#B09479')
  const ST = hz('#C9CED4'), STD = hz('#B5BBC3'), STL = hz('#DADDE1'), GLOW = hz('#EDCF98'), GLOWL = hz('#F5E2BC')
  const e = (x) => Math.min(1, Math.abs(x + 0.5 - HW / 2) / (HW / 2 - 1))
  const eave = (x) => 19 - Math.round(4 * Math.pow(e(x), 3)) // 처마선: 양 끝이 휘어 올라감
  const ridge = (x) => 8 - Math.round(2 * Math.pow(e(x), 3))
  return sprite(W, H, (P) => {
    // 담장 (집 오른쪽, 낮게): 회벽 + 기와 갓 + 눈
    if (wall) {
      const x0 = HW - 3, x1 = W
      P.rect(x0, 27, x1 - x0, 9, WALL); P.rect(x0, 33, x1 - x0, 3, STD); P.rect(x1 - 2, 27, 2, 9, WALLD)
      for (let x = x0 + 2; x < x1 - 2; x += 5) P.rect(x, 29, 2, 2, LAT) // 꽃담 무늬 조금
      P.rect(x0 - 1, 24, x1 - x0 + 1, 3, TD); P.rect(x0 - 1, 26, x1 - x0 + 1, 1, TDD)
      P.rect(x0 - 1, 22, x1 - x0 + 1, 2, C.snow); P.rect(x0, 22, x1 - x0 - 2, 1, C.snowHi)
    }
    // 돌 기단
    P.rect(5, 33, HW - 10, 5, ST); P.rect(5, 33, HW - 10, 1, STL); P.rect(5, 37, HW - 10, 1, STD)
    for (let x = 10; x < HW - 6; x += 9) P.rect(x, 34, 1, 3, STD)
    P.rect(22, 36, 10, 2, STL) // 디딤돌
    // 흰 회벽 + 나무 기둥 4개 (가는 기둥, 벽이 넓게 보이게)
    P.rect(7, 20, HW - 14, 13, WALL)
    P.rect(HW - 10, 20, 3, 13, WALLD) // 오른쪽 그늘
    for (const x of [7, 18, 35, 46]) { P.rect(x, 20, 1, 13, POST); P.px(x, 32, POSTD) }
    P.rect(7, 20, HW - 14, 1, POSTD); P.rect(7, 21, HW - 14, 1, POST) // 처마 밑 도리
    P.rect(7, 31, HW - 14, 2, WALLD) // 벽 아랫단
    // 양옆 창: 가는 나무 창틀 + 창호지 + 창살 (lit 이면 왼쪽 창에 불빛)
    for (const [x, glow] of [[10, lit], [38, false]]) {
      P.rect(x, 24, 6, 5, POST)
      P.rect(x + 1, 25, 4, 3, glow ? GLOW : PAPER)
      if (glow) P.rect(x + 1, 25, 2, 1, GLOWL)
      P.px(x + 3, 25, LAT); P.px(x + 3, 27, LAT); P.rect(x + 1, 26, 4, 1, LAT)
      P.rect(x - 1, 29, 8, 1, C.snow) // 창턱 눈
    }
    // 가운데 미닫이 유리문 두 짝: 나무 문틀 + 창살 (아래는 나무판)
    P.rect(22, 23, 11, 10, POST)
    P.rect(23, 24, 4, 6, PAPER); P.rect(28, 24, 4, 6, PAPER)
    P.px(24, 24, LAT); P.px(24, 26, LAT); P.px(24, 28, LAT); P.px(30, 25, LAT); P.px(30, 27, LAT); P.px(30, 29, LAT)
    P.rect(23, 27, 4, 1, LAT); P.rect(28, 27, 4, 1, LAT)
    P.rect(23, 30, 9, 3, LAT); P.rect(27, 24, 1, 9, POSTD)
    // 처마 밑 서까래 그늘
    for (let x = 3; x < HW - 3; x++) { P.px(x, eave(x) + 1, POSTD); if (x > 6 && x < HW - 7) P.px(x, eave(x) + 2, POST) }
    // 기와: 세로 골 (밝음·보통·골), 처마 쪽 막새 줄
    for (let x = 1; x < HW - 1; x++) {
      const g = x % 3
      for (let y = ridge(x); y <= eave(x); y++) P.px(x, y, g === 0 ? TD : g === 1 ? TL : T)
      P.px(x, eave(x), TDD)
      if (g === 1) P.px(x, eave(x) - 1, TL)
    }
    // 용마루 + 말려 올라간 양 끝
    for (let x = 2; x < HW - 2; x++) { P.px(x, ridge(x) - 1, TD); P.px(x, ridge(x) - 2, TDD) }
    P.px(2, ridge(2) - 3, TD); P.px(HW - 3, ridge(HW - 3) - 3, TD) // 용마루 끝 살짝 들림
    // 지붕 위 눈: 용마루와 지붕 윗부분만 (기와 골이 아래쪽 절반에 보이게), 아래 끝은 둥근 물결
    for (let x = 4; x < HW - 4; x++) {
      const k = 1 - Math.pow(e(x), 3)
      const lump = Math.round(1.2 * Math.sin(x * 0.5 + 0.8) + 0.6 * Math.sin(x * 1.3))
      const yt = ridge(x) - 3, yb = Math.round(ridge(x) + 1 + 3 * k + lump * k)
      for (let y = yt; y <= yb; y++) P.px(x, y, y === yb ? C.snowMid : y === yt ? C.snowHi : C.snow)
    }
    // 처마 끝 기와 위 눈 조금 (드문드문)
    for (let x = 5; x < HW - 5; x += 6) P.rect(x, eave(x) - 3, 2, 1, C.snow)
    snowBase(P, 3, W - 6, H - 2)
  }, { outline: HOUSE.outline })
}

// 벽돌집: 붉은·갈색 벽돌 2~3층, 평지붕(옥상 난간 + 눈), 작은 창, 층마다 콘크리트 띠
//  floors: 층수 · tone: 'red' | 'brown' · terrace: 맨 위층을 줄이고 오른쪽을 옥상 테라스로 · tank: 옥상 물탱크 · lit: 불 켜진 창 하나
const BRICK = {
  red: { b: '#B07264', d: '#965C50', l: '#C2887A', m: '#C49487' },
  brown: { b: '#9C7764', d: '#836251', l: '#B08D7A', m: '#B49482' },
}
export function brickHouseSprite({ floors = 3, tone = 'red', terrace = false, tank = false, lit = 0 } = {}) {
  const B = Object.fromEntries(Object.entries(BRICK[tone]).map(([k, v]) => [k, hz(v)]))
  const CON = hz('#D6D2CB'), COND = hz('#BDB8B1'), FRAME = hz('#ECEDED'), GL = hz('#94A8B9'), GLL = hz('#B7C7D4')
  const GLOW = hz('#EDCF98'), GLOWL = hz('#F5E2BC'), DOOR = hz('#5E6272'), TANK = hz('#7F9E95'), TANKD = hz('#678379')
  const FH = 13, BW = floors >= 3 ? 36 : 32, ROOF = tank ? 12 : 6
  const W = BW + 4, H = ROOF + floors * FH + 2
  const x0 = 2, x1 = x0 + BW
  const fy = (f) => ROOF + f * FH // f = 0 맨 위층
  const topR = terrace ? x0 + Math.round(BW * 0.6) : x1 // 맨 위층 오른쪽 끝
  let winNo = 0
  const win = (x, y, w, h) => {
    const on = ++winNo === lit
    P_.rect(x - 1, y - 1, w + 2, h + 2, FRAME)
    P_.rect(x, y, w, h, on ? GLOW : GL)
    P_.rect(x, y, w, 1, on ? GLOWL : GLL)
    P_.rect(x + (w >> 1), y, 1, h, FRAME) // 미닫이 창틀
    P_.rect(x - 1, y + h + 1, w + 2, 1, C.snow) // 창턱 눈
  }
  let P_
  const parapet = (a, b, y) => { // 옥상 난간 + 눈
    P_.rect(a - 1, y - 3, b - a + 2, 3, CON); P_.rect(a - 1, y - 1, b - a + 2, 1, COND)
    P_.rect(a - 1, y - 5, b - a + 2, 2, C.snow); P_.rect(a, y - 5, Math.round((b - a) * 0.6), 1, C.snowHi)
    for (let x = a + 2; x < b - 2; x += 7) P_.px(x, y - 6, C.snow)
  }
  return sprite(W, H, (P) => {
    P_ = P
    for (let f = 0; f < floors; f++) {
      const y0 = fy(f), r1 = f === 0 ? topR : x1
      // 벽돌: 2도트 벽돌 + 1도트 줄눈, 줄마다 반 장 엇갈림 (낮은 대비)
      for (let y = y0; y < y0 + FH; y++) {
        const r = y - y0
        for (let x = x0; x < r1; x++) {
          let col = r % 3 === 2 || (x + (Math.floor(r / 3) % 2) * 3) % 6 === 0 ? B.m : B.b
          if (x === x0) col = B.l
          else if (x >= r1 - 3) col = r % 3 === 2 ? B.b : B.d // 오른쪽 그늘
          P.px(x, y, col)
        }
      }
      if (f > 0) P.rect(x0, y0, x1 - x0, 1, CON) // 층 사이 콘크리트 띠
      // 창
      const ground = f === floors - 1
      if (!ground) {
        if (r1 - x0 >= 28) { win(x0 + 5, y0 + 3, 8, 6); win(r1 - 13, y0 + 3, 8, 6) }
        else win(x0 + 5, y0 + 3, 9, 6)
      } else {
        // 1층: 유리문 + 작은 차양, 옆에 작은 창
        const dx = x0 + Math.round(BW * 0.42)
        P.rect(dx - 1, y0 + 2, 9, FH - 2, FRAME)
        P.rect(dx, y0 + 3, 7, FH - 3, DOOR)
        P.rect(dx + 1, y0 + 4, 2, FH - 6, GL); P.rect(dx + 4, y0 + 4, 2, FH - 6, GL)
        P.rect(dx - 3, y0 + 1, 13, 1, CON); P.rect(dx - 3, y0, 13, 1, C.snow) // 차양 + 눈
        win(x0 + 4, y0 + 4, 6, 5)
        win(x1 - 11, y0 + 4, 6, 5)
      }
    }
    // 옥상: 지붕 난간 + 테라스 (난간 기둥)
    parapet(x0, topR, fy(0))
    if (terrace) {
      parapet(topR, x1, fy(1))
      for (let x = topR + 2; x < x1; x += 4) P.rect(x, fy(1) - 9, 1, 4, FRAME)
      P.rect(topR + 1, fy(1) - 9, x1 - topR - 1, 1, FRAME)
      P.rect(topR, fy(0), 1, fy(1) - fy(0) - 5, B.d) // 위층 오른쪽 벽 그늘
    }
    // 옥상 물탱크 (서촌 다세대 옥상의 초록 물탱크)
    if (tank) {
      const tx = topR - 11
      P.rect(tx, fy(0) - 12, 7, 8, TANK); P.rect(tx + 5, fy(0) - 12, 2, 8, TANKD); P.rect(tx, fy(0) - 12, 1, 8, hz('#9DB8AF'))
      P.rect(tx + 1, fy(0) - 9, 5, 1, TANKD)
      P.ellipse(tx + 3.5, fy(0) - 12.5, 4.2, 1.8, C.snow)
    }
    snowBase(P, x0 - 1, BW + 2, H - 2)
  }, { outline: HOUSE.outline })
}

// ── 놀이터 (villageLayout NPCS 'slide' · 'seesaw') — 겨울 놀이터, 가게보다 작고 차분한 색 ──
//  미끄럼틀: 왼쪽 사다리 → 난간 두른 발판 → 오른쪽으로 내려가는 겨자색 미끄럼판. 바닥선 = y 33
export const SLIDE = {
  w: 64, h: 40, ground: 39, // 그림 크기 · 바닥선 y (아이 키 약 21도트 → 발판이 머리 높이쯤)
  ladderX: 10, // 사다리 가운데 (그림 x)
  deck: 14, // 발판 윗면 y
  chute: [23, 56, 36], // 미끄럼판 시작 x · 평평해지는 x · 끝 높이 y
}
export const slideY = (x) => {
  const [x0, x1, y1] = SLIDE.chute
  return x <= x0 ? SLIDE.deck : x >= x1 ? y1 : Math.round(SLIDE.deck + ((x - x0) * (y1 - SLIDE.deck)) / (x1 - x0))
}
export function slideSprite() {
  const F = C.skyDark, FL = C.sky, { deck: D, ground: G } = SLIDE
  return sprite(SLIDE.w, SLIDE.h, (P) => {
    // 바닥 눈
    P.ellipse(10, G, 9, 1.6, C.snow); P.ellipse(60, G - 0.5, 5, 1.8, C.snow)
    // 사다리: 기둥 둘 + 가로대
    P.rect(6, D, 1, G - D + 1, F); P.rect(13, D, 1, G - D + 1, F)
    for (let y = D + 4; y < G; y += 4) P.rect(7, y, 6, 1, FL)
    // 발판 아래 기둥
    P.rect(21, D + 2, 2, G - D - 1, F); P.px(21, D + 2, FL)
    // 발판 + 난간 (난간 위에 눈)
    P.rect(5, D, 19, 2, F); P.rect(5, D, 19, 1, FL)
    P.rect(5, D - 8, 1, 8, F); P.rect(23, D - 8, 1, 8, F); P.rect(5, D - 7, 19, 1, FL)
    P.rect(4, D - 9, 21, 2, C.snow); P.rect(5, D - 9, 12, 1, C.snowHi)
    // 미끄럼판: 겨자색 판 + 옆 테두리
    for (let x = SLIDE.chute[0]; x < SLIDE.w - 2; x++) {
      const y = slideY(x)
      P.px(x, y - 1, C.glowDark) // 가까운 쪽 옆벽
      P.px(x, y, C.glowLight)
      P.rect(x, y + 1, 1, 2, C.glow)
      P.px(x, y + 3, C.glowDark)
    }
    P.rect(57, G, 2, 1, F) // 끝 다리
    // 미끄럼판 위 눈 조금 (가장자리만 — 아이들이 타서 가운데는 반들)
    P.rect(25, slideY(25) - 2, 3, 1, C.snow); P.rect(50, slideY(50) - 2, 4, 1, C.snow)
  }, { outline: OUTLINE.decor })
}

// 시소: 가운데 받침 + 판 (tilt -4..4 = 왼쪽 끝이 tilt 만큼 아래로). 바닥선 = y 15
export const SEESAW = { w: 44, h: 16, ground: 15, pivot: 22, top: 7, half: 20 }
export const seesawY = (x, tilt) => SEESAW.top + Math.round((tilt * (SEESAW.pivot - x)) / SEESAW.half)
export function seesawSprite(tilt = 0) {
  return sprite(SEESAW.w, SEESAW.h, (P) => {
    P.ellipse(22, 15, 10, 1.4, C.snow)
    // 받침 (사다리꼴)
    for (let r = 0; r < 7; r++) P.rect(22 - 1 - Math.round(r * 0.6), 8 + r, 3 + Math.round(r * 1.2), 1, r === 0 ? C.skyLight : C.skyDark)
    // 판 + 손잡이
    for (let x = 2; x < 42; x++) {
      const y = seesawY(x, tilt)
      P.px(x, y, C.roofLight); P.px(x, y + 1, C.roof)
    }
    for (const x of [8, 35]) { const y = seesawY(x, tilt); P.rect(x, y - 3, 1, 3, C.iron); P.rect(x - 1, y - 3, 3, 1, C.ironLight) }
  }, { outline: OUTLINE.decor })
}

// 그네 (villageLayout NPCS 'swing') — 정면에서 본 A자 그네틀 + 의자 둘. 바닥선 = y 43
//  앞뒤로 흔들리는 모습은 "줄이 짧아 보이며 의자가 올라감(뒤로)" · "의자가 내려옴(앞으로)" 으로 표현
export const SWING = {
  w: 50, h: 44, ground: 43, beam: 4,
  seats: [17, 33], // 의자 가운데 x (그림 x)
  chain: 30, // 줄 길이 (도트) — 가만히 있을 때 의자 y = beam + chain
  seatW: 13, // 의자 폭 (줄 간격)
}
export function swingFrameSprite() {
  const F = C.skyDark, FL = C.sky
  return sprite(SWING.w, SWING.h, (P) => {
    P.ellipse(25, SWING.ground, 23, 1.4, C.snow)
    // A자 다리 (양 끝)
    for (const cx of [5, 44]) for (const k of [-1, 1]) for (let y = 4; y < SWING.h; y++) P.px(cx + Math.round((k * (y - 4)) / 10), y, k < 0 ? F : FL)
    // 윗 가로대 + 눈
    P.rect(2, 3, 46, 2, F); P.rect(2, 3, 46, 1, FL)
    P.rect(3, 1, 44, 2, C.snow); P.rect(4, 1, 20, 1, C.snowHi); P.px(9, 3, C.snow); P.px(38, 3, C.snow)
  }, { outline: OUTLINE.decor })
}
// 줄 + 의자 하나 (seatY = 의자 윗면 y). 그네틀과 같은 크기·바닥선이라 같은 자리에 겹쳐 그림
const swingChainCache = new Map()
export function swingChainSprite(seatY) {
  if (swingChainCache.has(seatY)) return swingChainCache.get(seatY)
  const W = SWING.seatW + 2
  const spr = sprite(W, SWING.h, (P) => {
    for (const x of [1, W - 2]) for (let y = SWING.beam + 1; y < seatY; y++) P.px(x, y, (y >> 1) % 2 ? C.ironLight : C.iron)
    P.rect(0, seatY, W, 2, C.wood); P.rect(0, seatY, W, 1, C.woodLight)
  }, { outline: false })
  swingChainCache.set(seatY, spr)
  return spr
}

// 눈천사 (villageLayout NPCS 'angel') — 위에서 본, 눈밭에 등 대고 누운 아이 + 눈에 눌린 천사 자국
//  아이: 머리가 위(북쪽), 팔·다리를 벌렸다 오므렸다. 프레임 0 = 팔 내리고 다리 모음 · 1 = 팔 옆으로 · 2 = 팔 머리 위로·다리 벌림
//  바닥선(발치) = 그림 맨 아래. 자국은 아이 아래에 깔리는 납작한 그림 (외곽선 없음)
export const ANGEL = { w: 26, h: 28 }
export function angelKidSprites() {
  const K = NPC_PAL.kidC
  const kid = (f) => sprite(ANGEL.w, ANGEL.h, (P) => {
    const cx = 13
    // 팔 (몸 뒤에 먼저): 0 옆구리 · 1 수평 · 2 머리 위로 비스듬히
    const arm = (side) => {
      const sx = cx + side * 4 // 어깨
      if (f === 0) { P.rect(side < 0 ? sx - 2 : sx + 1, 12, 2, 6, K.coatD); P.rect(side < 0 ? sx - 2 : sx + 1, 18, 2, 1, C.roofDark) }
      else if (f === 1) { for (let k = 0; k < 6; k++) P.rect(sx + side * (1 + k), 12, 1, 2, K.coatD); P.rect(sx + side * 7, 12, 1, 2, C.roofDark) }
      else { for (let k = 0; k < 6; k++) P.rect(sx + side * (1 + k), 11 - k, 1, 2, K.coatD); P.rect(sx + side * 7, 4, 1, 2, C.roofDark) }
    }
    arm(-1); arm(1)
    // 다리: 모음 / 벌림 (장화 끝)
    const legs = f === 2 ? [[9, -1], [16, 1]] : f === 1 ? [[10, -0.5], [15, 0.5]] : [[10, 0], [15, 0]]
    for (const [x0, dir] of legs) {
      for (let r = 0; r < 6; r++) P.rect(Math.round(x0 + dir * r * 0.5) - 1, 19 + r, 2, 1, K.leg)
      P.rect(Math.round(x0 + dir * 3) - 1, 25, 2, 2, C.woodDark)
    }
    // 코트
    P.rect(cx - 4, 11, 8, 9, K.coat); P.rect(cx + 2, 11, 2, 9, K.coatD); P.rect(cx - 4, 19, 8, 1, K.coatD)
    P.px(cx - 1, 14, C.snowHi); P.px(cx - 1, 17, C.snowHi)
    // 목도리
    P.rect(cx - 4, 9, 8, 2, K.scarf); P.rect(cx - 4, 10, 8, 1, K.scarfD); P.rect(cx + 2, 11, 2, 3, K.scarf)
    // 얼굴 (눈 감고 웃음) + 모자
    P.rect(cx - 3, 4, 6, 5, K.skin); P.rect(cx - 3, 8, 6, 1, K.skinD)
    P.px(cx - 2, 6, C.ink); P.px(cx + 1, 6, C.ink) // 감은 눈
    P.px(cx - 3, 7, K.blush); P.px(cx + 2, 7, K.blush); P.px(cx - 1, 8, C.ink); P.px(cx, 8, C.ink) // 웃는 입
    P.rect(cx - 4, 1, 8, 3, K.hat); P.rect(cx - 4, 3, 8, 1, K.hatD); P.rect(cx - 3, 1, 2, 1, K.hatL)
    P.rect(cx - 1, 0, 2, 1, C.snowHi) // 방울
  }, { outline: OUTLINE.decor })
  return [kid(0), kid(1), kid(2)]
}
export function angelImprintSprite() {
  const E = '#B7C8D8', F = '#D5E0E9', L = C.snowHi
  return sprite(ANGEL.w + 8, ANGEL.h + 2, (P) => {
    const cx = 17
    // 날개: 팔이 쓸고 간 부채꼴 (위·옆) — 가장자리는 진하게, 안쪽엔 쓸린 결
    P.ellipse(cx, 11, 15, 10, E); P.ellipse(cx, 11, 14, 9, F)
    for (const r of [11, 7.5]) for (let a = -2.6; a <= -0.5; a += 0.32) {
      P.px(Math.round(cx + Math.cos(a) * r), Math.round(11 + Math.sin(a) * r * 0.7), E)
      P.px(Math.round(cx - Math.cos(a) * r), Math.round(11 + Math.sin(a) * r * 0.7), E)
    }
    // 치마: 다리가 쓸고 간 사다리꼴
    for (let r = 0; r < 10; r++) { const hw = 5 + Math.round(r * 0.8); P.rect(cx - hw - 1, 18 + r, hw * 2 + 2, 1, E); P.rect(cx - hw, 18 + r, hw * 2, 1, F) }
    // 머리 자국
    P.ellipse(cx, 4, 5, 4, E); P.ellipse(cx, 4, 4, 3, F)
    // 자국 둘레로 밀려난 눈 (밝게)
    P.ellipse(cx - 15, 20, 2.5, 1.5, L); P.ellipse(cx + 15, 19, 2, 1.4, L); P.ellipse(cx - 9, 28.5, 2.2, 1.2, L); P.ellipse(cx + 10, 29, 2.6, 1.2, L)
  }, { outline: false })
}

// 가게 앞 작은 카페 자리 (villageLayout PROPS 'bistro') — 작은 원탁 + 의자 하나, 탁자 위에 케이크 한 조각과 찻잔
//  라프레플루트(조각 케이크 가게)의 잘린 틈 앞처럼 가게 바로 앞에 붙여 두는 용도. 외곽선은 소품 진하기
export function bistroSetSprite() {
  return sprite(24, 18, (P) => {
    // 의자 (왼쪽, 탁자를 보고): 등받이 + 앉는 판 + 다리, 등받이 위에 눈
    P.rect(2, 3, 1, 9, C.woodDark); P.rect(1, 2, 3, 1, C.snow)
    P.rect(2, 9, 6, 2, C.wood); P.rect(2, 9, 6, 1, C.woodLight)
    P.rect(2, 11, 1, 6, C.woodDark); P.rect(7, 11, 1, 6, C.woodDark)
    // 탁자: 둥근 상판 + 기둥 + 받침
    P.rect(15, 8, 2, 8, C.woodDark); P.rect(15, 8, 1, 8, C.wood)
    P.rect(12, 16, 8, 1, C.woodDark)
    P.ellipse(16, 7, 7, 2.2, C.woodDark)
    P.ellipse(16, 6.5, 6.5, 1.8, C.wood)
    P.ellipse(14.5, 6, 3.5, 1, C.woodLight)
    // 케이크 한 조각 (접시 위) + 찻잔
    P.rect(11, 5, 5, 1, C.paper)
    P.rect(12, 3, 3, 2, '#F2D9DE'); P.rect(12, 4, 3, 1, '#E58FA0'); P.px(13, 2, C.roof)
    P.rect(18, 3, 2, 2, C.paper); P.px(20, 4, C.paper); P.px(18, 2, C.snowMid)
  }, { outline: OUTLINE.decor })
}

// ── 크리스마스 전구 줄 (villageLayout LIGHTS) ──
//  긴 나무 기둥(꼭대기에 눈) 사이로 전선이 처지며 걸리고, 전구가 매달려 0.7초마다 색이 한 칸씩 돌아감(반짝)
//  3/4 시점: 땅 위 높이 h 인 점은 화면에서 (발치 y - h)
export const LIGHT = { H: 22, sag: 6, bow: 3, every: 7 } // 기둥 높이·처짐(도트), 세로 줄이 휘는 정도, 전구 간격
const BULBS = ['#E0503C', '#F4B860', '#4FA36B', '#6FA8DC'] // 빨강·등불·초록·파랑
const bulb = (P, bx, top, col) => { P.rect(bx, top, 2, 3, col); P.px(bx, top, shade(col, 1.45)); P.px(bx + 1, top + 2, shade(col, 0.8)) }
export function lightPoleSprite() {
  return sprite(5, LIGHT.H + 3, (P) => {
    const H = LIGHT.H + 3
    P.rect(1, 3, 2, H - 3, C.wood); P.rect(2, 3, 1, H - 3, C.woodDark) // 기둥 (빛은 왼쪽)
    P.rect(0, 5, 4, 1, C.woodDark) // 전선 거는 가로대
    P.rect(0, 1, 4, 2, C.snow); P.rect(1, 0, 2, 1, C.snowHi) // 꼭대기 눈
    P.rect(0, H - 2, 4, 2, C.snow) // 발치 눈
  }, { outline: OUTLINE.decor })
}
// 가로 줄 (동서): 길이 len 도트, 양 끝 기둥 꼭대기에서 가운데로 sag 만큼 처짐. 기준점 = 왼쪽 기둥 발치
export function lightStrandH(len, frame) {
  const { H, sag, every } = LIGHT
  const SH = H + 6
  return sprite(len + 1, SH, (P) => {
    for (let x = 0; x <= len; x++) {
      const t = x / len, y = (SH - 1) - (H - 2) + Math.round(sag * 4 * t * (1 - t)) // 땅(SH-1)에서 기둥 높이만큼 위, 가운데로 처짐
      P.px(x, y, C.iron)
      if (x % every === 3 && x > 2 && x < len - 2) {
        const k = (x - 3) / every
        P.px(x, y + 1, C.ironLight); bulb(P, x - (k % 2), y + 2, BULBS[(k + frame) % BULBS.length])
      }
    }
  }, { outline: false, ax: 0, ay: SH - 2 })
}
// 세로 줄 (남북) 한 칸 조각: 전체 길이 len(땅 위 도트, 북→남) 중 [a, b). dir = 휘는 쪽(+1 오른쪽/-1 왼쪽)
export function lightStrandSlice(len, a, b, frame, dir = 1) {
  const { H, sag, bow, every } = LIGHT
  const W = 9 + bow * 2, c0 = 4 + bow, SH = (b - a) + H + 7
  return sprite(W, SH, (P) => {
    const row = (py, h) => py - h - (b - (SH - 1)) - 1
    for (let py = a; py < b; py++) {
      const t = py / len, h = Math.round(H - 3 - sag * 4 * t * (1 - t)) // 기둥 가로대 높이(H-3)에서 시작
      const cx = c0 + dir * Math.round(bow * Math.sin(Math.PI * t))
      P.px(cx, row(py, h), C.iron)
      if (py % every === 0 && py > 1 && py < len - 2) {
        const k = py / every, side = k % 2 ? -1 : 1, r0 = row(py, h)
        P.px(cx + side, r0 + 1, C.ironLight); bulb(P, side > 0 ? cx + 1 : cx - 2, r0 + 2, BULBS[(k + frame) % BULBS.length])
      }
    }
  }, { outline: false, ay: SH - 2 })
}

// ── 마을 밖 실제 장소 표시 (방향만 대략 맞춤: 남동쪽 경복궁역 · 남서쪽 사직단) ──
const LINE3 = '#EF7C1C' // 서울 지하철 3호선 주황
// 지하철 출입구: 눈 얹힌 유리 캐노피 + 그 아래 남색 '경복궁역' 현판 + 내려가는 계단 + 오른쪽 기둥에 3호선 표지 하나
//  현판 글씨는 7×8 도트 손글씨 (밝은 회색)
const GLYPH = {
  경: ['###..#.', '..#.##.', '..#..#.', '....##.', '.....#.', '..###..', '.#...#.', '..###..'],
  복: ['.#...#.', '.#####.', '.#...#.', '.#####.', '...#...', '#######', '.#####.', '.....#.'],
  궁: ['.#####.', '.....#.', '.......', '#######', '...#...', '..###..', '.#...#.', '..###..'],
  역: ['.##...#', '#..#.##', '#..#..#', '.##..##', '......#', '.#####.', '.....#.', '.....#.'],
  사: ['.##..#.', '.##..#.', '#..#.#.', '#..#.##', '#..#.#.', '.....#.', '.....#.', '.....#.'],
  직: ['####.#.', '.##..#.', '#..#.#.', '#..#.#.', '.......', '.#####.', '.....#.', '.....#.'],
  단: ['####.#.', '#....##', '####.#.', '.....#.', '.......', '.#.....', '.#.....', '.#####.'],
}
// 남색 현판 글씨 (7×8 도트, 한 칸 띄움)
const PLAQUE = '#2F3A5E', PLAQUE_TOP = '#43507A', PLAQUE_BOT = '#232B47', PLAQUE_INK = '#D9DDE3'
const plaqueText = (P, text, x, y) => [...text].forEach((ch, k) => GLYPH[ch].forEach((row, yy) => [...row].forEach((c, xx) => c === '#' && P.px(x + k * 8 + xx, y + yy, PLAQUE_INK))))
export function subwaySprite() {
  return sprite(54, 44, (P) => {
    P.ellipse(25, 42, 26, 2, C.snow)
    // 3호선 표지 기둥 (오른쪽, 입구에서 몇 도트 떨어진 하나만)
    P.rect(48, 13, 2, 29, C.iron); P.rect(48, 13, 1, 29, C.ironLight)
    P.ellipse(49, 8, 4.6, 4.6, LINE3); P.ellipse(48.2, 7, 2.8, 2.6, shade(LINE3, 1.15))
    for (const [x, y] of [[48, 6], [49, 6], [50, 6], [50, 7], [49, 8], [50, 8], [50, 9], [48, 10], [49, 10], [50, 10]]) P.px(x, y, C.snowHi)
    P.rect(46, 3, 6, 1, C.snow); P.rect(47, 2, 4, 1, C.snowHi)
    // 좌우 돌벽
    P.rect(0, 9, 4, 32, C.stoneDark); P.rect(0, 9, 1, 32, C.stoneLight)
    P.rect(36, 9, 4, 32, C.stoneDark); P.rect(36, 9, 1, 32, C.stoneLight)
    // 계단 (안으로 갈수록 어둡게)
    const steps = ['#B9BEC6', '#A3A9B3', '#8C93A0', '#757C8B', '#5E6575', '#4A5062', '#3F4556']
    steps.forEach((col, i) => { P.rect(4, 38 - i * 2.6, 32, 2.6, col); P.rect(4, 38 - i * 2.6, 32, 1, shade(col, 1.1)) })
    P.rect(4, 21, 32, 2.6, '#353A4A')
    P.rect(7, 24, 1, 15, C.ironLight); P.rect(32, 24, 1, 15, C.ironLight) // 난간
    // 캐노피: 철 틀 + 유리 + 눈
    P.rect(0, 4, 40, 5, C.iron); P.rect(0, 4, 40, 1, C.ironLight)
    P.rect(1, 5, 38, 3, C.skyLight); P.rect(2, 5, 12, 1, C.snowHi)
    P.rect(0, 2, 40, 2, C.snow); P.rect(3, 1, 14, 1, C.snowHi); P.rect(22, 1, 12, 1, C.snow)
    // 남색 현판 + 글씨
    P.rect(2, 9, 36, 12, PLAQUE); P.rect(2, 9, 36, 1, PLAQUE_TOP); P.rect(2, 20, 36, 1, PLAQUE_BOT)
    plaqueText(P, '경복궁역', 5, 11)
    P.rect(1, 40, 38, 1, C.snow)
  }, { outline: OUTLINE.decor })
}

// 사직단 앞 홍살문: 붉은 기둥 둘 + 가로대 둘 + 위로 솟은 붉은 살 + 가운데 태극, 가로대 아래 남색 '사직단' 현판
export function hongsalmunSprite() {
  return sprite(40, 46, (P) => {
    P.ellipse(20, 44, 19, 2, C.snow)
    // 돌 받침
    P.rect(2, 41, 7, 3, C.stoneDark); P.rect(31, 41, 7, 3, C.stoneDark); P.rect(2, 41, 7, 1, C.stoneLight); P.rect(31, 41, 7, 1, C.stoneLight)
    // 기둥
    for (const x of [4, 33]) { P.rect(x, 5, 3, 37, C.roof); P.rect(x, 5, 1, 37, C.roofLight); P.rect(x + 2, 5, 1, 37, C.roofDark) }
    // 붉은 살 (위가 뾰족)
    for (let x = 8; x <= 31; x += 3) { P.rect(x, 2, 1, 13, C.roof); P.px(x, 1, C.roofDark) }
    // 가로대 두 줄
    P.rect(1, 12, 38, 3, C.roof); P.rect(1, 12, 38, 1, C.roofLight); P.rect(1, 14, 38, 1, C.roofDark)
    P.rect(1, 5, 38, 2, C.roof); P.rect(1, 5, 38, 1, C.roofLight)
    // 태극 (가운데 위)
    P.ellipse(20, 2.5, 3.2, 3.2, C.roof); P.rect(17, 3, 6, 2, '#3D5A9E'); P.rect(18, 1, 2, 1, '#3D5A9E')
    // 현판: 아래 가로대에 짧은 고리 둘로 매달림
    P.rect(11, 15, 1, 2, C.iron); P.rect(28, 15, 1, 2, C.iron)
    P.rect(7, 17, 26, 12, PLAQUE); P.rect(7, 17, 26, 1, PLAQUE_TOP); P.rect(7, 28, 26, 1, PLAQUE_BOT)
    plaqueText(P, '사직단', 9, 19)
    // 눈
    P.rect(1, 4, 38, 1, C.snow); P.rect(1, 11, 38, 1, C.snow); P.rect(3, 4, 5, 1, C.snowHi)
    P.rect(4, 4, 3, 1, C.snowHi); P.rect(33, 4, 3, 1, C.snowHi); P.rect(8, 16, 24, 1, C.snow)
  }, { outline: OUTLINE.decor })
}
