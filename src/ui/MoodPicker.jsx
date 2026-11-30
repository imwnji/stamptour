import { useEffect, useState } from 'react'
import { useApp } from '../store.js'
import { TYPE_LABEL } from '../data/stores.js'
import { MOODS, PICKS, storesFor } from '../data/moods.js'

// 도트 아이콘 (16×16, 칸 하나 = 1px): [색, x, y, w, h] 사각형 목록
const ICONS = {
  meal: [ // 김 나는 그릇
    ['#AFC3DA', 5, 1, 1, 3], ['#AFC3DA', 8, 0, 1, 4], ['#AFC3DA', 11, 1, 1, 3],
    ['#272A40', 1, 6, 14, 1], ['#D14B35', 2, 7, 12, 3], ['#F4B860', 3, 7, 4, 1], ['#963C2D', 3, 10, 10, 1], ['#272A40', 5, 11, 6, 2],
  ],
  dessert: [ // 딸기 케이크 한 조각
    ['#D14B35', 7, 2, 3, 3], ['#3B6655', 8, 1, 1, 1], ['#FFFFFF', 3, 5, 11, 2], ['#F7F2E8', 3, 7, 11, 2],
    ['#E58FA0', 3, 9, 11, 1], ['#F7F2E8', 3, 10, 11, 2], ['#272A40', 2, 12, 13, 1], ['#D9C9B0', 3, 11, 11, 1],
  ],
  walk: [ // 겨울 장화
    ['#F7F2E8', 5, 1, 6, 2], ['#8E6E58', 5, 3, 5, 7], ['#6B5242', 8, 3, 2, 7], ['#8E6E58', 5, 10, 9, 2],
    ['#272A40', 5, 12, 10, 2], ['#D14B35', 5, 5, 5, 1],
  ],
  ask: [ // 물음표 말풍선
    ['#272A40', 1, 1, 14, 10], ['#F7F2E8', 2, 2, 12, 8], ['#272A40', 4, 11, 3, 2], ['#F7F2E8', 5, 11, 1, 1],
    ['#D14B35', 6, 3, 4, 1], ['#D14B35', 9, 4, 1, 2], ['#D14B35', 7, 6, 2, 1], ['#D14B35', 7, 8, 2, 1],
  ],
}
export function PixelIcon({ name, size = 32 }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {ICONS[name].map(([c, x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={c} />)}
    </svg>
  )
}

// "무엇을 하고 싶나요?" — 식사·디저트·산책 중 하나를 고르면 그에 맞는 가게를 한 줄 소개로 추천.
// 가게를 누르면 마을 지도와 똑같이 바로 그 가게 앞으로 (goToStore)
export default function MoodPicker() {
  const stamps = useApp((s) => s.stamps)
  const close = useApp((s) => s.closeMood)
  const go = useApp((s) => s.goToStore)
  const [mood, setMood] = useState(() => {
    try { return sessionStorage.getItem('mood') } catch { return null }
  })
  const pick = (id) => {
    setMood(id)
    try { sessionStorage.setItem('mood', id) } catch {}
  }
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const list = mood ? storesFor(mood) : []
  const cur = MOODS.find((m) => m.id === mood)

  return (
    <div className="pm-dim" onClick={close}>
      <div className="pm-card paper mood-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="무엇을 하고 싶나요?">
        <span className="tape tape-amber pm-tape" />
        <button className="x" onClick={close} aria-label="닫기">✕</button>
        <div className="pm-head">
          <h2>무엇을 하고 싶나요?</h2>
          <p className="hand">하나 고르면 어울리는 가게를 골라줄게요</p>
        </div>
        <div className="mood-choices" role="tablist">
          {MOODS.map((m) => (
            <button key={m.id} role="tab" aria-selected={mood === m.id} className={'mood-choice' + (mood === m.id ? ' on' : '')} onClick={() => pick(m.id)}>
              <PixelIcon name={m.id} />
              <b>{m.label}</b>
              <small>{m.sub}</small>
            </button>
          ))}
        </div>
        {cur ? (
          <>
            <p className="mood-count hand">{cur.label} 추천 {list.length}곳 · 눌러서 바로 가기</p>
            <ul className="mood-list">
              {list.map((s) => (
                <li key={s.id}>
                  <button onClick={() => go(s.id)}>
                    <span className="mood-dot" style={{ background: s.color }} />
                    <span className="mood-nm">
                      <b>{s.name}<small>{s.category || TYPE_LABEL[s.type]}</small></b>
                      <span className="hand">{PICKS[s.id].line}</span>
                    </span>
                    {stamps[s.id] ? <span className="mood-ok" aria-label="도장 완료">✓</span> : <span className="mood-go" aria-hidden="true">›</span>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mood-empty hand">위에서 하나를 골라보세요</p>
        )}
      </div>
    </div>
  )
}
