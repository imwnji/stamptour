// 전체 색 톤 — "도트로 그린 겨울 서촌 일기장"
//  깨끗하고 살짝 차가운 눈밭 위에, 저채도 솔 초록과 옅은 블루그레이 그늘.
//  포인트(홀리데이 레드 · 등불)는 꼭 필요한 곳에만. 가게 그림은 원본 색 그대로라 배경은 한 발 물러남.
//  지도·소품(colors.js)과 UI(styles.css 의 --변수)가 이 색을 기준으로 씁니다.
export const PAL = {
  snow: '#F5F7F8', // 기본 눈밭 — 맑고 차가운 흰색
  sky: '#8FAFC8', // 윈터 블루 — 얼음 · 포인트
  pine: '#638477', // 나무 (저채도)
  roof: '#BD4D42', // 홀리데이 포인트 — 리본 · 선물
  glow: '#F2C57C', // 창문 · 등불 (소품 안의 작은 불빛)
  light: '#E9D6A8', // 바닥에 번지는 따뜻한 조명
  wood: '#8E6E58', // 나무 · 대문 (붉은 기 줄임)
  shade: '#DCE6EC', // 눈 그림자 (옅은 블루그레이)
  snowShade: '#E8EEF1', // 눈 음영 (눈더미 아랫단)
  path: '#D8DBDF', // 돌길 (저채도 쿨그레이 판석 — 누런 베이지 금지)
  ink: '#30354A', // 잉크 네이비 — 글씨 · 외곽선

  // 위 색에서 조금 진하게/옅게 뽑은 보조색
  pineDark: '#45665A', // 나무 어두운색
  woodDark: '#6B5242',
  roofDark: '#963C2D',
  pathDark: '#C6CCD3',
  pathSoft: '#E6E9EC', // 종이 지도 옅은 길
}

// ── 지면 (바닥 캔버스 전용, ground.js) — 눈밭은 차분한 블루·청보라, 길은 절제된 웜 뉴트럴 돌
//  명암은 낱개 점이 아니라 덩어리로만. 그림자는 검정 대신 청회·청보라
export const GROUND_PAL = {
  snowTop: '#FAFCFF', // 가장 밝은 눈 (눈더미 윗면)
  snow: '#F0F5FA', // 기본 눈밭 — 차가운 색감을 유지하며 한 톤 밝게
  snowShade: '#D2DEEC', // 눈 명암 (눈더미 앞면·그림자)
  snowDeep: '#AFBFD5', // 깊은 그림자 (건물·나무 밑)
  contact: '#8597B1', // 접지 그림자 (벽이 땅에 닿는 1도트)
  brickLight: '#DCCAC7', // 회분홍 벽돌 · 비슷한 세 톤
  brick: '#D5C1BC',
  brickMid: '#CEB8B1', // 옅은 적갈색
  brickJoint: '#C4B4B1', // 얕은 1도트 줄눈
  curbTop: '#E2E4E5', // 낮은 경계석 윗면 1도트
  curbSide: '#C5CBCF', // 옆면 1도트
  step: '#DDDCD7', // 문 앞 넓적한 디딤돌 한 장
  ice: '#D3E2EA', iceHi: '#EAF2F6', iceRim: '#B4C7D6',
  // 눈 위 흔적 (NPC 동선 발자국 · 놀이터의 밟혀 녹은 눈) — 차가운 눈보다 살짝 회색으로 젖은 느낌
  track: '#C9D5E4', // 발자국 (맑은 눈밭 위)
  slush: '#E9EFF5', // 밟혀 다져진 눈 (웅덩이 테두리)
  slushWet: '#E0E7EF', // 녹아 젖은 웅덩이 안쪽
}
