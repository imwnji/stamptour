import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store.js'
import { STORES, STORE_BY_ID } from '../data/stores.js'
import { STAMP_BOOK, STAMP_ART } from '../data/stampArt.js'
import { fmtDate, fileToDataUrl, diaryDate } from '../lib/photo.js'
import { renderJournalImage } from '../lib/shareImage.js'

// 미리보기(샌드박스 iframe)에서는 다운로드·공유가 막혀 있음
const IN_FRAME = (() => {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
})()
const STAMP_SRC_W = 128 // 도장 PNG 원본 폭 (128×96)
const INK_GAP = 14 // 위아래로 겹치는 도장끼리 '잉크와 잉크' 사이 보이는 간격 (css px)
const STAMP_FRAC = 0.52 // 도장 폭 = 종이 폭의 이 비율 — 좌우 도장 잉크가 딱 안 닿을 만큼 크게 (이전 2열 격자보다 약 1.25배)
// 도장별 크기 배율 — 그림 속 투명 여백이 커서 작아 보이는 도장만 (오른쪽·위 빈 곳을 채우게)
const STAMP_SCALE = { dotle: 1.25 }
const STEPS = [104, 32] // 빈 틈 장식(눈사람 + 눈덩이 넷) 크기 (css px, stampbook-snow.css --sb-snowrow = 52×16 도트 × 2)
const STEPS_MIN = 52 // 같은 줄 도장 잉크 사이가 이만큼(px) 넘게 비면 눈사람 장식
const ZIG = 0.03 // 줄마다 좌우로 살짝 비켜 찍는 정도 (종이 폭 비율) — 세로줄이 곧지 않고 지그재그
const PRESS_MS = 300 // 도장 찍힘 길이 (styles.css @keyframes stampPress 와 맞춤)
const REDUCED_MOTION = (() => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
})()

export default function Journal() {
  const stamps = useApp((s) => s.stamps)
  const page = useApp((s) => s.journalPage)
  const complete = useApp((s) => s.complete)
  const { closeJournal, setJournalPage, setComplete, goToStore } = useApp.getState()
  const [opened, setOpened] = useState(!!page)
  const count = Object.keys(stamps).length
  const allDone = count === STORES.length

  // 새로 받은 도장: 표지가 열린 뒤 하나씩 '쾅' 찍힘. 찍히기 전까지는 회색 가이드 그대로 + 숫자도 그대로
  const [pending, setPending] = useState(() =>
    REDUCED_MOTION ? [] : (useApp.getState().pressIds || []).filter((id) => STAMP_ART[id] && stamps[id]),
  )
  const [pressing, setPressing] = useState(null)
  const scrollRef = useRef(null)
  const first = useRef(true)
  const gridRef = useRef(null)
  const layout = useStampLayout(gridRef)

  useEffect(() => {
    if (opened) return
    const t = setTimeout(() => setOpened(true), 550)
    return () => clearTimeout(t)
  }, [])

  // 찍기 순서대로 하나씩 (표지 넘김이 끝난 뒤)
  useEffect(() => {
    if (!opened || pressing || !pending.length) return
    const id = pending[0]
    const el = gridRef.current?.querySelector(`[data-store="${id}"]`)
    const box = scrollRef.current
    let delay = 260
    if (el && box) {
      const r = el.getBoundingClientRect()
      const b = box.getBoundingClientRect()
      // 화면 밖이면 그 도장이 보이게만 (보이는 중이면 스크롤 위치 그대로)
      if (r.top < b.top || r.bottom > b.bottom) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
        delay = 520
      }
    }
    const t1 = setTimeout(() => {
      first.current = false
      setPending((p) => p.slice(1))
      setPressing(id)
    }, delay + (first.current ? 650 : 0)) // 첫 도장은 표지가 다 넘어간 뒤
    return () => clearTimeout(t1)
  }, [opened, pressing, pending])
  useEffect(() => {
    if (!pressing) return
    const t = setTimeout(() => setPressing(null), PRESS_MS + 60)
    return () => clearTimeout(t)
  }, [pressing])

  // 숫자는 도장이 내려앉은 뒤에 올라감
  const shown = count - pending.length - (pressing ? 1 : 0)

  return (
    <div className="journal">
      <button className="x jx" onClick={closeJournal} aria-label="스탬프북 닫기">✕</button>
      <div className="book">
        <div className="rings" aria-hidden="true">{Array.from({ length: 16 }).map((_, i) => <i key={i} />)}</div>
        <div className="pages sb-paper" ref={scrollRef}>
          <header className="sb-head">
            <h2 className="sb-title">SEOCHON /<br />WINTER JOURNAL</h2>
            <span className="sb-rule" aria-hidden="true" />
            <p className="sb-count" aria-label={`도장 ${shown}개 모음, 전체 ${STORES.length}개`}>
              {pad2(shown)} / {STORES.length}
            </p>
          </header>

          <div className="sb-grid" ref={gridRef} style={layout ? { height: layout.height, '--stamp-w': layout.w + 'px' } : undefined}>
            {layout?.steps.map(([x, y, flip], k) => (
              <span key={'st' + k} className={'sb-snowrow' + (flip ? ' flip' : '')} style={{ left: x, top: y }} aria-hidden="true" />
            ))}
            {STAMP_BOOK.map((s, i) => {
              const rec = stamps[s.storeId]
              const inked = rec && !pending.includes(s.storeId)
              const at = layout?.at[i]
              return (
                <button
                  key={s.storeId}
                  data-store={s.storeId}
                  className="sb-stamp"
                  style={at ? { left: at[0], top: at[1], width: at[2] } : { visibility: 'hidden' }}
                  onClick={() => (rec ? setJournalPage(s.storeId) : goToStore(s.storeId))}
                  aria-label={rec ? `${s.name} 도장, 수집 완료. 방문 기록 보기` : `${s.name} 도장, 아직 수집 전. 지도에서 가게로 이동`}
                >
                  <span className="sb-ink">
                    <img className="stamp-image" src={s.guide} alt="" width={s.width} height={s.height} draggable="false" />
                    {inked && (
                      <img
                        className={'stamp-image stamp-color' + (pressing === s.storeId ? ' press' : '')}
                        src={s.color}
                        alt=""
                        width={s.width}
                        height={s.height}
                        draggable="false"
                      />
                    )}
                  </span>
                </button>
              )
            })}
          </div>

          <footer className="sb-foot">
            {allDone ? (
              <button className="sb-link" onClick={() => setComplete(true)}>완성 페이지 펼치기 →</button>
            ) : (
              <p className="hand">회색 도장을 누르면 그 가게 앞으로 데려다줄게요</p>
            )}
            <button className="sb-link" onClick={closeJournal}>지도로 돌아가기</button>
            <ResetButton />
          </footer>
        </div>
        <div className={'cover' + (opened ? ' open' : '')} onClick={() => setOpened(true)}>
          <span className="cover-band" aria-hidden="true" />
          <div className="cover-in">
            <span className="cover-flakes" aria-hidden="true">❄</span>
            <div className="cover-label">
              <small>2026 — 2027 WINTER</small>
              <h1>SEOCHON<br />WINTER<br />JOURNAL</h1>
              <p className="hand">겨울의 서촌을 기록하는 일기장</p>
            </div>
            <span className="cover-count">{pad2(count)} / {STORES.length}</span>
          </div>
        </div>
      </div>
      {page && <DiaryPage id={page} onBack={() => setJournalPage(null)} />}
      {complete && <CompletePage onBack={() => setComplete(false)} />}
    </div>
  )
}

const pad2 = (n) => String(n).padStart(2, '0')

// 도장 폭: 기기 픽셀 기준 정수 배율(원본 1px = 기기 k px)로 맞춰 도트 굵기를 고르게.
// 정수 배율이 칸보다 많이 작아지면(85% 미만) 칸 폭 그대로 (비율·2열은 항상 유지)
// 도장 배치: 2열 지그재그 — 오른쪽 줄은 반 칸 아래로 엇갈리고, 줄마다 좌우로 살짝 비켜 찍힘
//  도장은 종이 반보다 크게(STAMP_FRAC). 그림마다 잉크 영역(stampArt ink)이 달라서,
//  앞서 놓인 도장과 잉크가 좌우로 겹치면 그 아래(INK_GAP)로 내려 놓음 → 어떤 도장도 안 부딪히고 간격은 고르게
//  도장 폭은 가능하면 기기 픽셀 정수배로 맞춤 (도트가 고르게)
function useStampLayout(ref) {
  const [lay, setLay] = useState(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const calc = () => {
      const G = el.clientWidth
      if (!G) return
      const target = G * STAMP_FRAC
      const dpr = window.devicePixelRatio || 1
      const n = Math.floor((target * dpr) / STAMP_SRC_W)
      const snapped = (n * STAMP_SRC_W) / dpr
      const w = n >= 1 && snapped >= target * 0.88 ? snapped : Math.floor(target)
      const k = w / STAMP_SRC_W
      const zig = Math.round(G * ZIG)
      const box = (s, x, y, kk = k) => [x + s.ink[0] * kk, y + s.ink[1] * kk, x + (s.ink[2] + 1) * kk, y + (s.ink[3] + 1) * kk]
      const avgInkH = STAMP_BOOK.reduce((a, s) => a + (s.ink[3] - s.ink[1] + 1), 0) / STAMP_BOOK.length * k
      const stagger = Math.round((avgInkH + INK_GAP) / 2) // 오른쪽 줄이 내려가는 만큼
      const at = [], inks = []
      STAMP_BOOK.forEach((s, i) => {
        const last = i === STAMP_BOOK.length - 1 && i % 2 === 0 // 홀수 개 마지막(펠트커피) = 가운데
        const row = Math.floor(i / 2)
        let x = last ? Math.round((G - w) / 2) : i % 2 ? Math.round(G - w - (row % 2 ? 0 : zig)) : row % 2 ? zig : 0
        let y = i ? inks[i - 1][1] + stagger - s.ink[1] * k : 0 // 지그재그: 바로 앞 도장 잉크보다 반 칸 아래
        // 크게 찍는 도장(STAMP_SCALE): 잉크 가운데(세로)는 원래 자리 → 위로도 커짐,
        //  오른쪽 줄이면 잉크 오른끝을 종이 오른끝 4px 안까지 → 오른쪽 빈 곳을 채움 (왼쪽 도장과 부딪혀 밀려 내려가지 않게)
        const sc = STAMP_SCALE[s.storeId] || 1, ki = k * sc, wi = Math.round(w * sc)
        if (sc !== 1) {
          const mid = (s.ink[1] + s.ink[3] + 1) / 2
          y = y + mid * k - mid * ki
          x = i % 2 && !last ? G - 4 - (s.ink[2] + 1) * ki : x + (w - wi) / 2
          x = Math.round(Math.max(-s.ink[0] * ki, Math.min(G - (s.ink[2] + 1) * ki, x))) // 잉크만 종이 안에 (투명 여백은 밖으로 나가도 됨)
        }
        // 잉크가 좌우로 겹치는 앞 도장들보다는 아래로
        const [ix0, , ix1] = box(s, x, 0, ki)
        inks.forEach(([x0, , x1, y1]) => { if (ix0 < x1 + 4 && x0 < ix1 + 4) y = Math.max(y, y1 + INK_GAP - s.ink[1] * ki) })
        y = Math.max(0, Math.round(y))
        at.push([x, y, wi])
        inks.push(box(s, x, y, ki))
      })
      const height = Math.ceil(Math.max(...at.map(([, y, wi]) => y + wi * 0.75)))
      // 같은 줄 위아래 도장 사이가 유난히 비면(잉크 사이 STEPS_MIN 이상) 눈사람 + 눈덩이 넷 — 다른 도장 잉크엔 안 닿게
      //  왼쪽 줄: 눈사람 왼쪽·눈덩이 오른쪽 / 오른쪽 줄: 뒤집어서 눈사람 오른쪽
      //  가운데 마지막 도장(펠트커피)은 그 사이 대신 위 도장(파피어프로스트) 바로 아래, 잉크 왼끝에 맞춰
      const steps = []
      const hits = (r) => inks.some(([x0, y0, x1, y1]) => r[0] < x1 + 6 && x0 < r[2] + 6 && r[1] < y1 + 6 && y0 < r[3] + 6)
      for (let i = 2; i < STAMP_BOOK.length; i++) {
        const a = inks[i - 2], b = inks[i], gap = b[1] - a[3]
        if (i === STAMP_BOOK.length - 1 && i % 2 === 0) {
          // 파피어프로스트 아래 여백: 잉크 왼끝 정렬, 바로 아래부터 조금씩 내려 보며 빈 자리
          const x = Math.round(Math.max(0, a[0]))
          for (const dy of [10, 18, 26, 34, 42, 50]) {
            const y = Math.round(a[3] + dy)
            if (!hits([x, y, x + STEPS[0], y + STEPS[1]])) { steps.push([x, y, false]); break }
          }
          continue
        }
        if (gap < STEPS_MIN) continue
        const cy = Math.round((a[3] + b[1]) / 2 - STEPS[1] / 2)
        // 눈사람이 바깥 끝 쪽: 왼쪽 줄은 위아래 도장 잉크 왼끝에, 오른쪽 줄은 잉크 오른끝에 맞춤 → 안 되면 안쪽으로 조금씩
        const cx = i % 2 ? Math.max(a[2], b[2]) - STEPS[0] : Math.min(a[0], b[0])
        for (const dx of [0, 10, 20, 30, 40]) {
          const x = Math.round(Math.max(0, Math.min(G - STEPS[0], cx + (i % 2 ? -dx : dx))))
          if (!hits([x, cy, x + STEPS[0], cy + STEPS[1]])) { steps.push([x, cy, i % 2 === 1]); break }
        }
      }
      setLay({ w, at, height, steps })
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return lay
}

function ResetButton() {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button className="reset" onClick={() => (armed ? useApp.getState().reset() : setArmed(true))}>
      {armed ? '한 번 더 누르면 모든 기록이 지워져요' : '기록 초기화 (베타 테스트용)'}
    </button>
  )
}

function DiaryPage({ id, onBack }) {
  const store = STORE_BY_ID[id]
  const rec = useApp((s) => s.stamps[id])
  const updateStamp = useApp((s) => s.updateStamp)
  const [edit, setEdit] = useState(false)
  const [note, setNote] = useState(rec?.note || '')
  const [photo, setPhoto] = useState(rec?.photo)
  if (!rec) return null

  const save = async () => {
    await updateStamp(id, { note: note.trim(), photo })
    setEdit(false)
    useApp.getState().showToast('기록을 고쳤어요')
  }
  const onFile = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) setPhoto(await fileToDataUrl(f))
  }

  return (
    <div className="diary page-paper lined">
      <header className="ss-head">
        <button className="back" onClick={onBack} aria-label="저널로">←</button>
        <div>
          <p className="sub">PAGE {pad2(STAMP_ART[id]?.number ?? STORES.indexOf(store) + 1)} · {store.nameEn}</p>
          <h3>{store.name}</h3>
          <p className="hand when">{diaryDate(rec.date)}</p>
        </div>
      </header>
      <div className="weather-row" aria-label="날씨: 눈">
        <span>날씨</span>
        <i>☀</i><i>☁</i><i>☂</i><i className="circled">❄</i>
      </div>
      <div className="diary-body">
        <div className="photo-wrap">
          <div className="polaroid big tilt-r">
            <span className="tape tape-amber" />
            <img src={edit ? photo : rec.photo} alt="그날의 사진" />
            <span className="hand cap">{store.name} 앞에서</span>
          </div>
          <img className="diary-stamp stamp-image" src={STAMP_ART[id].color} alt={`${store.name} 도장`} />
        </div>
        {edit ? (
          <div className="edit">
            <label className="note">
              <span>한 줄 기록</span>
              <input className="hand" maxLength={40} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
              <em>{note.length}/40</em>
            </label>
            <div className="row">
              <label className="btn ghost-btn">사진 바꾸기<input type="file" accept="image/*" hidden onChange={onFile} /></label>
              <button className="btn ghost-btn" onClick={() => { setEdit(false); setNote(rec.note || ''); setPhoto(rec.photo) }}>취소</button>
              <button className="btn" onClick={save}>저장</button>
            </div>
          </div>
        ) : (
          <>
            <p className="hand diary-note">{rec.note ? rec.note : '한 줄 기록이 비어 있어요'}</p>
            <button className="btn ghost-btn edit-btn" onClick={() => setEdit(true)}>✎ 기록 고치기</button>
          </>
        )}
      </div>
    </div>
  )
}

function CompletePage({ onBack }) {
  const stamps = useApp((s) => s.stamps)
  const [img, setImg] = useState(null) // { url, blob }
  const [busy, setBusy] = useState(false)

  const make = async () => {
    setBusy(true)
    const blob = await renderJournalImage(stamps)
    setImg({ blob, url: URL.createObjectURL(blob) })
    setBusy(false)
  }
  const file = img && new File([img.blob], 'seochon-winter-journal.png', { type: 'image/png' })
  const canShare = file && navigator.canShare?.({ files: [file] })

  return (
    <div className="complete page-paper">
      <div className="lights">
        {Array.from({ length: 11 }).map((_, i) => <i key={i} style={{ animationDelay: `${(i % 4) * 0.25}s` }} />)}
      </div>
      <button className="back cb" onClick={onBack} aria-label="저널로">←</button>
      <p className="sub">SEOCHON WINTER JOURNAL · THE END</p>
      <h2>겨울 서촌 완주!</h2>
      <p className="hand muted">{STORES.length}곳의 겨울을 한 권에 모았다</p>
      <div className="mini-grid">
        {STAMP_BOOK.map((s, i) => (
          <img key={s.storeId} className="stamp-image" src={s.color} alt={s.name} style={{ animationDelay: `${0.1 + i * 0.05}s` }} />
        ))}
      </div>
      <button className="primary" onClick={make} disabled={busy}>{busy ? '저널을 엮는 중…' : '저널을 이미지 한 장으로 저장'}</button>
      <p className="small-muted">#서촌겨울스탬프투어 로 공유해주세요</p>

      {img && (
        <div className="share-modal" onClick={() => setImg(null)}>
          <div className="share-box" onClick={(e) => e.stopPropagation()}>
            <img src={img.url} alt="윈터 저널 공유 이미지" />
            <p className="small-muted">
              {IN_FRAME ? '미리보기 화면에서는 다운로드가 막혀 있어요. 이미지를 길게 눌러 저장해 주세요.' : '이미지를 길게 눌러 사진첩에 저장할 수도 있어요'}
            </p>
            <div className="row">
              {!IN_FRAME && <a className="btn" href={img.url} download="seochon-winter-journal.png">저장하기</a>}
              {canShare && !IN_FRAME && (
                <button className="btn" onClick={() => navigator.share({ files: [file], title: 'SEOCHON WINTER JOURNAL', text: '#서촌겨울스탬프투어' }).catch(() => {})}>
                  공유하기
                </button>
              )}
              <button className="btn ghost-btn" onClick={() => setImg(null)}>닫기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
