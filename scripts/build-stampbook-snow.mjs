// 스탬프북 종이 배경의 작은 겨울 도트(눈송이·눈덩이·눈사람)를 SVG 로 만들어 src/stampbook-snow.css 로 씁니다.
//  도장이 주인공이라 아주 옅은 겨울하늘 톤으로, 작게, 드문드문.  고치면: node scripts/build-stampbook-snow.mjs
//  --sb-snow-left / --sb-snow-right : 좌우 여백 띠 (세로 반복, 도장 위엔 안 겹침)
//  --sb-snow-top    : 머리말 위 ✕ 옆 빈자리의 눈사람 장면
//  --sb-snowrow     : 도장 사이 넓은 틈의 눈사람 + 눈덩이 넷 (Journal.jsx 가 자리 계산)
//  --sb-snow-ground : 종이 맨 아래 오른쪽 눈 언덕 + 눈사람 + 눈덩이 (한 번만)
import { writeFileSync } from 'node:fs'

const COL = {
  O: '#C3D1DE', // 눈 외곽선 (옅은 블루그레이)
  W: '#FFFFFF', // 눈
  S: '#E4ECF2', // 눈 그늘
  K: '#8E98AA', // 눈·단추 (옅은 먹)
  N: '#EDB07E', // 당근 코
  R: '#E6A699', // 목도리 (옅은 인주)
  r: '#D98F81', // 목도리 그늘
  F: '#BCCDDE', // 눈송이
  f: '#D3DFEA', // 옅은 눈송이
  d: '#DDE6EE', // 작은 눈점
}

const SPR = {
  flake: [
    '...F...',
    '.F.F.F.',
    '..FFF..',
    'FFFfFFF',
    '..FFF..',
    '.F.F.F.',
    '...F...',
  ],
  xflake: [
    'f...f',
    '.f.f.',
    '..F..',
    '.f.f.',
    'f...f',
  ],
  plus: [
    '.f.',
    'fFf',
    '.f.',
  ],
  speck: ['d'],
  ball: [
    '.OOOO.',
    'OWWWWO',
    'OWWWSO',
    'OWWSSO',
    '.OOOO.',
  ],
  ballBig: [
    '.OOOOO.',
    'OWWWWWO',
    'OWWWWSO',
    'OWWWSSO',
    'OWWSSSO',
    '.OOOOO.',
  ],
  ballSmall: [
    '.OOO.',
    'OWWSO',
    '.OOO.',
  ],
  snowman: [
    '...OOO...',
    '..OWWWO..',
    '.OWKWKSO.',
    '.OWWNNSO.',
    '..OWWSO..',
    '.RRRRRrR.',
    '..OWWWOR.',
    '.OWWWWSOr',
    'OWWWKWWSO',
    'OWWWWWWSO',
    'OWWWKWWSO',
    'OWWWWWSSO',
    '.OWWWSSO.',
    '..OOOOO..',
  ],
}
for (const [k, rows] of Object.entries(SPR)) rows.forEach((r) => { if (r.length !== rows[0].length) throw new Error(`${k}: 줄 길이가 다름 "${r}"`) })

// 같은 색이 가로로 이어지면 rect 하나로 (data URI 크기 줄이기)
function paint(list) {
  const px = new Map()
  for (const [name, x0, y0] of list)
    SPR[name].forEach((row, y) => [...row].forEach((ch, x) => { if (COL[ch]) px.set(`${x0 + x},${y0 + y}`, ch) }))
  const rows = {}
  for (const [k, ch] of px) { const [x, y] = k.split(',').map(Number); (rows[y] ||= []).push([x, ch]) }
  let out = ''
  for (const [y, cells] of Object.entries(rows)) {
    cells.sort((a, b) => a[0] - b[0])
    for (let i = 0; i < cells.length; ) {
      let j = i
      while (j + 1 < cells.length && cells[j + 1][0] === cells[j][0] + 1 && cells[j + 1][1] === cells[i][1]) j++
      out += `<rect x='${cells[i][0]}' y='${y}' width='${j - i + 1}' height='1' fill='${COL[cells[i][1]]}'/>`
      i = j + 1
    }
  }
  return out
}
const uri = (w, h, body) => {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}' shape-rendering='crispEdges'>${body}</svg>`
  return `url("data:image/svg+xml,${s.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`
}

// 좌우 여백 띠: 8 × 300 도트 (= 16 × 600 css px), 세로로 반복 — 도장 칸(가운데)엔 아무것도 없게 여백에만
//  왼쪽·오른쪽 자리를 다르게 해서 같은 간격 반복처럼 안 보이게
const STRIP = [8, 300]
const stripL = paint([
  ['flake', 0, 22], ['speck', 5, 58], ['plus', 2, 84], ['xflake', 1, 128], ['speck', 2, 160], ['flake', 1, 190],
  ['ballSmall', 1, 232], ['plus', 4, 258], ['speck', 6, 284],
])
const stripR = paint([
  ['xflake', 2, 10], ['speck', 2, 40], ['flake', 0, 70], ['plus', 3, 116], ['speck', 5, 140], ['ball', 1, 168],
  ['xflake', 1, 214], ['speck', 3, 246], ['flake', 1, 268],
])

// 머리말 위(✕ 옆 빈자리) 작은 겨울 장면: 90 × 20 도트 (= 180 × 40 css px) — 눈사람 + 눈덩이 + 눈송이
const TOP = [90, 20]
let topLine = ''
for (let x = 0; x < 54; x++) topLine += `<rect x='${x}' y='19' width='1' height='1' fill='${x % 9 === 4 ? COL.d : COL.S}'/>`
const top = topLine + paint([
  ['snowman', 4, 5], ['ball', 16, 14], ['ballSmall', 23, 16], ['plus', 32, 4], ['flake', 44, 6], ['xflake', 60, 2], ['speck', 72, 10], ['plus', 82, 5], ['speck', 26, 1],
])

// 도장 사이 빈 곳의 눈사람 + 눈덩이 넷: 52 × 16 도트 (= 104 × 32 css px) — 눈사람이 왼쪽, 눈덩이가 오른쪽으로 줄지어
//  Journal.jsx 가 같은 줄 도장 사이 틈이 넓은 곳에만 놓음. 오른쪽 줄 자리는 CSS 로 좌우 뒤집어 눈사람이 오른쪽
const SNOWROW = [52, 16]
let snowGround = ''
for (let x = 1; x < 51; x++) if (x % 7 !== 3) snowGround += `<rect x='${x}' y='15' width='1' height='1' fill='${COL.S}'/>`
const snowrow = snowGround + paint([
  ['snowman', 0, 1], ['ballBig', 13, 9], ['ball', 24, 10], ['ballBig', 34, 9], ['ballSmall', 45, 12], // 사이 3~4도트씩
])

// 맨 아래 눈 언덕: 60 × 26 도트 (= 120 × 52 css px)
const GW = 60, GH = 26
let hill = ''
for (let x = 0; x < GW; x++) {
  const top = Math.round(GH - 4 - 5 * Math.sin((x / (GW - 1)) * Math.PI) ** 0.7)
  hill += `<rect x='${x}' y='${top}' width='1' height='1' fill='${COL.O}'/><rect x='${x}' y='${top + 1}' width='1' height='${GH - top - 1}' fill='${COL.W}'/>`
  if (x > 34 && x < 56) hill += `<rect x='${x}' y='${top + 2}' width='1' height='1' fill='${COL.S}'/>`
}
const ground = hill + paint([
  ['snowman', 30, 5], ['ball', 16, 15], ['ballSmall', 44, 17], ['plus', 6, 4], ['xflake', 49, 2], ['speck', 20, 6],
])

let css = '/* 자동 생성 — scripts/build-stampbook-snow.mjs (직접 고치지 말 것) */\n:root {\n'
css += `  --sb-snow-left: ${uri(STRIP[0], STRIP[1], stripL)};\n`
css += `  --sb-snow-right: ${uri(STRIP[0], STRIP[1], stripR)};\n`
css += `  --sb-snow-top: ${uri(TOP[0], TOP[1], top)};\n`
css += `  --sb-snowrow: ${uri(SNOWROW[0], SNOWROW[1], snowrow)};\n`
css += `  --sb-snow-ground: ${uri(GW, GH, ground)};\n`
css += '}\n'
writeFileSync(new URL('../src/stampbook-snow.css', import.meta.url), css)
console.log('src/stampbook-snow.css', (css.length / 1024).toFixed(1) + 'KB')
