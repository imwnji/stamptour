// "무엇을 하고 싶나요?" 추천 — 하고 싶은 것(식사·디저트·산책)별 가게와 한 줄 소개
//  가게 정보(이름·업종·주소)는 stores.js 그대로 쓰고, 여기엔 어느 목록에 넣을지와 추천 한 줄만.
//  한 가게가 여러 목록에 들어가도 됨 (예: 마사마드레 = 식사·디저트). 목록 순서는 걷는 코스 순서(stores.js)
import { STORES } from './stores.js'

export const MOODS = [
  { id: 'meal', label: '식사', sub: '든든한 한 끼' },
  { id: 'dessert', label: '디저트', sub: '달콤한 쉼' },
  { id: 'walk', label: '산책', sub: '골목 구경' },
]

// 가게 id → { moods: [...], line: 추천 한 줄 (모바일 한 줄에 들어가게 짧게) }
export const PICKS = {
  onemore: { moods: ['walk'], line: '귀여운 가방과 작가 굿즈 잡화점' },
  dotle: { moods: ['dessert'], line: '고즈넉하고 아늑한 한옥 카페' },
  vintage: { moods: ['walk'], line: '디자이너가 고른 유럽·일본 빈티지' },
  allight: { moods: ['walk'], line: '다이어리·엽서·마스킹테이프 구경' },
  favor: { moods: ['walk'], line: '자연 소재 수공예 소품 구경' },
  daechung: { moods: ['dessert'], line: '인왕산 뷰 루프탑에서 커피 한 잔' },
  papier: { moods: ['walk'], line: '종이와 펜으로 기록하는 문구점' },
  masamadre: { moods: ['meal', 'dessert'], line: '천연발효종 빵과 든든한 샌드위치' },
  khakimoon: { moods: ['dessert'], line: '미니멀 공간의 스페셜티 커피' },
  pungryu: { moods: ['dessert'], line: '한옥에서 즐기는 전통 디저트' },
  scope: { moods: ['dessert'], line: '큼직한 스콘과 꾸덕한 브라우니' },
  ecore: { moods: ['meal'], line: '제철 브런치와 수제 식료품 장보기' },
  lapre: { moods: ['dessert'], line: '생과일 빙수·케이크·파르페' },
  yeonggwang: { moods: ['meal'], line: '1984년부터 이어온 옛날 통닭' },
  andeok: { moods: ['meal'], line: '맑고 슴슴한 이북식 만둣국' },
  byeoksu: { moods: ['walk'], line: '종이 질감을 깊이 다루는 문구점' },
  felt: { moods: ['dessert', 'walk'], line: '인왕산 풍경 속 핸드드립 커피' },
}

export const storesFor = (mood) => STORES.filter((s) => PICKS[s.id]?.moods.includes(mood))

// 개발 중 연결 누락 확인
if (import.meta.env?.DEV) {
  STORES.forEach((s) => { if (!PICKS[s.id]) console.warn('[moods] 추천 목록에 없는 가게:', s.id) })
  Object.keys(PICKS).forEach((id) => { if (!STORES.some((s) => s.id === id)) console.warn('[moods] 없는 가게 id:', id) })
}
