// 스탬프북 도장 그림 (assets/stamps — 128×96 투명 PNG, 회색 guide / 컬러 color 한 쌍)
// manifest.json 의 id 와 stores.js 의 매장 id 를 명시적으로 연결한다 (배열 순서에 기대지 않음).
// 그림 파일은 그대로 씀: 다시 그리거나 filter·opacity 로 색을 바꾸지 말 것.
import MANIFEST from '../assets/stamps/manifest.json'
import { STORE_BY_ID } from './stores.js'

// stores.js id → manifest id
const STORE_TO_STAMP = {
  onemore: 'onemorebag',
  dotle: 'dotle',
  vintage: 'vintage-universe',
  allight: 'allwrite',
  favor: 'favor',
  daechung: 'inwangsan-daechung',
  pungryu: 'pungryu',
  khakimoon: 'khakimoon-nuha',
  scope: 'scope-seochon',
  ecore: 'ecore',
  lapre: 'lapreflute',
  yeonggwang: 'yeonggwang-chicken',
  andeok: 'andeok',
  byeoksu: 'smultronstalle',
  papier: 'papier-prost',
  masamadre: 'masa-madre',
  felt: 'felt-coffee',
}

// 그림 속 잉크가 차지하는 영역 [왼, 위, 오른, 아래] (원본 px, 투명 여백 제외) — 행 사이 시각 간격 맞춤용
// PNG 를 바꾸면 다시 잴 것 (알파 > 0 인 픽셀의 경계 상자)
const INK = {
  onemorebag: [13, 15, 114, 80], dotle: [23, 11, 103, 83], 'vintage-universe': [10, 16, 117, 79],
  allwrite: [11, 17, 116, 77], favor: [22, 14, 105, 81], 'inwangsan-daechung': [9, 15, 118, 80],
  pungryu: [12, 18, 115, 77], 'khakimoon-nuha': [13, 18, 113, 77], 'scope-seochon': [27, 18, 100, 76],
  ecore: [10, 20, 117, 74], lapreflute: [16, 20, 110, 74], 'yeonggwang-chicken': [15, 20, 112, 75],
  andeok: [25, 19, 101, 76], smultronstalle: [18, 20, 108, 75], 'papier-prost': [12, 24, 115, 71],
  'masa-madre': [8, 22, 118, 73], 'felt-coffee': [12, 22, 114, 72],
}

const FILES = import.meta.glob('../assets/stamps/*/*.png', { eager: true, import: 'default' })
const file = (p) => FILES['../assets/stamps/' + p]

const BY_STAMP = Object.fromEntries(MANIFEST.map((m) => [m.id, m]))

// 스탬프북 배치 순서 = manifest 번호 순 (수집 여부와 무관하게 고정)
export const STAMP_BOOK = Object.entries(STORE_TO_STAMP)
  .map(([storeId, stampId]) => {
    const m = BY_STAMP[stampId]
    return {
      storeId,
      stampId,
      number: m.number,
      name: STORE_BY_ID[storeId].name,
      inkColor: m.ink,
      width: m.width,
      height: m.height,
      ink: INK[stampId] || [0, 0, m.width - 1, m.height - 1],
      guide: file(m.guide),
      color: file(m.color),
    }
  })
  .sort((a, b) => a.number - b.number)

export const STAMP_ART = Object.fromEntries(STAMP_BOOK.map((s) => [s.storeId, s]))

// 2열 행마다 '위 행 잉크 아래끝 ~ 이 행 잉크 위끝' 사이 투명 여백 (원본 px). 0행은 0
export const ROW_AIR = STAMP_BOOK.reduce((rows, s, i) => {
  const r = Math.floor(i / 2)
  ;(rows[r] ||= []).push(s)
  return rows
}, []).map((row, r, rows) => {
  if (!r) return 0
  const prevBottom = Math.max(...rows[r - 1].map((s) => s.ink[3]))
  const top = Math.min(...row.map((s) => s.ink[1]))
  return STAMP_BOOK[0].height - 1 - prevBottom + top
})

// 개발 중 연결 누락 확인
if (import.meta.env.DEV) {
  const missing = MANIFEST.filter((m) => !Object.values(STORE_TO_STAMP).includes(m.id)).map((m) => m.id)
  const noStore = Object.keys(STORE_TO_STAMP).filter((id) => !STORE_BY_ID[id])
  const noFile = STAMP_BOOK.filter((s) => !s.guide || !s.color).map((s) => s.stampId)
  if (missing.length || noStore.length || noFile.length) console.warn('[stampArt] 연결 누락', { missing, noStore, noFile })
}
