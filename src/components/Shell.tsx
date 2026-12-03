import { useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppState';
import { SLOTS, slotLabel, type Slot } from '../types';
import { BottomNav } from './BottomNav';
import { Sheets } from './Sheets';
import { HomePage } from '../pages/HomePage';
import { CabinetPage } from '../pages/CabinetPage';
import { SearchPage } from '../pages/SearchPage';
import { DetailPage } from '../pages/DetailPage';
import { AnalyzePage } from '../pages/AnalyzePage';
import { EvaluatePage } from '../pages/EvaluatePage';
import { ComparePage } from '../pages/ComparePage';
import { ConsultPage } from '../pages/ConsultPage';
import { CustomPage } from '../pages/CustomPage';
import { MyPage } from '../pages/MyPage';

export function Shell() {
  const { overlay, toast, intakePop } = useApp();
  const location = useLocation();
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="stage">
      <div className="phone" id="phone-root">
        <div className={overlay ? 'scroll lock' : 'scroll'} ref={scroller}>
          <Routes>
            <Route path="/" element={<Navigate to="/today" replace />} />
            <Route path="/today" element={<HomePage />} />
            <Route path="/cabinet" element={<CabinetPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/p/:id" element={<DetailPage />} />
            <Route path="/analyze" element={<AnalyzePage />} />
            <Route path="/evaluate" element={<EvaluatePage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/consult" element={<ConsultPage />} />
            <Route path="/custom" element={<CustomPage />} />
            <Route path="/my" element={<MyPage />} />
            <Route path="*" element={<Navigate to="/today" replace />} />
          </Routes>
        </div>
        <BottomNav />
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
        {intakePop > 0 ? (
          <div className="intake-pop" key={intakePop} aria-live="polite">
            <span className="intake-thumb" aria-hidden="true">
              👍
            </span>
            <strong>섭취완료!</strong>
          </div>
        ) : null}
        <Sheets />
        <AlarmWatch />
      </div>
    </div>
  );
}

function AlarmWatch() {
  const app = useApp();
  const navigate = useNavigate();
  const appRef = useRef(app);
  appRef.current = app;
  const seen = useRef(new Set<string>());
  const [notice, setNotice] = useState<{ slot: Slot; names: string[] } | null>(null);
  const alarmKey = `${app.dateKey}|${SLOTS.map((slot) => app.alarms[slot.id] ?? '').join(',')}`;

  useEffect(() => {
    const tick = () => {
      const current = appRef.current;
      if (!current.isToday) return;
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      for (const slot of SLOTS) {
        const time = current.alarms[slot.id];
        if (!time) continue;
        const [hour, minute] = time.split(':').map(Number);
        if (hour * 60 + minute > minutes) continue;
        const key = `${current.dateKey}:${slot.id}`;
        if (seen.current.has(key) || current.alarmFired.includes(key)) {
          seen.current.add(key);
          continue;
        }
        const names = current.activeEntries
          .filter((entry) => entry.slot === slot.id && !current.isTaken(entry.id))
          .map((entry) => current.getProduct(entry.productId)?.name ?? '영양제');
        if (names.length === 0) continue;
        seen.current.add(key);
        current.markAlarmFired(key);
        setNotice({ slot: slot.id, names });
        void notify(slot.label, names);
        beep();
        break;
      }
    };
    tick();
    const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, [alarmKey]);

  if (!notice) return null;
  return (
    <div className="alarm-card" role="status">
      <strong>{slotLabel(notice.slot)} 영양제 시간이에요</strong>
      <p>{notice.names.join(', ')}</p>
      <button
        type="button"
        className="btn primary"
        onClick={() => {
          setNotice(null);
          app.setOverlay(null);
          navigate('/today');
        }}
      >
        오늘 화면
      </button>
      <button type="button" className="btn line" onClick={() => setNotice(null)}>
        닫기
      </button>
    </div>
  );
}

function notify(label: string, names: string[]) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(`${label} 영양제`, { body: names.join(', ') });
  } catch {
    /* 알림을 지원하지 않는 환경 */
  }
}

function beep() {
  const Ctx = window.AudioContext;
  if (!Ctx) return;
  const audio = new Ctx();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.05, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.35);
  osc.onended = () => void audio.close();
}
