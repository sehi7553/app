import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmphasizedText } from '../components/EmphasizedText';
import { notesForConditions } from '../data/conditions';
import { DISCLAIMER } from '../data/nutrients';
import { formatNum } from '../lib/format';
import { useApp } from '../state/AppState';

export function EvaluatePage() {
  const navigate = useNavigate();
  const { report, activeEntries, profile } = useApp();
  const score = report.score ?? 0;
  const dash = 326.7;
  const filled = report.score == null ? 0 : (score / 100) * dash;
  const who = profile.name.trim() ? `${profile.name.trim()}님 조합` : '지금 조합';
  const conditionNotes = notesForConditions(profile.conditions);

  return (
    <div className="page report-page">
      <header className="topbar">
        <span className="spacer" />
        <div className="titles">
          <h1>리포트</h1>
          <p className="muted">{who} · 성인 참고치</p>
        </div>
        <span className="spacer" />
      </header>

      <div className="report-links">
        <button type="button" className="chip on" onClick={() => navigate('/evaluate')}>
          건강 리포트
        </button>
        <button type="button" className="chip" onClick={() => navigate('/analyze')}>
          영양 분석
        </button>
        <button type="button" className="chip" onClick={() => navigate('/compare')}>
          제품 비교
        </button>
      </div>

      <div className="report-layout">
        <section className="card eval-card">
          <div className="ring-wrap">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" className="ring-track" />
              <circle
                cx="60"
                cy="60"
                r="52"
                className="ring-value"
                strokeDasharray={`${filled} ${dash}`}
                transform="rotate(-90 60 60)"
              />
            </svg>
            <div>
              <strong>{report.score == null ? '—' : report.score}</strong>
              <span>점</span>
            </div>
          </div>
          <div className="eval-card-copy">
            <p className="grade">
              <img src="/consultant.jpg" alt="" />
              {report.grade}
            </p>
            <p className="muted">{activeEntries.length}종을 기준으로 부족, 과다, 주의 조합을 반영했어요.</p>
          </div>
        </section>

        <div className="report-body">
          {conditionNotes.length > 0 && (
            <Section title="건강 상태 참고">
              <div className="toss-list">
                {conditionNotes.map((note) => (
                  <div key={note} className="toss-block">
                    <p>{note}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {report.synergies.length > 0 && (
            <Section title="서로 돕는 조합">
              <div className="toss-list">
                {report.synergies.map((item) => (
                  <div key={`${item.kind}-${item.title}`} className="toss-block">
                    <strong>
                      {item.title}
                      <em className={item.kind === 'suggest' ? 'pair-tag suggest' : 'pair-tag'}>
                        {item.kind === 'suggest' ? '추가 추천' : '이미 갖춤'}
                      </em>
                    </strong>
                    <p>
                      <EmphasizedText text={item.detail} />
                    </p>
                    {item.kind === 'suggest' && item.query && (
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => navigate(`/search?q=${encodeURIComponent(item.query ?? '')}`)}
                      >
                        {item.query} 검색하기
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          )}

          {(report.low.length > 0 || report.ok.length > 0 || report.high.length > 0) && (
            <Section title="영양 현황">
              <div className="toss-list">
                {[
                  ...report.high.map((item) => ({ item, level: 'high' as const, label: '과다' })),
                  ...report.low.map((item) => ({ item, level: 'low' as const, label: '부족' })),
                  ...report.ok.map((item) => ({ item, level: 'ok' as const, label: '적정' })),
                ].map(({ item, level, label }) => (
                  <div key={item.key} className="toss-row">
                    <div className="toss-row-left">
                      <span className={`toss-badge ${level}`}>{label}</span>
                      <strong>{item.name}</strong>
                    </div>
                    <span className={`toss-row-right ${level}`}>
                      {level === 'low'
                        ? `${formatNum(item.amount)} / ${formatNum(item.target)}${item.unit}`
                        : level === 'high'
                          ? `${formatNum(item.amount)}${item.unit}${item.ul ? ` · 상한 ${formatNum(item.ul)}` : ''}`
                          : `${formatNum(item.amount)}${item.unit}`}
                    </span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {report.combos.length > 0 && (
            <Section title="피해야 할 조합">
              <div className="toss-list">
                {report.combos.map((combo) => (
                  <div key={combo.id} className="toss-block">
                    <strong>{combo.title}</strong>
                    <p>
                      <EmphasizedText text={combo.detail} names={combo.names} />
                    </p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {report.suggestions.length > 0 && (
            <Section title="다음에 볼 것">
              <div className="toss-list">
                {report.suggestions.map((suggestion) => (
                  <div key={suggestion.text} className="toss-block">
                    <p>{suggestion.text}</p>
                    {suggestion.query && (
                      <button type="button" className="text-btn" onClick={() => navigate(`/search?q=${encodeURIComponent(suggestion.query ?? '')}`)}>
                        {suggestion.query} 제품 검색
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>
      </div>

      <button type="button" className="btn primary" onClick={() => navigate('/consult')}>
        AI 상담하기
      </button>
      <p className="disclaimer">{DISCLAIMER}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="eval-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
