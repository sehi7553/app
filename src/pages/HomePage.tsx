import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CarePet } from '../components/CarePet';
import { weekDays } from '../components/Sheets';
import { IconAlarm, IconBell, IconCaret, IconForward, IconPlus } from '../components/Icons';
import { ProductArt } from '../components/ProductArt';
import { formatDateKey, formatMonthDay, weekdayLabel } from '../lib/dates';
import { carePetStatus } from '../lib/pet';
import { windowStats } from '../lib/stats';
import { useApp } from '../state/AppState';
import { SLOTS } from '../types';

export function HomePage() {
  const navigate = useNavigate();
  const app = useApp();
  const {
    selectedDate,
    setSelectedDate,
    setOverlay,
    entries,
    activeEntries,
    checks,
    report,
    isTaken,
    isToday,
    dateKey,
    unreadNotices,
  } = app;

  const days = weekDays(selectedDate);
  const stats = windowStats(checks, entries, selectedDate);
  const pet = useMemo(() => carePetStatus(checks, entries, new Date()), [checks, entries]);
  const taken = activeEntries.filter((entry) => isTaken(entry.id)).length;
  const remaining = activeEntries.length - taken;
  const careRate = activeEntries.length ? taken / activeEntries.length : 0;
  const carePct = Math.round(careRate * 100);
  const parts = report.low.length + report.ok.length + report.high.length;
  const lowPct = parts ? Math.round((report.low.length / parts) * 100) : 0;
  const highPct = parts ? Math.round((report.high.length / parts) * 100) : 0;
  const okPct = parts ? Math.max(0, 100 - lowPct - highPct) : 0;
  const delta = stats.totalTaken - stats.prevTaken;
  const combo = report.combos[0];

  return (
    <div className="home">
      <h1 className="sr-only">AI 영양제 컨설팅</h1>
      <div className="home-top">
        <header className="header">
          <div className="header-row">
            <button type="button" className="date-btn" onClick={() => setOverlay({ type: 'calendar' })}>
              <strong>{formatMonthDay(selectedDate)}</strong>
              <span>{weekdayLabel(selectedDate)}</span>
              <IconCaret />
            </button>
            <div className="header-actions">
              <button type="button" className="icon-btn" aria-label="알림" onClick={() => setOverlay({ type: 'notices' })}>
                <IconBell />
                {unreadNotices && <i className="alert-dot" />}
              </button>
              <button type="button" className="icon-btn photo-btn" aria-label="마이" onClick={() => navigate('/my')}>
                <img src="/consultant.jpg" alt="" />
              </button>
            </div>
          </div>
          <div className="week">
            {days.map((day) => {
              const key = formatDateKey(day);
              const active = entries.filter((entry) => entry.startDate <= key);
              const marked = (checks[key] ?? []).some((id) => active.some((entry) => entry.id === id));
              return (
                <button
                  key={key}
                  type="button"
                  className={key === dateKey ? 'week-day active' : 'week-day'}
                  onClick={() => setSelectedDate(day)}
                >
                  <span className="w">{weekdayLabel(day)}</span>
                  <span className="d">{day.getDate()}</span>
                  <i className={marked ? 'dot on' : 'dot'} />
                </button>
              );
            })}
          </div>
        </header>
      </div>

      <div className="home-main">
        <CarePet pet={pet} />

        <section className="card hero-card">
          {activeEntries.length === 0 ? (
            <>
              <p className="kicker">내 조합</p>
              <div className="empty-inline">
                <strong>이 날의 영양제가 없어요</strong>
                <p>검색해서 지금 먹는 제품을 등록하면 점수와 체크가 시작돼요.</p>
                <button type="button" className="btn primary" onClick={() => navigate('/search')}>
                  영양제 등록하기
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                className="score-line"
                aria-label={`${report.score == null ? '점수 없음' : `${report.score}점`}, ${isToday ? '오늘' : '이 날'} ${taken}/${activeEntries.length} 챙김. 조합 점수 자세히 보기`}
                onClick={() => navigate('/evaluate')}
              >
                <span className="score-copy">
                  <span className="kicker">내 조합</span>
                  <span className="score-figures">
                    <strong className="score">{report.score == null ? '—' : `${report.score}점`}</strong>
                    <span className="bar-divider">|</span>
                    <span className="score-sub">
                      {isToday ? '오늘' : '이 날'} {taken}/{activeEntries.length} 챙김
                    </span>
                  </span>
                </span>
                <span className="score-go" aria-hidden="true">
                  <IconForward />
                </span>
              </button>
              <div className="split" aria-hidden="true">
                {lowPct > 0 && <span style={{ width: `${lowPct}%`, background: '#d1d6db' }} />}
                {okPct > 0 && <span style={{ width: `${okPct}%`, background: '#3182f6' }} />}
                {highPct > 0 && <span style={{ width: `${highPct}%`, background: '#f04452' }} />}
              </div>
              <div className="legend">
                <button type="button" onClick={() => navigate('/analyze#low')}>
                  <i style={{ background: '#d1d6db' }} />
                  부족 {lowPct}%
                </button>
                <button type="button" onClick={() => navigate('/analyze#ok')}>
                  <i style={{ background: '#3182f6' }} />
                  적정 {okPct}%
                </button>
                <button type="button" onClick={() => navigate('/analyze#high')}>
                  <i style={{ background: '#f04452' }} />
                  과다 {highPct}%
                </button>
              </div>
              <div className="slots">
                {SLOTS.map((slot) => {
                  const items = activeEntries.filter((entry) => entry.slot === slot.id);
                  const first = items[0] ? app.getProduct(items[0].productId) : undefined;
                  const slotTaken = items.filter((entry) => isTaken(entry.id)).length;
                  if (items.length > 0 && !first) {
                    return (
                      <div className="slot-col" key={slot.id}>
                        <button type="button" className={`slot ${slot.id} missing`} onClick={() => navigate('/search')}>
                          <strong>{items.length}</strong>
                          <small>다시 찾기</small>
                        </button>
                        <button type="button" className="slot-caption" onClick={() => setOverlay({ type: 'slot', slot: slot.id, alarm: true })}>
                          <IconAlarm />
                          <span>
                            {slot.label}
                            {app.alarms[slot.id] ? ` ${app.alarms[slot.id]}` : ''}
                          </span>
                        </button>
                      </div>
                    );
                  }
                  if (items.length === 0) {
                    return (
                      <div className="slot-col" key={slot.id}>
                        <button type="button" className={`slot ${slot.id} empty`} onClick={() => navigate(`/search?slot=${slot.id}`)}>
                          <IconPlus />
                        </button>
                        <button type="button" className="slot-caption" onClick={() => setOverlay({ type: 'slot', slot: slot.id, alarm: true })}>
                          <IconAlarm />
                          <span>
                            {slot.label}
                            {app.alarms[slot.id] ? ` ${app.alarms[slot.id]}` : ''}
                          </span>
                        </button>
                      </div>
                    );
                  }
                  if (!first) return null;
                  return (
                    <div className="slot-col" key={slot.id}>
                      <button type="button" className={`slot ${slot.id}`} onClick={() => setOverlay({ type: 'slot', slot: slot.id })}>
                        <ProductArt product={first} variant="mini" />
                        <strong>
                          {slotTaken}/{items.length}
                        </strong>
                      </button>
                      <button type="button" className="slot-caption" onClick={() => setOverlay({ type: 'slot', slot: slot.id, alarm: true })}>
                        <IconAlarm />
                        <span>
                          {slot.label}
                          {app.alarms[slot.id] ? ` ${app.alarms[slot.id]}` : ''}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      <div className="home-aside">
        <button type="button" className="story" onClick={() => navigate('/consult')}>
          <img className="story-bg" src="/shelf.jpg" alt="" />
          <span className="story-shade" />
          <span className="story-copy">
            <img src="/consultant.jpg" alt="" />
            <span>
              <strong>영양 상담사</strong>
              <small>부족한 영양과 피할 조합을 같이 봐요.</small>
            </span>
          </span>
          <span className="story-go" aria-hidden="true">
            <IconForward />
          </span>
        </button>

        {combo && (
          <button type="button" className="banner" onClick={() => navigate('/analyze#combo')}>
            <span className="banner-copy">
              <strong>피해야 할 조합 · {combo.title}</strong>
              <span>{combo.short}</span>
            </span>
            <IconForward />
          </button>
        )}
      </div>

      <section className="metrics">
        <button type="button" className="card metric metric-care" onClick={() => navigate('/cabinet')}>
          <span className="card-go" aria-hidden="true"><IconForward /></span>
          <span className="metric-k">챙김률</span>
          <strong className="metric-v">{activeEntries.length ? `${carePct}%` : '—'}</strong>
          <span className="dark-pill">
            {activeEntries.length === 0
              ? '등록한 영양제가 없어요'
              : remaining === 0
                ? isToday
                  ? '오늘 다 챙겼어요'
                  : '이 날 다 챙겼어요'
                : `${remaining}개 남았어요`}
          </span>
          <span className="progress">
            <i style={{ width: `${carePct}%` }} />
          </span>
        </button>
        <button type="button" className="card metric" onClick={() => navigate('/cabinet')}>
          <span className="card-go" aria-hidden="true"><IconForward /></span>
          <span className="metric-k">최근 7일</span>
          <strong className="metric-v">{stats.totalTaken}회</strong>
          <span className={delta < 0 ? 'delta down' : 'delta'}>
            {delta === 0 ? '지난주와 같아요' : delta > 0 ? `지난주보다 ${delta}회 더` : `지난주보다 ${-delta}회 적게`}
          </span>
          <span className="bars" aria-hidden="true">
            {stats.days.map((day) => (
              <span key={day.key} className={day.key === dateKey ? 'bar-col on' : 'bar-col'}>
                <span className="bar-track">
                  <i className="bar-fill" style={{ height: `${Math.max(8, day.ratio * 100)}%` }} />
                </span>
              </span>
            ))}
          </span>
        </button>
        <button type="button" className="card metric compact" onClick={() => navigate('/analyze#low')}>
          <span className="card-go" aria-hidden="true"><IconForward /></span>
          <span className="metric-k">부족한 영양</span>
          <strong className="metric-v">{report.low.length}가지</strong>
          <span className="muted">
            {activeEntries.length === 0
              ? '영양제를 등록하면 계산해요'
              : report.nutrients.length === 0 && report.unlinked > 0
                ? '함량을 못 찾았어요'
                : report.low.slice(0, 2).map((item) => item.name).join(' · ') || '빈칸 없음'}
          </span>
        </button>
        <button type="button" className="card metric compact" onClick={() => navigate('/cabinet')}>
          <span className="card-go" aria-hidden="true"><IconForward /></span>
          <span className="metric-k">등록 영양제</span>
          <strong className="metric-v">{entries.length}종</strong>
          <span className="muted">이 날짜 기준 {activeEntries.length}종</span>
        </button>
      </section>
    </div>
  );
}
