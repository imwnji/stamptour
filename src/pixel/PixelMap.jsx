// 지도 화면 — 위에서 내려다본 2D 도트 마을
//  - 캔버스 하나에 바닥 + y 순서대로 세운 물체 + 아바타 + 눈송이
//  - 배율은 정수(도트가 번지지 않게), 카메라도 정수 픽셀에 맞춤
//  - 매장 탭 → 통 튀고 → 마을 길(findPath)로 걸어감 → 매장 시트 (store.js). 먼 가게도 WALK.maxSec 안에 도착
//  - 매장 한 번 탭 → 위에 상호명·종류 말풍선, 한 번 더(가게나 말풍선) → 걸어가서 매장 카드·도장
//  - 매장 꾹 누르기(LONG_MS) → 걷지 않고 정보 카드만 (peekStore, 도장은 도착해야)
import { useEffect, useRef } from 'react'
import { useApp } from '../store.js'
import { STORES, STORE_BY_ID, TYPE_LABEL } from '../data/stores.js'
import { NODES, START_NODE, findPath } from '../data/map.js'
import { C } from './colors.js'
import { buildWorld, T, GW, GH, X, Y, POSTCARD_AT, CONTENT } from './world.js'
import { loadShopIcons } from './shopIcons.js'
import { SNOW, VIEW, WALK } from './design.js'
import { AVATAR_LOOK } from './sprites.js'
import { makeDoorDebug } from './debugDoors.js'

// 내 아바타 발밑 고리 (타원 테두리 도트만, 발치 기준 상대 좌표 — 아바타와 같은 도트 크기 AV_K)
const AV_K = AVATAR_LOOK.scale
const AV_DOT = Number.isInteger(AV_K) ? AV_K : 1 // 고리·그림자 도트 크기 (정수 배율이면 아바타 도트와 같게)
const AV_RING = (() => {
  const RX = (9.5 * AV_K) / AV_DOT, RY = (3.2 * AV_K) / AV_DOT, inside = (x, y) => (x / RX) ** 2 + (y / RY) ** 2 <= 1
  const out = []
  for (let y = -Math.ceil(RY); y <= Math.ceil(RY); y++) for (let x = -Math.ceil(RX); x <= Math.ceil(RX); x++) if (inside(x, y) && (!inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1))) out.push([x, y - 1])
  return out
})()
// 내 아바타 머리 위 표시: 인주색 역삼각형 (먹 테두리, 윗줄은 밝게) — 마을 사람들과 구별. 가운데 열(4) = 아바타 가운데
const AV_MARK = [
  '#########',
  '#LLLLLLL#',
  ' #rrrrr# ',
  '  #rrr#  ',
  '   #r#   ',
  '    #    ',
]
const AV_MARK_GAP = 3 // 모자 방울 위 빈 도트

// 움직임 줄이기 설정이면 내리는 눈 끔
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const LONG_MS = 450 // 이만큼 움직이지 않고 누르고 있으면 '꾹 누르기'

// 가게 선택 테두리: 가게 그림의 실제 실루엣을 따라 바깥으로 굵은 흰 도트 테두리
//  호버·한 번 탭(말풍선)·누르는 중·걸어가는 중인 가게에 그림. 확대 단계와 상관없이 화면에서 약 OUTLINE_PX 굵기가 되도록
//  지도 도트 두께를 정하고, (가게, 두께)마다 처음 필요할 때 한 번 만들어 둠
const OUTLINE_PX = 2 // 화면(CSS px) 기준 테두리 굵기 — 지도 도트 1~2칸 (STEP 06.5: 5 → 2, 두꺼운 흰 테두리가 스티커처럼 보이지 않게)
const RING_IN = '#FFFFFF', RING_OUT = '#FFFFFF' // 안쪽·바깥 모두 흰색 (따로 바꿀 수 있게 둘로 둠)
function outlineSprite(spr, R) {
  const inner = Math.max(1, Math.round(R * 0.4))
  const RING = [[inner, RING_IN], [R, RING_OUT]] // [이 거리(도트)까지, 색]
  const w = spr.w, h = spr.h, W = w + R * 2, H = h + R * 2
  const src = document.createElement('canvas'); src.width = w; src.height = h
  const sg = src.getContext('2d')
  sg.imageSmoothingEnabled = !!spr.mips // 큰 원본 그림은 화면에서처럼 부드럽게 줄여서 모양을 잼
  sg.drawImage(spr.mips ? spr.mips[spr.mips.length - 1] : spr.cv, 0, 0, w, h)
  const a = sg.getImageData(0, 0, w, h).data
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 110
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  for (let y = -R; y < h + R; y++)
    for (let x = -R; x < w + R; x++) {
      if (inside(x, y)) continue
      let d = Infinity
      for (let dy = -R; dy <= R && d > 1; dy++) for (let dx = -R; dx <= R; dx++) { const q = Math.max(Math.abs(dx), Math.abs(dy)); if (q < d && inside(x + dx, y + dy)) d = q }
      const ring = RING.find(([r]) => d <= r)
      if (ring) { g.fillStyle = ring[1]; g.fillRect(x + R, y + R, 1, 1) }
    }
  return { cv, w: W, h: H, ax: spr.ax + R, ay: spr.ay + R }
}
const LEAD = 0.16 // 아바타를 화면 가운데보다 조금 아래에 → 코스가 이어지는 북쪽(위)이 더 보이게

export default function PixelMap({ onReady }) {
  const ref = useRef()
  const bubble = useRef()
  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    let alive = true, raf = 0, world = null, doorDebug = null
    let dpr = 1, base = 3, zoom = 0
    let safeTop = 0, safeBot = 0
    // 확대 범위: 최소 2배(도트가 읽히는 크기) ~ 기본 +4단계, 항상 정수 배율
    // ?debug 에서만: 2배 아래 한 단계 더 = '한눈에 보기' (배치 고칠 때 마을 전체 확인용 — 길·가게 전체가 머리말·안내 쪽지를 빼고 다 들어오는 배율, 카메라 고정)
    const DEBUG_OV = location.search.includes('debug')
    let overview = 1, uiTop = 0, uiBot = 0
    const OV = { x0: CONTENT.x0, x1: CONTENT.x1, y0: CONTENT.y0 + (VIEW.bounds + VIEW.boundsTop - 1) * T, y1: CONTENT.y1 - 6 * T }
    const zMin = () => 2 - base - (DEBUG_OV ? 1 : 0)
    const isOverview = () => DEBUG_OV && zoom <= zMin()
    const scale = () => (isOverview() ? overview : Math.max(1, Math.min(14, base + zoom)))
    const clampZoom = (z) => Math.max(zMin(), Math.min(4, z))

    const resize = () => {
      const r = cv.parentElement.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 3)
      cv.width = Math.round(r.width * dpr)
      cv.height = Math.round(r.height * dpr)
      base = Math.max(2, Math.round(cv.width / (T * VIEW.tiles))) // 기본 배율 (정수 — 도트가 번지지 않게)
      // 카메라 안전 영역 (STEP 06.5): 고정 머리말·아래 버튼에 가려지는 화면 높이 — 이만큼 지도를 더 끌어올릴 수 있고, 고른 가게는 이 안으로 맞춤
      safeTop = 76 * dpr; safeBot = 104 * dpr
      uiTop = 100 * dpr; uiBot = 170 * dpr // 한눈에 보기: 머리말 / 아래 버튼·안내 쪽지 자리
      const f = Math.min(cv.width / (OV.x1 - OV.x0), (cv.height - uiTop - uiBot) / (OV.y1 - OV.y0))
      overview = f >= 1 ? Math.floor(f) : f // 정수로 맞출 수 있으면 정수(도트 그대로), 작은 화면이면 소수 배율
      zoom = clampZoom(zoom)
    }
    resize()
    window.addEventListener('resize', resize)

    // ── 상태 ──
    const [nx, nz] = NODES[useApp.getState().avatarNode] || NODES[START_NODE]
    const av = { x: X(nx), y: Y(nz), dir: 'down', walk: null, waveUntil: 0 }
    const cam = { x: av.x, y: av.y - 20, follow: true, pan: null } // pan: 고른 가게를 안전 영역에 맞추는 목표 y
    const hops = {}
    const sparkles = {}
    const flakes = Array.from({ length: REDUCED ? 0 : SNOW.flakes }, () => ({ x: Math.random(), y: Math.random(), v: (0.03 + Math.random() * 0.05) * SNOW.flakeSpeed, s: Math.random() < 0.2 ? 2 : 1, ph: Math.random() * 6 }))

    const startWalk = (id) => {
      const from = useApp.getState().avatarNode
      const pts = findPath(from, 'f_' + id).map(([x, z]) => [X(x), Y(z)])
      pts[0] = [av.x, av.y]
      let len = 0
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      av.walk = { pts, seg: 0, d: 0, id, speed: Math.max(WALK.speed * T, len / WALK.maxSec) } // 실제 거리에 비례하지 않게, 오래 기다리지 않게
      cam.follow = true
    }
    const teleport = ({ storeId }) => {
      const s = storeId ? STORE_BY_ID[storeId] : null
      const [x, z] = s ? s.front : NODES[START_NODE]
      av.walk = null
      av.x = X(x); av.y = Y(z)
      av.dir = s ? 'up' : 'down'
      cam.follow = true
      if (s) setTimeout(() => (hops[s.id] = performance.now()), 450)
    }
    // 순간이동: 걷던 길의 끝(가게 문 앞)으로 바로 옮기고 카메라도 한 번에 → 평소처럼 도착 처리
    const warp = () => {
      const w = av.walk
      const E = w.pts[w.pts.length - 1]
      av.walk = null
      av.x = E[0]; av.y = E[1]; av.dir = 'up'
      cam.follow = true; cam.snap = true
      hops[w.id] = performance.now() + 120
      setTimeout(() => useApp.getState().arrived(w.id), 260)
    }
    const unsub = useApp.subscribe((st, prev) => {
      if (st.walkTarget && st.walkTarget !== prev.walkTarget) startWalk(st.walkTarget)
      if (st.teleport && st.teleport !== prev.teleport) teleport(st.teleport)
      if (st.warp !== prev.warp && av.walk) warp()
      if (st.postcard && st.postcard !== prev.postcard) sparkles[st.postcard.storeId] = performance.now()
    })

    // ── 입력: 탭 / 끌기 / 두 손가락 · 휠 확대 ──
    const pts = new Map()
    let drag = null, pinch = null
    const toWorld = (ex, ey) => {
      const r = cv.getBoundingClientRect()
      const s = scale()
      return [cam.x + ((ex - r.left) * dpr - cv.width / 2) / s, cam.y + ((ey - r.top) * dpr - cv.height / 2) / s]
    }
    // 꾹 누르기: 손가락이 닿을 때 타이머를 켜고, 움직이거나·두 손가락이 되거나·일찍 떼면 취소
    const cancelLong = () => { if (drag?.timer) { clearTimeout(drag.timer); drag.timer = 0 } }
    const onDown = (e) => {
      cv.setPointerCapture?.(e.pointerId)
      pts.set(e.pointerId, [e.clientX, e.clientY])
      if (pts.size === 1) {
        drag = { x: e.clientX, y: e.clientY, moved: false, timer: 0, long: false }
        const hit = canAct() && hitShop(...toWorld(e.clientX, e.clientY))
        press = hit ? hit.store.id : null // 누르는 동안 테두리
        if (hit) {
          const d = drag
          d.timer = setTimeout(() => {
            d.timer = 0
            if (drag !== d || d.moved || !canAct()) return
            d.long = true
            hops[hit.store.id] = performance.now() // 통 튀며 '눌렸다' 알림
            navigator.vibrate?.(15) // 안드로이드만 (iOS 사파리는 무시)
            sel = null
            useApp.getState().peekStore(hit.store.id)
          }, LONG_MS)
        }
      }
      if (pts.size === 2) {
        cancelLong()
        const [a, b] = [...pts.values()]
        pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }
        drag = null
      }
    }
    const onMove = (e) => {
      // 마우스 호버: 누르지 않은 채 가게 위에 올리면 말풍선 + 테두리, 커서는 손가락
      if (e.pointerType === 'mouse' && !pts.size) {
        const h = canAct() ? hitShop(...toWorld(e.clientX, e.clientY)) : null
        hov = h ? h.store.id : null
        cv.style.cursor = hov ? 'pointer' : ''
        return
      }
      if (!pts.has(e.pointerId)) return
      const prev = pts.get(e.pointerId)
      pts.set(e.pointerId, [e.clientX, e.clientY])
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()]
        const d = Math.hypot(a[0] - b[0], a[1] - b[1])
        if (d / pinch.d > 1.3) { zoom++; pinch.d = d }
        else if (d / pinch.d < 0.77) { zoom--; pinch.d = d }
        zoom = clampZoom(zoom)
        return
      }
      if (!drag) return
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { drag.moved = true; cancelLong(); press = null }
      if (drag.moved && useApp.getState().phase === 'map') {
        const s = scale()
        cam.x -= ((e.clientX - prev[0]) * dpr) / s
        cam.y -= ((e.clientY - prev[1]) * dpr) / s
        cam.follow = false; cam.pan = null
      }
    }
    const onUp = (e) => {
      pts.delete(e.pointerId)
      if (pts.size < 2) pinch = null
      cancelLong()
      press = null
      // 꾹 누르기로 이미 정보를 띄웠으면, 손을 뗄 때 탭(걸어가기)으로 처리하지 않음
      if (drag && !drag.moved && !drag.long && pts.size === 0) tap(...toWorld(e.clientX, e.clientY))
      if (pts.size === 0) drag = null
    }
    const onWheel = (e) => {
      e.preventDefault()
      zoom = clampZoom(zoom + (e.deltaY < 0 ? 1 : -1))
    }
    cv.addEventListener('pointerdown', onDown)
    cv.addEventListener('pointermove', onMove)
    cv.addEventListener('pointerup', onUp)
    cv.addEventListener('pointercancel', onUp)
    cv.addEventListener('wheel', onWheel, { passive: false })
    // 캔버스를 벗어나면 호버 해제 (단, 말풍선으로 옮겨 가는 건 유지 → 말풍선을 눌러 들어갈 수 있게)
    const onLeave = (e) => { if (e.pointerType === 'mouse' && e.relatedTarget !== bubble.current) { hov = null; cv.style.cursor = '' } }
    const onBubbleLeave = (e) => { if (e.relatedTarget !== cv) hov = null }
    cv.addEventListener('pointerleave', onLeave)
    bubble.current?.addEventListener('pointerleave', onBubbleLeave)
    // 꾹 누를 때 뜨는 브라우저 메뉴(이미지 저장·우클릭 메뉴) 막기
    const onCtx = (e) => e.preventDefault()
    cv.addEventListener('contextmenu', onCtx)

    // 지금 가게를 누를 수 있는 상태인지 (걷는 중·카드/저널/종이 지도가 열려 있으면 안 됨)
    const canAct = () => {
      const st = useApp.getState()
      return !!world && st.phase === 'map' && !st.walkTarget && !st.activeStore && !st.journal && !st.paperMap && !st.moodOpen
    }
    // 이 월드 좌표에 있는 가게 (겹치면 앞쪽 = y 가 큰 가게)
    const hitShop = (wx, wy) => {
      if (!world) return null
      let hit = null
      for (const o of world.buildings) {
        const x0 = o.x - o.spr.ax, y0 = o.y - o.spr.ay
        if (wx >= x0 && wx < x0 + o.spr.w && wy >= y0 - 6 && wy < o.y + 10 && (!hit || o.y > hit.y)) hit = o
      }
      return hit
    }
    // 탭 두 번: 처음 누르면 가게 위에 이름·종류 말풍선만, 같은 가게(또는 말풍선)를 한 번 더 누르면 들어가기
    //  (들어가기 = 그 가게로 걸어가서 매장 카드·도장. 이미 그 앞이면 바로 카드)
    let sel = null // 말풍선이 떠 있는 가게 id
    let hov = null // 마우스가 올라가 있는 가게 id (호버)
    let press = null // 손가락·마우스로 누르고 있는 가게 id
    const outlines = {} // '가게 id:두께' → 테두리 그림
    const enter = (id) => {
      if (!canAct()) return
      sel = null
      hops[id] = performance.now()
      setTimeout(() => useApp.getState().tapStore(id), 200) // 통 튀는 0.2초 후 출발
    }
    // 고른 가게(그림 + 위 말풍선)가 머리말·아래 버튼에 가리면 안전 영역 안으로 카메라를 살짝 옮김 (STEP 06.5)
    const showInSafeArea = (o) => {
      if (isOverview()) return
      const s = scale(), vh = cv.height / s
      const top = o.y - o.spr.ay - (56 * dpr) / s, bottom = o.y + 4 // 말풍선 높이 ≈ 56 CSS px
      const viewTop = cam.y - vh / 2 + safeTop / s, viewBot = cam.y + vh / 2 - safeBot / s
      const dy = bottom > viewBot ? bottom - viewBot : top < viewTop ? top - viewTop : 0
      if (dy) { cam.follow = false; cam.pan = cam.y + dy }
    }
    const tap = (wx, wy) => {
      if (!canAct()) return
      const hit = hitShop(wx, wy)
      if (!hit) { sel = null; return } // 빈 곳을 누르면 말풍선 닫기
      const id = hit.store.id
      if (sel === id) return enter(id)
      sel = id
      hops[id] = performance.now()
      showInSafeArea(hit)
      useApp.getState().markHintSeen()
    }
    const onBubble = (e) => { e.stopPropagation(); if (sel || hov) enter(sel || hov) }
    bubble.current?.addEventListener('click', onBubble)

    // ── 그리기 ──
    let last = performance.now()
    const frame = (now) => {
      if (!alive) return
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!world) return
      const s = scale()

      // 걷기
      const w = av.walk
      let moving = false
      if (w) {
        let move = w.speed * dt
        while (move > 0 && w.seg < w.pts.length - 1) {
          const A = w.pts[w.seg], B = w.pts[w.seg + 1]
          const len = Math.hypot(B[0] - A[0], B[1] - A[1])
          const rem = len - w.d
          if (move < rem) { w.d += move; move = 0 } else { move -= rem; w.seg++; w.d = 0 }
        }
        if (w.seg >= w.pts.length - 1) {
          const E = w.pts[w.pts.length - 1]
          av.x = E[0]; av.y = E[1]; av.dir = 'up'; av.walk = null
          setTimeout(() => useApp.getState().arrived(w.id), 260)
        } else {
          const A = w.pts[w.seg], B = w.pts[w.seg + 1]
          const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1
          const dx = (B[0] - A[0]) / len, dy = (B[1] - A[1]) / len
          av.x = A[0] + dx * w.d; av.y = A[1] + dy * w.d
          av.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
          moving = true
        }
      }

      // 카메라
      const vw = cv.width / s, vh = cv.height / s
      if (cam.follow) {
        const k = cam.snap ? 1 : 1 - Math.exp(-dt * 5)
        cam.snap = false
        cam.x += (av.x - cam.x) * k
        cam.y += (av.y - Math.round(vh * LEAD) - cam.y) * k
      }
      // 길·가게가 있는 범위 밖으로는 멀리 못 가게 (빈 숲으로 길을 잃지 않게)
      const bw = CONTENT.x1 - CONTENT.x0, bh = CONTENT.y1 - CONTENT.y0
      cam.x = vw >= bw ? (CONTENT.x0 + CONTENT.x1) / 2 : Math.max(CONTENT.x0 + vw / 2, Math.min(CONTENT.x1 - vw / 2, cam.x))
      if (isOverview()) { cam.x = (OV.x0 + OV.x1) / 2; cam.y = (OV.y0 + OV.y1) / 2 + (uiBot - uiTop) / 2 / s } // 한눈에 보기(?debug): 고정
      else {
        // 아래 버튼 높이만큼 더 끌어올릴 수 있게 (맨 아래 경복궁역·사직단·큰길이 버튼 뒤에 갇히지 않게) — 길·가게 좌표는 그대로
        const yMax = CONTENT.y1 - vh / 2 + safeBot / s
        if (cam.follow) cam.pan = null
        if (cam.pan != null) { cam.y += (cam.pan - cam.y) * Math.min(1, dt * 8); if (Math.abs(cam.pan - cam.y) < 0.5) cam.pan = null }
        cam.y = vh >= bh + safeBot / s ? (CONTENT.y0 + CONTENT.y1 + safeBot / s) / 2 : Math.max(CONTENT.y0 + vh / 2, Math.min(yMax, cam.y))
      }
      const ox = Math.round(cam.x - vw / 2), oy = Math.round(cam.y - vh / 2)

      ctx.imageSmoothingEnabled = false
      ctx.fillStyle = C.ground // 바닥 밖 빈 곳 = 지면 눈 색
      ctx.fillRect(0, 0, cv.width, cv.height)
      // 바닥 (보이는 부분만)
      const sx = Math.max(0, ox), sy = Math.max(0, oy)
      const sw = Math.min(GW, Math.ceil(ox + vw) + 1) - sx, sh = Math.min(GH, Math.ceil(oy + vh) + 1) - sy
      ctx.imageSmoothingEnabled = s < 1 // 1배보다 작은 한눈에 보기에서만 바닥을 부드럽게 (줄눈이 깨져 보이지 않게)
      if (sw > 0 && sh > 0) ctx.drawImage(world.ground, sx, sy, sw, sh, (sx - ox) * s, (sy - oy) * s, sw * s, sh * s)
      ctx.imageSmoothingEnabled = false

      // 물체 + 아바타 (y 순서)
      const t = now / 1000
      const avFrame = moving ? [1, 0, 2, 0][Math.floor(t * 8) % 4] : now < av.waveUntil ? (Math.floor(t * 3) % 2 ? 3 : 0) : 0
      const avSpr = world.avatar[av.dir][avFrame]
      const ax = Math.round(av.x), ay = Math.round(av.y)
      const stamps = useApp.getState().stamps
      let drewAv = false
      const drawSpr = (spr, x, y, lift = 0) => {
        const dx = (x - spr.ax - ox) * s, dy = (y - spr.ay - oy - lift) * s
        if (dx > cv.width || dy > cv.height || dx + spr.w * s < 0 || dy + spr.h * s < 0) return
        if (spr.mips) {
          // 원본 그대로 쓰는 큰 그림: 화면 크기 이상인 가장 작은 단계를 부드럽게 줄여 그림
          const tw = spr.w * s
          let m = spr.mips[0]
          for (const k of spr.mips) if (k.width >= tw) m = k
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(m, dx, dy, tw, spr.h * s)
          ctx.imageSmoothingEnabled = false
          return
        }
        ctx.drawImage(spr.cv, dx, dy, spr.w * s, spr.h * s)
      }
      const drawAvatar = () => {
        // 내 아바타 발밑 표시: 인주색 도트 고리 (RPG 플레이어 표시처럼, 마을 사람들과 구별)
        ctx.fillStyle = C.roof
        for (const [rx, ry] of AV_RING) ctx.fillRect((ax + rx * AV_DOT - ox) * s, (ay + ry * AV_DOT - oy) * s, AV_DOT * s, AV_DOT * s)
        ctx.fillStyle = C.snowDeep
        ctx.globalAlpha = 0.3
        const r5 = Math.round(5 * AV_K), r4 = Math.round(4 * AV_K), d1 = Math.round(AV_K) // 그림자도 정수 도트로
        ctx.fillRect((ax - r5 - ox) * s, (ay - d1 - oy) * s, (2 * r5 + 1) * s, 2 * d1 * s)
        ctx.fillRect((ax - r4 - ox) * s, (ay - 2 * d1 - oy) * s, (2 * r4 + 1) * s, d1 * s)
        ctx.globalAlpha = 1
        drawSpr(avSpr, ax, ay, moving && avFrame ? Math.round(AV_K) : 0) // 걸을 때 통통 튀는 높이도 도트 크기만큼
        drewAv = true
      }
      const showDetail = zoom >= VIEW.detailFrom // 축소하면 작은 장식은 숨기고 가게 중심으로
      for (const o of world.objs) {
        const cw = o.cull || o.spr.w
        if (o.y < oy - 40 || o.y - o.spr.h > oy + vh + 8 || o.x + cw < ox || o.x - cw > ox + vw) continue
        if (o.detail && !showDetail) continue
        if (!drewAv && o.y > ay) drawAvatar()
        // 마을 사람들: 매 프레임 모습·위치 (움직임 줄이기 설정이면 멈춘 모습)
        if (o.kind === 'npc') {
          const a = o.anim(REDUCED ? 0 : t)
          if (!a || (REDUCED && a.spr.w < 6)) continue
          const nx = o.x + (a.dx || 0)
          if (a.spr.h > 11 && !a.noShadow) { // 사람·강아지·고양이 발밑 그림자 (그네 줄처럼 noShadow 면 생략)
            // shadowDy: 땅 위치는 고정인 채 lift 로 위아래 오가는 NPC(끌려가는 주인·강아지) — 그림자도 실제 발밑을 따라감
            ctx.fillStyle = C.groundShade // 새 지면 눈 명암과 같은 청회색
            ctx.fillRect((nx - 4 - ox) * s, (o.y + (a.shadowDy || 0) - 1 - oy) * s, 9 * s, 2 * s)
          }
          if (a.dogOf && !REDUCED) { // 목줄: 주인 손 → 강아지 목 (1도트 선)
            const d = a.dogOf.dir, hx = nx - d * 1.5 * T + d * 4, hy = o.y - 9, gx = nx + d * 3, gy = o.y - 6
            ctx.fillStyle = C.roofDark
            const n = Math.ceil(Math.abs(gx - hx))
            for (let k = 0; k <= n; k++) { const u = k / n; ctx.fillRect(Math.round(hx + (gx - hx) * u - ox) * s, Math.round(hy + (gy - hy) * u + Math.sin(u * Math.PI) * 2 - oy) * s, s, s) }
          }
          if (a.rope && !REDUCED) { // 끈(목줄 등): [x1, y1, x2, y2] 지도 좌표(px), 가운데가 2도트 처지는 1도트 선
            const [hx, hy, gx, gy] = a.rope
            ctx.fillStyle = C.roofDark
            const n = Math.max(1, Math.ceil(Math.max(Math.abs(gx - hx), Math.abs(gy - hy))))
            for (let k = 0; k <= n; k++) { const u = k / n; ctx.fillRect(Math.round(hx + (gx - hx) * u - ox) * s, Math.round(hy + (gy - hy) * u + Math.sin(u * Math.PI) * 2 - oy) * s, s, s) }
          }
          drawSpr(a.spr, nx, o.y, a.lift || 0)
          continue
        }
        let lift = 0
        // 토끼: 가끔 한 번 깡충 (움직임 줄이기 설정이면 가만히)
        if (o.kind === 'bunny' && !REDUCED) { const ph = (t + o.hop) % 7; if (ph < 0.3) lift = Math.round(Math.sin((ph / 0.3) * Math.PI) * 3) }
        if (o.kind === 'shop') {
          const h = hops[o.store.id]
          if (h && now - h < 220) lift = Math.round(Math.sin(((now - h) / 220) * Math.PI) * 4)
        }
        if (o.kind === 'shop') {
          const id = o.store.id, ws = useApp.getState().walkTarget
          if (id === sel || id === hov || id === press || id === ws) {
            const R = Math.max(1, Math.min(2, Math.round((OUTLINE_PX * dpr) / s))), key = id + ':' + R
            drawSpr((outlines[key] ||= outlineSprite(o.spr, R)), o.x, o.y, lift)
          }
        }
        drawSpr(o.spr, o.x, o.y, lift)
        if (o.kind === 'shop' && stamps[o.store.id]) {
          const [px, py] = o.postcard || POSTCARD_AT[o.store.model] || POSTCARD_AT.default
          drawSpr(world.postcards[o.store.id], o.x + px, o.y + py, lift)
          const sp = sparkles[o.store.id]
          if (sp && now - sp < 1600) {
            ctx.fillStyle = C.glowLight
            for (let k = 0; k < 6; k++) {
              const a = k * 1.05 + (now - sp) / 300
              const r = 8 + ((now - sp) / 1600) * 10
              const qx = Math.round(o.x + px + Math.cos(a) * r), qy = Math.round(o.y + py - 6 + Math.sin(a) * r)
              ctx.fillRect((qx - ox) * s, (qy - oy) * s, s, s)
              if (k % 2 === 0) ctx.fillRect((qx - ox - 1) * s, (qy - oy) * s, 3 * s, s), ctx.fillRect((qx - ox) * s, (qy - oy - 1) * s, s, 3 * s)
            }
          }
        }
      }
      if (!drewAv) drawAvatar()
      // 아바타 머리 위 역삼각형 (나무·건물에 가리지 않게 물체 다음에, 천천히 위아래로 1도트)
      {
        const bob = REDUCED ? 0 : Math.round((Math.sin(t * 3.2) + 1) / 2)
        const lift = moving && avFrame ? Math.round(AV_K) : 0
        const mx = ax - 4, my = ay - avSpr.ay - lift - AV_MARK_GAP - AV_MARK.length - bob
        const col = { '#': C.ink, L: C.roofLight, r: C.roof }
        AV_MARK.forEach((row, yy) => {
          for (let xx = 0; xx < row.length; xx++) {
            const c = col[row[xx]]
            if (!c) continue
            ctx.fillStyle = c
            ctx.fillRect((mx + xx - ox) * s, (my + yy - oy) * s, s, s)
          }
        })
      }

      // 가게 말풍선: 한 번 누른 가게(또는 걸어가는 중인 가게) 위에 상호명 + 종류 키워드만
      const ws = useApp.getState().walkTarget
      if (sel && !canAct() && !ws) sel = null // 카드·저널·지도가 열리면 닫기
      if (hov && !canAct()) hov = null
      const bt = ws || sel || hov // 걷는 중 > 한 번 탭 > 마우스 호버
      const bel = bubble.current
      if (bel) {
        const o = bt && world.buildings.find((b) => b.store.id === bt)
        if (o) {
          if (bel.dataset.id !== bt) {
            const st = o.store
            bel.dataset.id = bt
            bel.querySelector('b').textContent = st.name
            bel.querySelector('i').textContent = st.category || TYPE_LABEL[st.type]
            bel.setAttribute('aria-label', `${st.name} 들어가기`)
          }
          bel.classList.toggle('tappable', !ws) // 걷는 중엔 누를 수 없음
          const bx = ((o.x - ox) * s) / dpr, by = ((o.y - o.spr.ay - oy) * s) / dpr
          bel.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by - 6)}px) translate(-50%, -100%)`
          bel.hidden = false
        } else if (!bel.hidden) { bel.hidden = true; bel.dataset.id = '' }
      }

      // 개발용 진입로 검증 표시 (?debug=doors)
      if (doorDebug) doorDebug(ctx, ox, oy, s, av.walk)

      // 내리는 눈 (화면 기준, 한 도트 크기)
      ctx.fillStyle = C.snowHi
      for (const f of flakes) {
        f.y += f.v * dt
        f.x += Math.sin(t * 0.8 + f.ph) * 0.004 * dt * 10
        if (f.y > 1) { f.y -= 1; f.x = Math.random() }
        const qx = Math.round((f.x * cv.width) / s) * s, qy = Math.round((f.y * cv.height) / s) * s
        ctx.globalAlpha = 0.75
        ctx.fillRect(qx, qy, f.s * s, f.s * s)
      }
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(frame)

    // 월드 만들기 (무거워서 로딩 화면이 먼저 그려지게 한 박자 뒤에)
    const tm = setTimeout(async () => {
      await loadShopIcons() // 가게 아이콘 그림을 먼저 불러옴
      if (!alive) return
      world = buildWorld()
      if (import.meta.env.DEV && location.search.includes('debug=doors')) doorDebug = makeDoorDebug(world)
      // 첫 화면: 출발점 + 가까운 가게 몇 곳(VIEW.firstShops)이 함께 보이도록 배율·위치를 맞춤 (안 되면 개수를 줄임)
      if (useApp.getState().avatarNode === START_NODE) {
        const S0 = NODES[START_NODE]
        const topUI = 70 * dpr, botUI = 70 * dpr // 머리말·안내 쪽지 자리
        for (let n = VIEW.firstShops; n >= 1; n--) {
          const pts = [[X(S0[0]), Y(S0[1])], ...STORES.slice(0, n).flatMap((st) => { const o = world.buildings.find((b) => b.store === st); return [[o.x - o.spr.w / 2, o.y - o.spr.ay], [o.x + o.spr.w / 2, o.y]] })]
          const x0 = Math.min(...pts.map((p) => p[0])) - T, x1 = Math.max(...pts.map((p) => p[0])) + T
          const y0 = Math.min(...pts.map((p) => p[1])) - T, y1 = Math.max(...pts.map((p) => p[1])) + T
          let fit = 0
          for (let sc = Math.min(14, base + 1); sc >= 2; sc--) if ((x1 - x0) * sc <= cv.width && (y1 - y0) * sc <= cv.height - topUI - botUI) { fit = sc; break }
          if (fit) {
            zoom = Math.min(0, fit - base)
            cam.follow = false
            cam.x = (x0 + x1) / 2
            cam.y = (y0 + y1) / 2 - (topUI - botUI) / 2 / scale()
            break
          }
        }
      }
      onReady?.()
      // 첫 진입: 손 흔들기 → 지도
      av.waveUntil = performance.now() + 1500
      setTimeout(() => alive && useApp.getState().setPhase('map'), 1700)
      if (location.search.includes('debug'))
        window.__pixel = { cam, av, world, useApp, setZoom: (z) => (zoom = z), get scale() { return scale() } }
    }, 60)

    return () => {
      alive = false
      clearTimeout(tm)
      cancelAnimationFrame(raf)
      unsub()
      window.removeEventListener('resize', resize)
      cv.removeEventListener('pointerdown', onDown)
      cv.removeEventListener('pointermove', onMove)
      cv.removeEventListener('pointerleave', onLeave)
      bubble.current?.removeEventListener('pointerleave', onBubbleLeave)
      cv.removeEventListener('pointerup', onUp)
      cv.removeEventListener('pointercancel', onUp)
      cv.removeEventListener('wheel', onWheel)
      cv.removeEventListener('contextmenu', onCtx)
      bubble.current?.removeEventListener('click', onBubble)
      cancelLong()
    }
  }, [])
  return (
    <>
      <canvas ref={ref} className="pixel-canvas" aria-label="서촌 픽셀 지도" />
      <div ref={bubble} className="shop-bubble" role="button" hidden aria-live="polite">
        <b /> <i />
      </div>
    </>
  )
}
