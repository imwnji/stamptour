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
  onemore: { moods: ['walk'], line: '에코백 메고 골목 산책 시작' },
  dotle: { moods: ['dessert'], line: '한옥 카페에서 케이크와 차 한 잔' },
  vintage: { moods: ['walk'], line: '보물찾기하듯 빈티지 코트 구경' },
  allight: { moods: ['walk'], line: '서촌을 그려볼 펜과 물감 고르기' },
  favor: { moods: ['walk'], line: '연말 선물 고르기 좋은 작은 가게' },
  daechung: { moods: ['dessert'], line: '인왕산 떠올리며 따뜻한 한 잔' },
  papier: { moods: ['walk'], line: '겨울 편지를 쓸 종이 고르기' },
  masamadre: { moods: ['meal', 'dessert'], line: '갓 구운 빵 하나로 가볍게 한 입' },
  khakimoon: { moods: ['dessert'], line: '갓 볶은 원두 향 가득한 로스터리' },
  pungryu: { moods: ['dessert'], line: '느긋하게 커피와 겨울 풍경' },
  scope: { moods: ['dessert'], line: '따끈한 스콘으로 몸 녹이기' },
  ecore: { moods: ['meal'], line: '브런치 한 접시와 동네 장보기' },
  lapre: { moods: ['dessert'], line: '딸기 가득 겨울 케이크 한 조각' },
  yeonggwang: { moods: ['meal'], line: '바삭한 통닭으로 따끈한 간식' },
  andeok: { moods: ['meal'], line: '추운 날 든든한 한식 한 끼' },
  byeoksu: { moods: ['walk'], line: '나만 아는 비밀 장소 같은 소품샵' },
  felt: { moods: ['dessert', 'walk'], line: '수성동 계곡 가는 길의 마지막 커피' },
}

export const storesFor = (mood) => STORES.filter((s) => PICKS[s.id]?.moods.includes(mood))

// 개발 중 연결 누락 확인
if (import.meta.env?.DEV) {
  STORES.forEach((s) => { if (!PICKS[s.id]) console.warn('[moods] 추천 목록에 없는 가게:', s.id) })
  Object.keys(PICKS).forEach((id) => { if (!STORES.some((s) => s.id === id)) console.warn('[moods] 없는 가게 id:', id) })
}
