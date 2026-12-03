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
    <div className="page">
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
        <p className="grade">
          <img src="/consultant.jpg" alt="" />
          {report.grade}
        </p>
        <p className="muted">{activeEntries.length}종을 기준으로 부족, 과다, 주의 조합을 반영했어요.</p>
      </section>

      {conditionNotes.length > 0 && (
        <Section title="건강 상태 참고">
          {conditionNotes.map((note) => (
            <article key={note} className="card status-card">
              <p>{note}</p>
            </article>
          ))}
        </Section>
      )}

      {report.synergies.length > 0 && (
        <Section title="서로 돕는 조합">
          {report.synergies.map((item) => (
            <article key={`${item.kind}-${item.title}`} className="card status-card">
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
            </article>
          ))}
        </Section>
      )}

      {report.ok.length > 0 && (
        <Section title="적정 범위">
          <p className="muted eval-ok-lead">부족·과다 없이 참고치 안에 있는 항목이에요.</p>
          <div className="ok-chips">
            {report.ok.map((item) => (
              <span key={item.key}>
                {item.name} {formatNum(item.amount)}
                {item.unit}
              </span>
            ))}
          </div>
        </Section>
      )}

      {report.low.length > 0 && (
        <Section title="부족한 영양분">
          {report.low.map((item) => (
            <p key={item.key} className="eval-line">
              <strong>{item.name}</strong>
              <span>
                {formatNum(item.amount)} / {formatNum(item.target)}
                {item.unit}
              </span>
            </p>
          ))}
        </Section>
      )}

      {report.high.length > 0 && (
        <Section title="과다한 영양분">
          {report.high.map((item) => (
            <p key={item.key} className="eval-line">
              <strong>{item.name}</strong>
              <span>
                {formatNum(item.amount)}
                {item.unit}
                {item.ul ? ` · 상한 ${formatNum(item.ul)}` : ''}
              </span>
            </p>
          ))}
        </Section>
      )}

      {report.combos.length > 0 && (
        <Section title="피해야 할 조합">
          {report.combos.map((combo) => (
            <article key={combo.id} className="card status-card">
              <strong>{combo.title}</strong>
              <p>
                <EmphasizedText text={combo.detail} names={combo.names} />
              </p>
            </article>
          ))}
        </Section>
      )}

      {report.suggestions.length > 0 && (
        <Section title="다음에 볼 것">
          {report.suggestions.map((suggestion) => (
            <article key={suggestion.text} className="card status-card">
              <p>{suggestion.text}</p>
              {suggestion.query && (
                <button type="button" className="text-btn" onClick={() => navigate(`/search?q=${encodeURIComponent(suggestion.query ?? '')}`)}>
                  신고 제품 검색
                </button>
              )}
            </article>
          ))}
        </Section>
      )}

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
