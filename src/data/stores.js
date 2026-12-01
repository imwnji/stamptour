// ─────────────────────────────────────────────────────────────
// 스탬프 대상 매장 — 구글맵 공유 목록 "서촌겨울스탬프투어" (17곳)
//  - 배열 순서 = 매장 번호(No.01~17) = 걷는 코스 순서: 출발점에서 가까운 곳부터, 몰려 있는 곳은 이어서 걷도록
//    (위경도 사이 골목 거리(동서+남북)로 전체 걷는 거리가 가장 짧은 순서를 계산)
//  - lat/lng: 실제 위치 (구글맵 좌표) — 실제 지도·네이버지도·추후 GPS 방문 인증용. 게임 지도 좌표와는 무관
//  - 게임 지도(가상 마을)에서의 자리는 data/villageLayout.js SHOPS 에서 직접 지정
//  - cid: 구글맵 장소 id (참고용)
//  - (선택) naver: 네이버지도 장소 링크 → 매장 시트의 "네이버지도에서 보기" (없으면 가게 이름으로 네이버지도 검색)
//  - (선택) hours: 운영시간 — 한 줄씩 배열 ['화~일 12:00-20:00', '월 정기휴무'] (없으면 HOURS)
//  - (선택) instagram: 인스타 계정 ('seochon_cafe' / '@seochon_cafe' / 전체 주소 모두 가능) → 매장 시트 "링크" 줄
//  - (선택) website: 공식 사이트 주소 ('https://...') → 매장 시트 "링크" 줄 (둘 다 없으면 줄 자체를 숨김)
//  - category: 구글맵 업종 표기, type: 'cafe' | 'gift' | 'food' → 건물 소품 + 빈 칸 실루엣
//  - awning / awningStyle: 차양 색과 모양 ('stripe' 줄무늬 | 'solid' 단색)
//  - (선택) icon: 물건 모양 집 아이콘 이름 (pixel/shopIcons.js — assets/shops/*.png 또는 코드 그림). 있으면 model 대신 씀
//  - model: 가게 고유 모양 (pixel/sprites.js: bag·hanok·sweater·cat·alpaca·glass), 없으면 공통 가게
//  - stamp: 매장별 도장 문양 (shape + motif, lib/stampSvg.js)
//  - 게임 좌표 door(문)·front(아바타가 서는 자리)·attach(골목 진입점)·building(대략 가운데)는 layout.js 가 채움
// ─────────────────────────────────────────────────────────────
import { buildVillage } from './layout.js'

const HOURS = '[공란]'

export const STORES = [
  {
    id: 'onemore',
    icon: 'tote-bag-house', // 강아지 그림 에코백 집
    model: 'bag',
    naver: 'https://naver.me/5ssTAbtm',
    instagram: 'https://www.instagram.com/onemorebagkr/',
    hours: ['매일 12:00-19:00'],
    name: '원모어백',
    nameEn: 'ONE MORE BAG',
    sign: '원모어백',
    type: 'gift',
    category: '문구 소품샵',
    intro: '국내외 여러 브랜드의 가방과 제품 그리고 작가들의 굿즈를 소개하고 판매하는 잡화점',
    address: '서울 종로구 필운대로 6-1 2층',
    lat: 37.5767031, lng: 126.9693124,
    cid: '2592834293270599665',
    color: '#b0603c', wall: '#f3e6d8', awning: '#d9a07a', awningStyle: 'stripe',
    stamp: { shape: 'octagon', motif: 'bag' },
  },
  {
    id: 'dotle',
    icon: 'hanok-cafe-house', // 눈 덮인 기와지붕 한옥 카페
    model: 'hanok',
    naver: 'https://naver.me/G7Vg8zmJ',
    instagram: 'https://www.instagram.com/dotle.bat',
    hours: ['화~일 12:00-20:00', '월 정기휴무'],
    name: '도틀',
    nameEn: 'DOTLE',
    sign: '도틀',
    type: 'cafe',
    category: '카페',
    intro: '한옥의 고즈넉함과 아늑한 분위기가 어우러진 카페',
    address: '서울 종로구 필운대로 25-2',
    lat: 37.5783553, lng: 126.969043,
    cid: '-4170703711170241549',
    color: '#6f8fb8', wall: '#f4ead8', awning: '#d4b08c', awningStyle: 'stripe',
    stamp: { shape: 'square', motif: 'snowflake' },
  },
  {
    id: 'vintage',
    icon: 'denim-jacket-house', // 옷걸이에 걸린 청재킷 집
    model: 'sweater',
    naver: 'https://naver.me/xt4I3D8q',
    instagram: 'https://www.instagram.com/vintage_unvs',
    website: 'https://vintageuniverse.co.kr/',
    hours: ['화~일 12:00-19:30', '월 정기휴무'],
    name: 'VINTAGE UNIVERSE',
    nameEn: 'VINTAGE UNIVERSE',
    sign: 'VINTAGE',
    type: 'gift',
    category: '빈티지샵',
    intro: '서촌 골목에서 만나는, 시각디자이너의 감각으로 큐레이팅한 유럽·일본 감성 캐주얼 빈티지 부띠끄',
    address: '서울 종로구 필운대로2길 14 1층',
    lat: 37.5787328, lng: 126.9697769,
    cid: '1277276367770813078',
    color: '#2f5d6b', wall: '#e6ece6', awning: '#8fbcc0', awningStyle: 'solid',
    stamp: { shape: 'circle', motif: 'planet' },
  },
  {
    id: 'allight',
    icon: 'cat-face-house', // 고양이 얼굴 지붕 가게
    model: 'cat',
    naver: 'https://naver.me/FLyT8zDI',
    instagram: 'https://www.instagram.com/allwrite_shop',
    website: 'http://oneand-all.com',
    hours: ['매일 12:30-19:30'],
    name: '올라이트 서촌점',
    nameEn: 'ALLWRITE SEOCHON',
    sign: '올라이트',
    type: 'gift',
    category: '문구 소품샵',
    intro: '다이어리, 노트, 엽서, 마스킹테이프, 감성적인 기록용 문구와 소품을 만날 수 있는 문구소품샵',
    address: '서울 종로구 체부동 102',
    lat: 37.5789096, lng: 126.9697459,
    cid: '-5534282204045562478',
    color: '#c25b56', wall: '#f7e3cf', awning: '#e9a6ad', awningStyle: 'stripe',
    stamp: { shape: 'ticket', motif: 'brush' },
  },
  {
    id: 'favor',
    icon: 'llama-house', // 담요 두른 라마 집
    model: 'alpaca',
    naver: 'https://naver.me/I5ys4GS9',
    instagram: 'https://www.instagram.com/shop_favor_',
    hours: ['월~목 13:00-18:00', '금~일 12:00-19:00'],
    name: '서촌 파보르 FAVOR',
    nameEn: 'FAVOR SEOCHON',
    sign: '파보르',
    type: 'gift',
    category: '문구 소품샵',
    intro: '세계 곳곳의 자연 소재를 활용한 수공예 인테리어 소품, 패브릭, 액세서리, 의류를 선보이는 소품샵',
    address: '서울 종로구 체부동 102',
    lat: 37.5789555, lng: 126.9697648,
    cid: '-7248576683489051039',
    color: '#9b6aa8', wall: '#f3e6e0', awning: '#c7a1cf', awningStyle: 'stripe',
    stamp: { shape: 'shield', motif: 'gift' },
  },
  {
    id: 'daechung',
    model: 'glass',
    naver: 'https://naver.me/GdymsoSW',
    instagram: 'https://www.instagram.com/daechungpark_inwangsan',
    website: 'https://daechungpark.com/',
    hours: ['매일 12:00-22:00 (라스트오더 21:30)'],
    name: '인왕산 대충유원지',
    nameEn: 'INWANGSAN DAECHUNG',
    sign: '대충유원지',
    type: 'cafe',
    category: '커피숍',
    intro: '서촌의 고즈넉한 풍경과 인왕산 뷰를 즐기며 커피와 주류를 여유롭게 즐길 수 있는 루프탑·테라스 감성 카페 겸 바',
    address: '서울 종로구 누하동 22',
    lat: 37.5800913, lng: 126.9688299,
    cid: '7904594564456025883',
    color: '#4f7a62', wall: '#f1e6d2', awning: '#9fc2a8', awningStyle: 'stripe',
    stamp: { shape: 'hexagon', motif: 'mountain' },
  },
  {
    id: 'papier',
    icon: 'planner-notebook-house', // 펼친 스프링 플래너 집
    naver: 'https://naver.me/FCA8TZU1',
    instagram: 'https://www.instagram.com/papierprost/',
    hours: ['수~일 13:00-19:00', '월·화 정기휴무'],
    name: '파피어프로스트',
    nameEn: 'PAPIER PROST',
    sign: 'papier prost',
    type: 'gift',
    category: '문구 소품샵',
    intro: '차분한 분위기 속에서 종이와 펜으로 기록의 온도를 경험하는 문구 편집샵',
    address: '서울 종로구 누하동 1-10 1층',
    lat: 37.5803499, lng: 126.9691643,
    cid: '2723696940049290937',
    color: '#3f6b8f', wall: '#f3ead9', awning: '#a9c4dd', awningStyle: 'stripe',
    stamp: { shape: 'ticket', motif: 'pencil' },
  },
  {
    id: 'masamadre',
    icon: 'bread-house', // 빵·바게트 집
    naver: 'https://naver.me/IItc5eHb',
    instagram: 'https://www.instagram.com/masamadre.bakeshop',
    hours: ['수~일 10:00-18:00', '월·화 정기휴무'],
    name: '마사마드레',
    nameEn: 'MASA MADRE',
    sign: '마사마드레',
    type: 'food',
    category: '제과점',
    intro: '천연발효종 빵과 넉넉한 속 재료의 샌드위치로 유명한 베이커리 카페',
    address: '서울 종로구 자하문로7길 68-3',
    lat: 37.5804347, lng: 126.9691114,
    cid: '-5873121535638263171',
    color: '#a8743a', wall: '#f6ead6', awning: '#e0b77e', awningStyle: 'stripe',
    stamp: { shape: 'flower', motif: 'bread' },
  },
  {
    id: 'khakimoon',
    icon: 'two-tone-cup', // 흑백 테이크아웃 컵 집
    naver: 'https://naver.me/GkR3CBjn',
    instagram: 'https://www.instagram.com/khakimooncoffee',
    hours: ['매일 12:00-22:00 (라스트오더 21:30)'],
    name: 'KHAKIMOON NUHA',
    nameEn: 'KHAKIMOON NUHA',
    sign: 'KHAKIMOON',
    type: 'cafe',
    category: '커피 로스터리',
    intro: '스페셜티 커피 로스터리 카페, 흑백의 미니멀하고 세련된 공간 속에서 독창적인 시그니처 음료와 디저트',
    address: '서울 종로구 필운대로 49-8 1층',
    lat: 37.5804751, lng: 126.968156,
    cid: '9115505282254426926',
    color: '#6b6a3a', wall: '#efe9d8', awning: '#b9b47a', awningStyle: 'stripe',
    stamp: { shape: 'scallop', motif: 'moon' },
  },
  {
    id: 'pungryu',
    icon: 'folding-screen-teapot', // 병풍 앞 무쇠 주전자 집
    naver: 'https://naver.me/GWe2U8Gq',
    instagram: 'https://www.instagram.com/poongryu_official',
    hours: ['화~토 11:00-21:00', '일 11:00-20:00', '월 13:00-20:00 (11/30 기준)'],
    name: '풍류',
    nameEn: 'PUNGRYU',
    sign: '풍류',
    type: 'cafe',
    category: '커피숍',
    intro: '한국 전통의 멋과 사계절의 정취를 담은 감성 한옥 디저트 카페',
    address: '서울 종로구 필운대로5나길 20-12',
    lat: 37.58027, lng: 126.9674501,
    cid: '4738908569903707356',
    color: '#6d5a8c', wall: '#f0e7e0', awning: '#b8a6d0', awningStyle: 'solid',
    stamp: { shape: 'octagon', motif: 'teapot' },
  },
  {
    id: 'scope',
    icon: 'scone-house', // 쌓인 스콘 집
    naver: 'https://naver.me/FXwGkQ3P',
    instagram: 'https://www.instagram.com/scoffseochon',
    hours: ['매일 08:30-20:00'],
    name: '스코프 서촌점',
    nameEn: 'SCOPE SEOCHON',
    sign: '스코프',
    type: 'cafe',
    category: '카페',
    intro: ' 큼직한 수제 스콘과 꾸덕한 브라우니, 영국식 케이크를 선보이는 정통 영국식 베이커리 카페',
    address: '서울 종로구 필운대로5가길 31',
    lat: 37.5803606, lng: 126.967478,
    cid: '-4949619065345876038',
    color: '#5b6f86', wall: '#f1e8dc', awning: '#c9b59a', awningStyle: 'stripe',
    stamp: { shape: 'circle', motif: 'bean' },
  },
  {
    id: 'ecore',
    icon: 'curry-jar-house', // 카레 접시 얹은 병 집
    naver: 'https://naver.me/FoENeIUo',
    instagram: 'https://www.instagram.com/cafe_ekorre',
    hours: ['수~일 11:00-17:00', '월·화 정기휴무'],
    name: '에코레 카페앤 그로서리',
    nameEn: 'ECORE CAFE & GROCERY',
    sign: '에코레',
    type: 'food',
    category: '브런치',
    intro: '제철 재료를 활용한 브런치와 커피, 수제 소스·식료품을 함께 즐길 수 있는 카페 겸 그로서리',
    address: '서울 종로구 옥인동 145',
    lat: 37.5806353, lng: 126.9677616,
    cid: '-6568278483089801278',
    color: '#5f8a4a', wall: '#eef0dc', awning: '#a8c98f', awningStyle: 'stripe',
    stamp: { shape: 'hexagon', motif: 'leaf' },
  },
  {
    id: 'lapre',
    icon: 'strawberry-cake-house', // 딸기 케이크 조각 집
    naver: 'https://naver.me/5PVay8GG',
    instagram: 'https://www.instagram.com/rafre_fruit',
    hours: ['월~금 12:30-18:30 (라스트오더 18:00)', '토·일 12:30-19:30 (라스트오더 19:00)'],
    name: '라프레플루트 서촌',
    nameEn: 'LAPREFLUTE SEOCHON',
    sign: '라프레플루트',
    type: 'cafe',
    category: '디저트',
    intro: '유럽풍 감성 공간에서 계절별 생과일로 만든 빙수, 케이크, 파르페를 즐길 수 있는 디저트 카페',
    address: '서울 종로구 필운대로 53-30 1, 2층',
    lat: 37.5807919, lng: 126.9679653,
    cid: '2954595260058686386',
    color: '#c25b78', wall: '#f7e6e3', awning: '#efb3c0', awningStyle: 'stripe',
    stamp: { shape: 'flower', motif: 'berry' },
  },
  {
    id: 'yeonggwang',
    icon: 'chicken-bag-house', // 통닭 봉투 집
    naver: 'https://naver.me/FO9d0RSj',
    hours: ['매일 12:00-21:00', '매달 2·4번째 월요일 정기휴무'],
    name: '영광통닭',
    nameEn: 'YEONGGWANG CHICKEN',
    sign: '영광통닭',
    type: 'food',
    category: '음식점',
    intro: '1984년부터 이어온 서촌의 오랜 옛날식 통닭 노포, 바삭한 튀김옷과 깔끔한 염지가 돋보이는 포장 중심 통닭집',
    address: '서울 종로구 필운대로 55-1',
    lat: 37.5810378, lng: 126.9684041,
    cid: '-9147930420647282097',
    color: '#d0703a', wall: '#f3e1c6', awning: '#e3a45a', awningStyle: 'stripe',
    stamp: { shape: 'octagon', motif: 'drumstick' },
  },
  {
    id: 'andeok',
    icon: 'dumpling-bowl', // 만두 그릇 집
    naver: 'https://naver.me/x8tp8jOa',
    hours: ['수~일 11:30-21:00', '브레이크 수~금 15:00-18:00', '브레이크 토·일 15:00-17:30', '점심 라스트오더 14:45', '월·화 정기휴무', '재료 소진 시 조금 일찍 마감'],
    name: '안덕',
    nameEn: 'ANDEOK',
    sign: '안덕',
    type: 'food',
    category: '한식',
    intro: '맑고 슴슴한 이북식 만둣국과 계절별 냉국수·비지를 선보이는 미쉐린 빕구르망 선정 한식당',
    address: '서울 종로구 자하문로17길 18',
    lat: 37.5814398, lng: 126.9696567,
    cid: '8788267420066276364',
    color: '#8a5a3c', wall: '#efe2cc', awning: '#b8565c', awningStyle: 'solid',
    stamp: { shape: 'square', motif: 'bowl' },
  },
  {
    id: 'byeoksu',
    icon: 'record-shop-house', // 턴테이블·색연필 얹은 벽돌집
    naver: 'https://naver.me/GYGZhhCL',
    instagram: 'https://www.instagram.com/smultronstalle.kr/',
    hours: ['화~목 13:00-19:00', '금 13:00-20:00', '토·일 09:00-20:00', '월 정기휴무'],
    name: '스물트론스텔레',
    nameEn: 'SMULTRONSTÄLLE',
    sign: '스물트론스텔레',
    type: 'gift',
    category: '문구 소품샵',
    intro: '종이의 질감과 기록의 경험을 깊이 있게 다루는 문구편집숍',
    address: '서울 종로구 필운대로7길 8 1층',
    lat: 37.5815404, lng: 126.9679872,
    cid: '-3653584710506383472',
    color: '#7a5444', wall: '#ece3d6', awning: '#b79a86', awningStyle: 'solid',
    stamp: { shape: 'shield', motif: 'gate' },
  },
  {
    id: 'felt',
    icon: 'dripper-house', // 드리퍼·서버 집
    naver: 'https://naver.me/58qBd5M2',
    instagram: 'https://www.instagram.com/felt_seoul',
    hours: ['수~일 11:00-18:00', '월·화 정기휴무'],
    name: '펠트커피 서촌점',
    nameEn: 'FELT COFFEE',
    sign: '펠트커피',
    type: 'cafe',
    category: '커피숍',
    intro: '고즈넉한 인왕산 풍경과 잔잔한 음악 속에서 100% 핸드드립 필터 커피에만 온전히 집중할 수 있는 서촌 끝자락의 감각적인 아지트',
    address: '서울 종로구 필운대로 79 2층',
    lat: 37.5829072, lng: 126.967254,
    cid: '-9201091466976355912',
    color: '#34405e', wall: '#efe6da', awning: '#8a96b0', awningStyle: 'solid',
    stamp: { shape: 'scallop', motif: 'mug' },
  },
]
STORES.forEach((s) => (s.hours ||= HOURS))

// 가상 마을 레이아웃(villageLayout.js) → 가게 문·진입점 + 길 그래프 (실제 위경도는 쓰지 않음)
export const LAYOUT = buildVillage(STORES)

export const STORE_BY_ID = Object.fromEntries(STORES.map((s) => [s.id, s]))

export const TYPE_LABEL = { cafe: '카페', gift: '소품샵', food: '먹거리' }

export const mapsUrl = (s) => s.naver || `https://map.naver.com/p/search/${encodeURIComponent(s.name)}`
// 매장 시트의 바깥 링크 (인스타·공식 사이트) — 있는 것만
export const storeLinks = (s) => {
  const out = []
  if (s.instagram) {
    const ig = s.instagram.trim()
    out.push({ label: '인스타그램', url: /^https?:/.test(ig) ? ig : `https://www.instagram.com/${ig.replace(/^@/, '')}/` })
  }
  if (s.website) out.push({ label: '공식 사이트', url: s.website.trim() })
  return out
}
