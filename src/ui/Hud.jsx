import { useApp } from '../store.js'
import { STORES, STORE_BY_ID } from '../data/stores.js'
import { diaryDate } from '../lib/photo.js'
import { PixelIcon } from './MoodPicker.jsx'

// 날씨 아이콘: 16x15 도트 눈송이 (칸 하나 = 1px, 굵은 가지 6갈래)
const SNOW = [
  '.......XX.......',
  '......XXXX......',
  '..X.X..XX..X.X..',
  '...XX..XX..XX...',
  '..XXXX.XX.XXXX..',
  '.....XXXXXX.....',
  '.X....XXXX....X.',
  'XXXXXXXXXXXXXXXX',
  '.X....XXXX....X.',
  '.....XXXXXX.....',
  '..XXXX.XX.XXXX..',
  '...XX..XX..XX...',
  '..X.X..XX..X.X..',
  '......XXXX......',
  '.......XX.......',
]
function SnowIcon() {
  return (
    <svg className="weather" viewBox="0 0 16 15" width="16" height="15" shapeRendering="crispEdges" role="img" aria-label="눈">
      {SNOW.flatMap((row, y) => [...row].map((c, x) => (c === 'X' ? <rect key={x + '-' + y} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  )
}

// 지도 위 일기장 머리말: 왼쪽 = 오늘 날짜를 적은 라벨, 오른쪽 = 도장 카드(진행도) + 저널
export default function Hud() {
  const phase = useApp((s) => s.phase)
  const stamps = useApp((s) => s.stamps)
  const walkTarget = useApp((s) => s.walkTarget)
  const activeStore = useApp((s) => s.activeStore)
  const openJournal = useApp((s) => s.openJournal)
  const openPaperMap = useApp((s) => s.openPaperMap)
  const openMood = useApp((s) => s.openMood)
  const warpWalk = useApp((s) => s.warpWalk)
  const count = Object.keys(stamps).length
  const seenStamps = useApp((s) => s.seenStamps)
  const unseen = Object.keys(stamps).filter((id) => !seenStamps.includes(id)).length // 새로 받았는데 아직 저널에서 안 본 도장
  const hintSeen = useApp((s) => s.hintSeen)
  const hintText = walkTarget
    ? `${STORE_BY_ID[walkTarget].name}(으)로 걸어가는 중…`
    : count === STORES.length
      ? '도장 다 모았다! 저널을 펼쳐보자'
      : !hintSeen
        ? '가게를 톡! 누르면 이름이 뜨고, 한 번 더 누르면 들어가요'
        : null
  const show = phase === 'map'

  return (
    <>
      <header className={'hud' + (show ? ' on' : '')}>
        <div className="brand">
          <span className="tape tape-red brand-tape" />
          <span className="brand-en">SEOCHON WINTER JOURNAL</span>
          <b className="hand">{diaryDate()} <SnowIcon /></b>
        </div>
        <button className="progress" onClick={openJournal} aria-label={`도장 ${count}개 / ${STORES.length}개`}>
          <span className="progress-n"><b>{String(count).padStart(2, '0')}</b>/{STORES.length}</span>
          <span className="dots">
            {STORES.map((s) => (
              <i key={s.id} className={stamps[s.id] ? 'on' : ''} style={stamps[s.id] ? { background: s.color } : undefined} />
            ))}
          </span>
        </button>
        <button className="journal-btn" onClick={openJournal} aria-label="윈터 저널 열기">
          <svg viewBox="0 0 16 16" width="32" height="32" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M3 1h10v14H3z" fill="#272A40" />
            <path d="M4 2h8v12H4z" fill="#43507A" />
            <path d="M3 1h1v14H3z" fill="#14162A" />
            <path d="M6 5h5v3H6z" fill="#F7F2E8" />
            <path d="M7 6h3v1H7z" fill="#B7AE9F" />
            <path d="M10 0h2v5l-1-1-1 1z" fill="#D14B35" />
            <path d="M13 3h1v2h-1zM13 9h1v2h-1z" fill="#F4B860" />
          </svg>
          {unseen > 0 && <em aria-label={`새 도장 ${unseen}개`}>{unseen}</em>}
        </button>
      </header>
      {/* 무엇을 하고 싶나요? 버튼 (왼쪽 아래, 걷는 중엔 숨김) — 식사·디저트·산책별 가게 추천 */}
      {show && !activeStore && !walkTarget && (
        <button className="map-fab mood-fab" onClick={openMood} aria-label="무엇을 하고 싶나요? 가게 추천 열기">
          <PixelIcon name="ask" />
          <span>무엇을 하고 싶나요?</span>
        </button>
      )}
      {/* 마을 지도 버튼 (걷는 중엔 숨김) */}
      {show && !activeStore && !walkTarget && (
        <button className="map-fab" onClick={openPaperMap} aria-label="마을 지도 열기">
          <svg viewBox="0 0 16 16" width="32" height="32" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M1 3h4v11H1zM6 2h4v11H6zM11 3h4v11h-4z" fill="#F7F2E8" />
            <path d="M5 3h1v11H5zM10 2h1v11h-1z" fill="#CDC3B3" />
            <path d="M2 6h2v1H2zM3 9h2v1H3zM7 5h1v3H7zM8 7h2v1H8zM12 6h2v1h-2zM12 10h1v1h-1z" fill="#3B6655" />
            <path d="M8 9h2v2H8z" fill="#D14B35" />
            <path d="M0 3h1v11H0zM15 3h1v11h-1zM1 14h4v1H1zM6 13h4v1H6zM11 14h4v1h-4zM1 2h4v1H1zM6 1h4v1H6zM11 2h4v1h-4z" fill="#272A40" />
          </svg>
          <span>마을 지도</span>
        </button>
      )}
      {/* 순간이동 버튼 (걷는 중에만, 마을 지도 버튼 자리) — 누르면 바로 가게 앞 */}
      {show && walkTarget && (
        <button className="map-fab warp-fab" onClick={warpWalk} aria-label={`${STORE_BY_ID[walkTarget].name} 앞으로 순간이동`}>
          <svg viewBox="0 0 16 16" width="32" height="32" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M7 1h2v3H7zM7 12h2v3H7zM1 7h3v2H1zM12 7h3v2h-3zM6 4h4v8H6zM4 6h8v4H4z" fill="#F4B860" />
            <path d="M7 6h2v4H7zM6 7h4v2H6z" fill="#FFF6DD" />
            <path d="M3 3h1v1H3zM12 3h1v1h-1zM3 12h1v1H3zM12 12h1v1h-1z" fill="#D14B35" />
          </svg>
          <span>순간이동</span>
        </button>
      )}
      {/* 안내 쪽지: 처음 들어왔을 때(가게를 한 번 누르면 이번 접속 동안 사라짐) · 걷는 중 · 도장을 다 모았을 때만 */}
      {show && !activeStore && hintText && (
        <div className="hint" key={hintText}>
          <span className="tape tape-blue" />
          <span className="hand">{hintText}</span>
        </div>
      )}
    </>
  )
}
