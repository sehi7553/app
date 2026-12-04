import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackButton } from '../components/BackButton';
import { EmphasizedText } from '../components/EmphasizedText';
import { DISCLAIMER } from '../data/nutrients';
import type { NutrientStatus } from '../lib/analyze';
import { formatNum } from '../lib/format';
import { buildFocusGroups, type FocusGroup } from '../lib/profileFocus';
import { useApp } from '../state/AppState';

export function AnalyzePage() {
  const navigate = useNavigate();
  const { report, activeEntries, profile } = useApp();
  const focusGroups = useMemo(
    () => buildFocusGroups(profile.concerns, profile.conditions, report.nutrients),
    [profile.concerns, profile.conditions, report.nutrients],
  );

  useEffect(() => {
    const id = window.location.hash.replace('#', '');
    if (!id) return;
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, []);

  const hasStack = activeEntries.length > 0;
  const hasNutrients = report.nutrients.length > 0;
  const showEmptyStack = !hasStack;
  const showUnlinked = hasStack && !hasNutrients && report.unlinked > 0;

  return (
    <div className="page">
      <header className="topbar">
        <BackButton />
        <div className="titles">
          <h1>영양 분석</h1>
          <p className="muted">등록한 영양제만 참고치와 비교해요.</p>
        </div>
        <span className="spacer" />
      </header>

      <div className="report-links">
        <button type="button" className="chip" onClick={() => navigate('/evaluate')}>
          건강 리포트
        </button>
        <button type="button" className="chip on" onClick={() => navigate('/analyze')}>
          영양 분석
        </button>
        <button type="button" className="chip" onClick={() => navigate('/compare')}>
          제품 비교
        </button>
      </div>

      {focusGroups.length > 0 && (
        <section className="analyze-block" id="focus">
          <h2 className="section-label">고민·상태에 맞는 성분</h2>
          <div className="focus-list">
            {focusGroups.map((group) => (
              <FocusCard key={group.id} group={group} />
            ))}
          </div>
        </section>
      )}

      {showEmptyStack ? (
        <div className="empty-block">
          <strong>분석할 조합이 없어요</strong>
          <p>영양제를 등록하면 부족한 영양, 과다한 영양, 피해야 할 조합이 계산돼요.</p>
        </div>
      ) : showUnlinked ? (
        <div className="empty-block">
          <strong>함량을 찾지 못했어요</strong>
          <p>등록된 제품에 비타민·미네랄 숫자가 없어요. 검색에서 다시 추가하면 부족과 과다를 계산해요.</p>
        </div>
      ) : (
        <>
          {report.low.length > 0 && (
            <section className="analyze-block" id="low">
              <h2 className="section-label">부족 {report.low.length}</h2>
              <NutrientOrbs items={report.low} empty="" searchable />
            </section>
          )}
          {report.high.length > 0 && (
            <section className="analyze-block" id="high">
              <h2 className="section-label">과다 {report.high.length}</h2>
              <NutrientOrbs items={report.high} empty="" />
            </section>
          )}
          {report.ok.length > 0 && (
            <section className="analyze-block" id="ok">
              <h2 className="section-label">적정 범위 {report.ok.length}</h2>
              <NutrientOrbs items={report.ok} empty="" />
            </section>
          )}
          {report.combos.length > 0 && (
            <section className="analyze-block" id="combo">
              <h2 className="section-label">주의 {report.combos.length}</h2>
              {report.combos.map((combo) => (
                <article key={combo.id} className="card status-card">
                  <header>
                    <strong>{combo.title}</strong>
                    <b className={combo.severity === 'caution' ? 'tag warn-tag' : 'tag'}>{combo.severity === 'caution' ? '주의' : '간격'}</b>
                  </header>
                  <p>
                    <EmphasizedText text={combo.detail} names={combo.names} />
                  </p>
                  <p className="src">{combo.names.join(' · ')}</p>
                </article>
              ))}
            </section>
          )}
        </>
      )}
      <p className="disclaimer">{DISCLAIMER}</p>
    </div>
  );
}

function FocusCard({ group }: { group: FocusGroup }) {
  return (
    <article className="card status-card focus-card">
      <header>
        <strong>{group.label}</strong>
        <b className="tag">{group.type === 'concern' ? '고민' : '상태'}</b>
      </header>
      <p>{group.note}</p>
      {group.nutrients.length > 0 && (
        <div className="focus-nutrients">
          {group.nutrients.map((item) => (
            <span key={`${group.id}-${item.key}-${item.kind}`} className={`focus-pill ${item.kind} ${item.status?.level ?? 'none'}`}>
              <strong>
                {item.name}
                {item.kind === 'watch' ? ' · 주의' : ''}
              </strong>
              <small>
                {item.levelLabel} · {item.amountLabel}
              </small>
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

function targetRatio(item: NutrientStatus) {
  if (item.target <= 0) return item.amount > 0 ? 1 : 0;
  return item.amount / item.target;
}

function NutrientOrbs({
  items,
  empty,
  searchable = false,
}: {
  items: NutrientStatus[];
  empty: string;
  searchable?: boolean;
}) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string | null>(null);
  if (items.length === 0) {
    if (!empty) return null;
    return <p className="muted">{empty}</p>;
  }
  const current = items.find((item) => item.key === selected) ?? null;
  return (
    <>
      <div className="orb-grid">
        {items.map((item) => {
          const ratio = targetRatio(item);
          const percent = Math.round(ratio * 100);
          const length = 2 * Math.PI * 16;
          const dash = length * Math.min(1, ratio);
          const on = item.key === selected;
          return (
            <button
              key={item.key}
              type="button"
              className={on ? `nutrient-orb on ${item.level}` : `nutrient-orb ${item.level}`}
              aria-pressed={on}
              onClick={() => setSelected((value) => (value === item.key ? null : item.key))}
            >
              <span className="orb-ring">
                <svg viewBox="0 0 44 44" aria-hidden="true">
                  <circle className="orb-track" cx="22" cy="22" r="16" />
                  <circle
                    className={`orb-value ${item.level}`}
                    cx="22"
                    cy="22"
                    r="16"
                    strokeDasharray={`${dash} ${length - dash}`}
                  />
                </svg>
                <strong className={percent >= 1000 ? 'pct-long' : undefined}>{percent}%</strong>
              </span>
              <span>{item.name}</span>
            </button>
          );
        })}
      </div>
      {current && (
        <NutrientDetail
          item={current}
          onSearch={
            searchable
              ? () => navigate(`/search?q=${encodeURIComponent(current.name)}`)
              : undefined
          }
        />
      )}
    </>
  );
}

function NutrientDetail({ item, onSearch }: { item: NutrientStatus; onSearch?: () => void }) {
  const percent = Math.round(targetRatio(item) * 100);
  return (
    <article className="card status-card" aria-live="polite">
      <header>
        <strong>{item.name}</strong>
        <b>
          {formatNum(item.amount)}
          {item.unit}
        </b>
      </header>
      <p className="muted">
        참고치 {formatNum(item.target)}
        {item.unit}
        {item.ul ? ` · 상한 ${formatNum(item.ul)}${item.unit}` : ''} · 참고치 대비 {percent}%
      </p>
      <p>
        {item.level === 'high' && item.ul != null && item.amount > item.ul
          ? `상한 참고치보다 많아요. ${item.blurb}`
          : item.level === 'high'
            ? `보충 참고치보다 많아 과다로 봤어요. ${item.ul ? `상한 ${formatNum(item.ul)}${item.unit}은 넘지 않았어요. ` : ''}${item.blurb}`
            : item.blurb}
      </p>
      <p className="src">
        {item.sources.length
          ? item.sources.map((source) => `${source.name} ${formatNum(source.amount)}${item.unit}`).join(' · ')
          : '등록 제품에서는 아직 0'}
      </p>
      {onSearch && (
        <button type="button" className="text-btn" onClick={onSearch}>
          제품 검색하기
        </button>
      )}
    </article>
  );
}
