import { useEffect, useState } from 'react'
import Hud from './ui/Hud.jsx'
import StoreSheet from './ui/StoreSheet.jsx'
import StampScreen from './ui/StampScreen.jsx'
import Journal from './ui/Journal.jsx'
import { useApp } from './store.js'
import { STORES } from './data/stores.js'
import { placeholderPhoto } from './lib/photo.js'
import PixelMap from './pixel/PixelMap.jsx'
import PaperMap from './ui/PaperMap.jsx'
import MoodPicker from './ui/MoodPicker.jsx'

// 데모 기록 (?demo=N) — 매장 id 별로, 그 가게 업종에 맞는 한 줄
const DEMO_NOTES = {
  onemore: '강아지 그림 에코백 하나 득템!',
  dotle: '케이크 너무 이쁘고 맛있어!',
  vintage: '보물찾기하듯 겨울 코트 구경',
  allight: '서촌 그릴 펜이랑 물감 샀다',
  favor: '연말 선물 고르기 딱 좋은 곳',
  daechung: '창밖 인왕산이 하얘',
  papier: '겨울 편지 쓸 종이 골랐다',
  masamadre: '갓 구운 빵 냄새에 발이 멈춤',
  khakimoon: '원두 볶는 향이 가득',
  pungryu: '병풍 앞에서 느긋하게 커피 한 잔',
  scope: '따끈한 스콘으로 몸 녹이기',
  ecore: '브런치 한 접시로 든든하게',
  lapre: '딸기 케이크 한 조각 최고',
  yeonggwang: '바삭한 통닭 냄새에 못 참음',
  andeok: '추운 날 따뜻한 한식 한 끼',
  byeoksu: '턴테이블 소리 들으며 구경',
  felt: '마지막 커피로 투어 완주!',
}

export default function App() {
  const [ready, setReady] = useState(false)
  const phase = useApp((s) => s.phase)
  const activeStore = useApp((s) => s.activeStore)
  const stampOpen = useApp((s) => s.stampOpen)
  const journal = useApp((s) => s.journal)
  const toast = useApp((s) => s.toast)
  const paperMap = useApp((s) => s.paperMap)
  const moodOpen = useApp((s) => s.moodOpen)

  useEffect(() => {
    ;(async () => {
      await useApp.getState().init()
      // 데모: ?demo=7 → 7칸을 미리 채움 (발표·테스트용)
      const n = parseInt(new URLSearchParams(location.search).get('demo') || '0', 10)
      if (n > 0 && Object.keys(useApp.getState().stamps).length === 0) {
        for (const s of STORES.slice(0, Math.min(n, STORES.length))) {
          const photo = await placeholderPhoto(s)
          await useApp.getState().addStamp(s.id, photo, DEMO_NOTES[s.id] || '')
        }
        // 데모 도장은 이미 본 것으로 (스탬프북 '찍히는' 연출은 실제로 새로 받은 도장만)
        const seenStamps = Object.keys(useApp.getState().stamps)
        try { localStorage.setItem('seenStamps', JSON.stringify(seenStamps)) } catch {}
        useApp.setState({ freshStamp: null, seenStamps })
      }
    })()
  }, [])

  return (
    <div className="app pixel">
      <div className="scene">
        <PixelMap onReady={() => setReady(true)} />
      </div>
      <Hud />
      <div className="osm-credit">지도 데이터 © OpenStreetMap contributors</div>
      {phase === 'intro' && ready && (
        <div className="intro-title">
          <span className="tape tape-red" />
          <p className="small">SEOCHON WINTER JOURNAL</p>
          <h1 className="hand">겨울의 서촌을 기록해요</h1>
        </div>
      )}
      {paperMap && <PaperMap />}
      {moodOpen && <MoodPicker />}
      {activeStore && <StoreSheet key={activeStore} />}
      {stampOpen && <StampScreen />}
      {journal && <Journal />}
      {toast && <div className="toast" key={toast.t}>{toast.msg}</div>}
      <div className={'loading' + (ready ? ' gone' : '')}>
        <div className="loading-book">
          <span className="cover-band" />
          <div className="cover-label">
            <small>2026 — 2027 WINTER</small>
            <h1>SEOCHON<br />WINTER<br />JOURNAL</h1>
          </div>
        </div>
        <p className="hand">서촌에 눈이 내리는 중<span className="flake">❄</span></p>
      </div>
    </div>
  )
}
