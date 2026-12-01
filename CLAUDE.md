# SEOCHON WINTER JOURNAL — 서촌 겨울 스탬프 투어 (모바일 웹, beta)

SW융합프로젝트 조별과제. 기획 요약은 `docs/plan.md` (원본 기획서 PDF 대신 이걸 읽을 것). 단, 기획서의 3D 지도는 폐기하고 **2D 도트(픽셀) 마을**로 만듦.
UI 문구·주석은 한국어. 세로 모바일(390×844) 우선.

## 명령
- `npm run dev` — 개발 서버 (`--host`, 같은 와이파이 폰에서 접속)
- `npm run build` — 배포용 `dist/` (Vercel / GitHub Pages, `base: './'`)
- `npm run build:artifact` — 폰트까지 CSS에 인라인한 `dist-artifact/` (claude.ai 미리보기용, 평소엔 불필요)
- 테스트 URL: `?demo=7` (7칸 미리 채움), `?demo=17`, `?debug` (`window.__pixel` = cam/av/world/useApp/setZoom, 최대 축소 한 단계 더 = 마을 한눈에 보기 — 일반 주소는 최소 2배), `?debug=doors` (진입로·도착점 표시, 개발 서버만)

## 스택
React 18 + Vite 5, Canvas2D(도트 렌더), zustand, IndexedDB.
폰트: 전부 도트(갈무리) — Galmuri11(화면 글: 제목·버튼·안내, 12·24·36px) + Galmuri14(내가 쓴 글: 날짜·한 줄 기록·메모, `.hand`, 14·28px). `src/fonts.css`. 굵게는 Galmuri11 Bold 만 (14 는 가짜 굵기 금지).

## 디자인 컨셉: "도트로 그린 겨울 서촌 일기장"
- 색: 한지(종이) `#F7F2E8` · 먹 `#272A40` · 인주 주홍 `#D14B35` · 등불 `#F4B860` · 솔 `#3B6655` · 겨울하늘 `#AFC3DA` · 남색 표지 `#43507A`. 지도는 `src/pixel/palette.js`, UI 는 `styles.css` 의 `:root` 변수.
- 지도 바닥 = 차분한 블루 눈밭(`#E8EFF6`, 명암은 길가 눈둑·눈더미·물체 밑에만 덩어리로) + 뉴트럴 회베이지 석재 길(`#CECCC3`, 8×4 도트 running bond, 1도트 하이라이트·그림자, 색 변주·마모는 고정 해시, 설정은 design.js `ROAD`). 색은 `palette.js` `GROUND_PAL`. UI 종이(`.page-paper`)는 일기장 도트 그리드.
- UI 부품 = 문구류: 마스킹테이프(`.tape .tape-red/blue/amber/pine`, `--tape`로 색), 메모 쪽지(안내), 인덱스 카드(매장), 여권식 STAMP HERE 칸, 폴라로이드, 줄 노트, 스프링 저널·남색 천 표지+주홍 고무줄.
- 도트 테두리 = `src/pixel-frames.css` (자동 생성, `node scripts/build-pixel-frames.mjs`). 회전·확대되는 요소엔 border-image 이음선이 보이므로 box-shadow 외곽선 사용.

## 구조 (어디를 고치나)
- `src/data/stores.js` — 매장 17곳 정보(이름·주소·운영시간·네이버지도·인스타·도장 문양) + **실제 위경도**(실제 지도·추후 GPS 인증용). 게임 지도 좌표와는 무관.
- `src/data/villageLayout.js` — **게임 지도 = 직접 설계한 가상 마을** (서촌 모티프 겨울 RPG 마을, 실제 지리 재현 아님). 지도 크기 `WORLD`, 길 `ROADS`(가로·세로 직선만, 큰길 1개 + 구역별 짧은 골목), 광장 `PLAZAS`(크리스마스 광장 `pave`: 정방형 석재·입구 전환 줄·트리 둘레 팔각 띠), 작은 테라스 `TERRACES`(풍류 ㄱ자 테라스·라프레 원탁 자리, 소형 정방형), 발자국 길 `TRAILS`(사직단·연못 벤치, 포장 없이), 출발점 `START`(STEP 06: 입구 광장 없이 일정한 폭의 큰길 위, 큰길에서 경복궁역 계단까지 `station` 골목), 가게 문 위치 `SHOPS`(구역 4개), 서촌 주택 `HOUSES`(현대 한옥·붉은/갈색 벽돌집, 탭 없는 배경 건물 — 그림 sprites.js `hanokHouseSprite`/`brickHouseSprite`, 옅기 design.js `HOUSE`), 나무 군집 `TREES`, 소품 `PROPS`, 연못 `PONDS`, 길 끝 마감 `ROAD_ENDS`(끝마다 shelter 쉼터 / snow 눈 덮임 / entrance 가게 문 앞마당 / gate 마을 입구 — 주변 맥락 보고 고름), 마을 사람들 `NPCS`(눈싸움·눈사람 만드는 아이들, 산책 커플, 강아지 산책, 트리 앞 커플, 마사마드레 옆 고양이, 풍류 옆 야외 탁자 위 까치 — 단순 반복 애니메이션, 상호작용 없음). 배치를 바꾸려면 이 파일만 고침.
- `src/data/layout.js` — villageLayout → 길 그래프(교차로·가게 진입점·출발점 자동 분할), 가게마다 `door`(그림 기준점)/`entrance`(실제 출입문 = door + `SHOPS[id].entry.dx` 도트)/`front`(도착점 = 출입문 6도트 아래)/`attach`(골목 진입점)/`lane`/`building`. 위경도 변환 없음.
- 가게 진입로(STEP 05): `villageLayout.js` `SHOPS[id].entry` — `style` direct·court·stones·end, `w`·`court`·`sill`·`guess`. 그림은 ground.js `paveShopEntrances`(진입로 가장자리는 경계석 없음)·`paintEntrances`·`entranceSnow`. 검증 화면: 개발 서버 `?debug=doors`(이동 영역·그림 영역·출입문/진입점/도착점·걷는 경로, `src/pixel/debugDoors.js`).
- `src/data/map.js` — NODES/EDGES/STREETS/PLAZAS + 다익스트라 `findPath`, `distToStreets`. 출발 노드 `S`.
- `src/data/streets.js` — (예전) OpenStreetMap 실제 도로, `scripts/build-streets.mjs` 자동 생성. 지금 게임 지도에선 안 씀 — 실제 지도 기능용으로 보존, 직접 수정 금지.
- `src/pixel/` — 도트 마을 (Canvas2D, 정수 배율, 1칸=16px, 나무·아바타는 지도 1px = 도트 하나).
  - `design.js` — 크기·폭·간격·진하기 등 "얼마나" 설정 한곳 (판석 크기, 나무 크기·여백, 걷기 속도 `WALK`(먼 가게도 3.2초 안), 카메라 `VIEW`). "어디에"는 villageLayout.js.
  - `palette.js`(물체용 `PAL` + 지면용 `GROUND_PAL`: 눈 #F0F5FA·석재 stone* #CECCC3·그림자 청회색) · `colors.js` · `draw.js`
  - `ground.js` — 바닥 한 장 (고정 씨앗). 길은 `buildRoadGeometry`(큰길∪골목∪광장∪길 끝 마감 `ROAD_ENDS` + 교차로 안쪽 모서리 계단 `CORNER`(물체 발치 피해 단 수 줄임) + 가게 연결로, 반올림 틈 메우기 `ROAD.seamGap`, 눈 덮임 끝은 별도 마스크 `END_SNOW`) → 레이어 01 설원 · 02 포장 바탕 · 03 석재 패턴(월드 좌표) (구역별 무늬는 `paveStyles`·`squareStone` — 포장 마스크는 하나) · 04~06 경계석(`curbFrame` 방향별 단면: 접촉 그림자·측면·윗면·블록 줄눈, 설정 `CURB`) · 07~08 쌓인 눈(`edgeSnow` 경계석 주변 A 얇은 적설·B 넘어온 눈·C 모서리 눈더미 + 길 끝 눈 덮임, 구역별 비율 `EDGE_SNOW.cover`, 개발 콘솔 `[ground] 경계석 눈 덮임`) · 09 환경 디테일 순. `?debug` 에서 `__pixel.world.ground.geo`(corners·snow). 걷는 경로가 포장 밖이면 개발 콘솔 `[ground]` 경고. 2도트 덩어리로 불규칙한 길 실루엣(눈이 파고듦·막다른 끝은 눈밭으로 스며듦·가게마다 다른 진입로), 줄 3가지×돌 3가지 돌바닥, 구간별 눈둑, 큰 눈더미(캐릭터 활동 구역 피함), 그림 밑면 실루엣 따라 오른쪽 아래 계단형 접지 그림자. NPC 동선 발자국·놀이터 녹은 눈 웅덩이(두 색)(world.js 가 `tracks`·`slush` 를 모아 넘김, 색은 `GROUND_PAL` track/slush*). 얼마나는 design.js `GROUND`
  - `shopIcons.js` — (그림별 실제 출입문 위치 `DOOR_X`) 가게 아이콘 = "파는 물건 모양의 집". 그림 파일 `src/assets/shops/<이름>.png|webp` 는 **손대지 않고 그대로** 씀: 큰 원본은 투명 테두리만 잘라 원본 11.25px = 지도 1px 로 부드럽게 축소(미리 줄인 단계 mips). 가게에 붙이려면 stores.js 에 `icon: '<이름>'`.
  - `sprites.js` — 나무·소품·아바타 코드 그림. 대충유원지는 아이콘이 없어 예비 그림(`model: 'glass'`, `SHOP_K`=1.5).
  - `world.js` — 물체 배치(바닥은 ground.js)(가게는 그림 속 문이 `door` 에 오게, 나무·소품은 villageLayout 좌표 그대로). 길·디딤판·가게 앞을 가리는 나무는 자동 제외, 겹침은 개발 콘솔 `[world]` 경고. `CONTENT` = 카메라 이동 범위
  - NPC: 그림은 sprites.js `npcSprites`(아바타 그림체 재사용, 색만 다름·아이 0.78배·강아지), 움직임은 world.js 의 `o.anim(t)` → PixelMap 이 매 프레임 그림 (움직임 줄이기 설정이면 멈춤)
  - `PixelMap.jsx` — 카메라 추적·드래그·핀치/휠 확대(아래 버튼 높이 `safeBot` 만큼 더 끌어올릴 수 있고, 고른 가게가 머리말·버튼에 가리면 `showInSafeArea` 가 카메라를 옮김), 선택 테두리 `OUTLINE_PX`(1~2도트), 탭 1번→상호명·종류 말풍선, 한 번 더(가게·말풍선)→걸어가서 카드·도장, 꾹→정보 카드만, 걷는 중 "순간이동" 버튼(Hud, store `warpWalk`)→즉시 가게 앞, 텔레포트, 엽서, 눈송이, 인트로
- `src/ui/` — Hud(일기장 머리말, "마을 지도" 버튼), PaperMap(마을 지도: 가상 마을 축소판 + 번호 핀+목록→`goToStore`, "실제 위치와 다름" 안내), StoreSheet, StampScreen, Journal.
- 스탬프북(Journal.jsx) = 순백 종이 + 2열 도장 17개(마지막 펠트커피 가운데). 도장 그림은 `src/assets/stamps/{guide,color}/*.png`(128×96, 손대지 말 것: 다시 그리기·filter·opacity 금지), 매장 id ↔ manifest id 연결·배치 순서·잉크 영역은 `src/data/stampArt.js`. 새 도장은 스탬프북을 처음 펼칠 때 한 번만 '찍힘'(store `pressIds` = seenStamps 에 없던 도장).
- `src/lib/` — db(IndexedDB, Firebase 전환 시 이 파일만), stampSvg, photo, shareImage.
- `src/store.js` — zustand 전역 상태 (phase, stamps, walkTarget, activeStore, peek, journal, paperMap …). `tapStore`/`arrived`/`peekStore`/`walkFromPeek` 의미 유지.

## 지도 디자인 규칙 (가상 마을)
- 현실 지리 정확성보다 시각적 완성도·일관성·탐험의 즐거움. 실제 길안내는 매장 카드의 네이버지도.
- 시선 순서: 가게 → 아바타 → 길·광장 → 나무·소품 → 바닥. 배경이 가게보다 진하거나 복잡하면 안 됨.
- 길은 가로·세로 직선, 큰길 하나가 남북 관통(카페 광장 북쪽에서 한 번 계단형으로 꺾임) + 구역마다 짧은 골목. 의미 없는 막다른 길·교차로 금지.
- 가게는 골목 북쪽에 서서 문이 0.7칸 디딤판으로 골목에 바로 닿음. 가게 주변 장식 최소.
- 여백은 디자인의 일부 — 빈 곳을 오브제로 메우지 않음. 나무는 외곽 숲·건물 뒤편·광장 뒤쪽에만 2~5그루 군집(같은 간격 반복 금지).
- 랜드마크 3곳만: 마을 입구(울타리·가랜드 가로등·이정표), 크리스마스 트리 광장, 북쪽 끝 연못 쉼터.
- 새 배치를 바꾼 뒤엔 `?debug` 로 열어 콘솔 `[world]` 경고 확인 + 모바일(375/390/430) 스크린샷으로 검수.

## 좌표 규칙
월드(가상 마을): x 서(-)/동(+), z 북(-)/남(+), 1칸=16px, 지도 가운데=(0,0), 크기는 villageLayout `WORLD`(46×120칸). 가게 정면 = 남쪽(화면 아래). 실제 위경도와 연결되는 변환 없음.

## 작업 시 주의
- 바닥은 큰 캔버스 한 장(736×1920px)에 미리 그리고, 물체는 보이는 것만 y 순서로 그림. 도트가 번지지 않게 정수 좌표·정수 배율 유지.
- 저장은 IndexedDB 실패 시 메모리로 대체됨 (try/catch 유지).
- 지도 데이터 © OpenStreetMap contributors (ODbL) — 화면 왼쪽 아래 표기(`.osm-credit`) 유지.
- iframe(미리보기) 안에서는 다운로드·Web Share 숨김 (`IN_FRAME`, Journal.jsx).
- 카메라 `capture`는 HTTPS에서만 안정 → 실기기 테스트는 Vercel 배포 주소로.

## 다음 할 일
- 위치 기반 방문 인증(가게 반경 안에서만 도장 — stores.js 실제 위경도 사용), 실시간 날씨, Firebase 동기화.
