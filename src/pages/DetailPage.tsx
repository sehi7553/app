import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { IconBack, IconCheck } from '../components/Icons';
import { FilingSections } from '../components/FilingSections';
import { ProductArt } from '../components/ProductArt';
import { NUTRIENT_MAP } from '../data/nutrients';
import { formatKorean } from '../lib/dates';
import { formatNum, formatServings } from '../lib/format';
import { previewAddConflicts } from '../lib/analyze';
import { recommendTiming } from '../lib/timing';
import { useApp } from '../state/AppState';
import { isSlot, type NutrientKey, type Slot } from '../types';
import { EmphasizedText } from '../components/EmphasizedText';

export function DetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const stateSlot = (location.state as { slot?: string } | null)?.slot;
  const preset: Slot | undefined = isSlot(stateSlot) ? stateSlot : undefined;
  const app = useApp();
  const product = app.getProduct(id);

  if (!product) {
    return (
      <div className="page">
        <p>제품을 찾지 못했어요.</p>
        <button type="button" className="btn primary" onClick={() => navigate('/search')}>
          검색으로
        </button>
      </div>
    );
  }

  const entry = app.entryByProduct(product.id);
  const active = Boolean(entry && entry.startDate <= app.dateKey);
  const checked = Boolean(entry && app.isTaken(entry.id));
  const related = app.report.combos.filter((combo) => combo.productIds.includes(product.id));
  const timing = recommendTiming(product);
  const addConflicts = entry
    ? []
    : previewAddConflicts(product, app.entries, app.products, [preset ?? timing.slot], 1, app.profile.sex);
  const nutrients = (Object.entries(product.nutrients) as [NutrientKey, number][]).sort(([a], [b]) => {
    if (a === 'probiotics') return -1;
    if (b === 'probiotics') return 1;
    return 0;
  });
  const showDescription = Boolean(
    product.description &&
      product.description !== product.summary &&
      !product.description.startsWith('식약처에 신고된 건강기능식품'),
  );

  const goBack = () => {
    if (location.key === 'default') navigate('/search');
    else navigate(-1);
  };

  const consult = () => {
    const draft = entry
      ? `"${product.name}" 내 조합에서 어떤 역할이야?`
      : `"${product.name}" 추가하면 내 조합이 어떻게 바뀌어?`;
    navigate('/consult', { state: { draft, nonce: Date.now() } });
  };

  return (
    <div className="page detail">
      <header className="topbar">
        <button type="button" className="back" onClick={goBack} aria-label="뒤로가기">
          <IconBack />
        </button>
        <h1>상세 정보</h1>
        <span className="spacer" />
      </header>

      <section className="detail-hero">
        <ProductArt product={product} variant="hero" />
        <div className="detail-identity">
          <div className="detail-tags">
            <span className="cat">{product.category}</span>
            {entry && <span className="badge">먹는 중</span>}
            {product.custom && <span className="badge soft">직접 등록</span>}
          </div>
          <h2>{product.name}</h2>
          {product.brand && product.brand !== product.name && <p className="detail-brand">{product.brand}</p>}
        </div>
      </section>

      <section className="detail-timing" aria-label="복용 시점 권장">
        <em className="timing-rec">{timing.label}</em>
        <p>{timing.tip}</p>
      </section>

      {showDescription && <p className="desc detail-desc">{product.description}</p>}

      <section className="card detail-panel">
        <div className="detail-panel-head">
          <h3>영양성분</h3>
          <span>{product.servingLabel === '1회' ? '1회 분량' : `1회 ${product.servingLabel}`}</span>
        </div>
        {nutrients.length === 0 ? (
          <p className="muted">
            함량 정보를 특정하지 못했어요.{' '}
            {product.filing ? '아래 기준 및 규격을 확인해 주세요.' : '직접 등록에서 성분을 넣을 수 있어요.'}
          </p>
        ) : (
          <div className="detail-nutrient-list">
            {nutrients.map(([key, value]) => {
              const meta = NUTRIENT_MAP[key];
              const mine = entry ? value * entry.servings : value;
              return (
                <div key={key} className="nutrient-row">
                  <span>{meta.name}</span>
                  <strong>
                    {formatNum(mine)}
                    {meta.unit}
                    {entry && entry.servings !== 1 ? <small> · 1회 {formatNum(value)}{meta.unit}</small> : null}
                  </strong>
                </div>
              );
            })}
          </div>
        )}
        {!product.filing && product.howTo && <p className="howto">안내 · {product.howTo}</p>}
      </section>

      <FilingSections product={product} showNutrients={false} />

      {!product.filing && product.caution && <div className="warn detail-warn">{product.caution}</div>}
      {addConflicts.length > 0 && (
        <div className="pair-warn detail-warn" role="status">
          <strong>추가하면 이런 조합이 생겨요</strong>
          {addConflicts.map((item) => (
            <p key={`${item.id}-${item.sameSlot}`}>
              <EmphasizedText text={`${item.title} · ${item.detail}`} names={item.names} />
            </p>
          ))}
        </div>
      )}
      {related.length > 0 && (
        <button type="button" className="warn as-button detail-warn" onClick={() => navigate('/analyze#combo')}>
          내 조합과의 주의 · {related[0].title}
          <small>{related[0].short}</small>
        </button>
      )}

      <section className="check-card">
        <div>
          <strong>오늘 챙김 체크</strong>
          <small>
            {app.isToday ? product.name : `${formatKorean(app.selectedDate)} · ${product.name}`}
            {entry && !active ? ` · ${entry.startDate}부터 일정에 있어요` : ''}
            {!entry ? ' · 등록하면 체크가 저장돼요' : ''}
          </small>
        </div>
        <button
          type="button"
          className={checked ? 'check-mark on' : 'check-mark'}
          aria-pressed={checked}
          disabled={!active}
          aria-label="오늘 영양제 챙겼는지 체크"
          onClick={() => entry && app.toggleCheck(entry.id)}
        >
          <IconCheck />
        </button>
      </section>

      <div className="detail-actions">
        <button
          type="button"
          className="btn primary"
          onClick={() => app.setOverlay({ type: 'register', productId: product.id, slot: preset ?? timing.slot })}
        >
          {entry ? '복용 정보 수정' : '영양제 등록하기'}
        </button>
        <div className="detail-actions-row">
          <button type="button" className="btn line" onClick={consult}>
            AI 상담
          </button>
          {entry && (
            <button type="button" className="btn line" onClick={() => navigate(`/compare?a=${encodeURIComponent(product.id)}`)}>
              비교
            </button>
          )}
        </div>
        <button type="button" className="btn text" onClick={() => navigate('/evaluate')}>
          영양 건강 리포트 보기
        </button>
        {product.custom && (
          <button
            type="button"
            className="btn text danger-text"
            onClick={() => {
              app.removeCustom(product.id);
              navigate('/cabinet');
            }}
          >
            목록에서 제외하기
          </button>
        )}
        {entry && <p className="muted center">현재 {formatServings(entry.servings)}회 · {timing.label}</p>}
      </div>
    </div>
  );
}
