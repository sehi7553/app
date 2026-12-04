import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DateStepper } from '../components/DateStepper';
import { IconCheck, IconPlus } from '../components/Icons';
import { ProductArt } from '../components/ProductArt';
import { SwipeDeleteRow } from '../components/SwipeDeleteRow';
import { formatServings } from '../lib/format';
import { recommendTiming } from '../lib/timing';
import { useApp } from '../state/AppState';
import { SLOTS, slotLabel } from '../types';

export function CabinetPage() {
  const navigate = useNavigate();
  const { activeEntries, laterEntries, getProduct, isTaken, toggleCheck, removeEntry } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const linked = (list: typeof activeEntries) =>
    list.flatMap((entry) => {
      const product = getProduct(entry.productId);
      return product ? [{ entry, product }] : [];
    });
  const groups = SLOTS.map((slot) => ({
    slot,
    items: linked(activeEntries.filter((entry) => entry.slot === slot.id)),
  })).filter((group) => group.items.length > 0);
  const later = linked(laterEntries);
  const missing = activeEntries.length + laterEntries.length - groups.reduce((sum, group) => sum + group.items.length, 0) - later.length;

  return (
    <div className="page cabinet-page">
      <header className="topbar">
        <span className="spacer" />
        <h1>내 영양제</h1>
        <button
          type="button"
          className="cabinet-fab"
          aria-label="영양제 등록"
          onClick={() => navigate('/search')}
        >
          <IconPlus />
        </button>
      </header>
      <DateStepper />
      {groups.length === 0 && later.length === 0 ? (
        <div className="empty-block">
          <strong>{missing > 0 ? '등록한 제품 정보를 찾지 못했어요' : '아직 등록한 영양제가 없어요'}</strong>
          <p>
            {missing > 0
              ? '검색에서 같은 제품을 다시 추가하면 먹는 시간과 분석이 채워져요.'
              : '검색하거나 직접 입력하면 오늘 체크와 상담에 바로 연결돼요.'}
          </p>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.slot.id}>
            <h2 className="section-label">{group.slot.label}</h2>
            <div className="list-card">
              {group.items.map(({ entry, product }) => {
                const checked = isTaken(entry.id);
                const timing = recommendTiming(product);
                const showTimingHint = timing.slot !== entry.slot;
                return (
                  <SwipeDeleteRow
                    key={entry.id}
                    open={openId === entry.id}
                    onOpenChange={(next) => setOpenId(next ? entry.id : null)}
                    onDelete={() => {
                      removeEntry(entry.id);
                      setOpenId(null);
                    }}
                  >
                    {({ closeIfOpen }) => (
                      <>
                        <button
                          type="button"
                          className="row-main"
                          onClick={() => {
                            if (closeIfOpen()) return;
                            if (!checked) {
                              toggleCheck(entry.id);
                              return;
                            }
                            navigate(`/p/${product.id}`);
                          }}
                        >
                          <ProductArt product={product} />
                          <span>
                            <strong>{product.name}</strong>
                            <small>
                              {formatServings(entry.servings)}회 · {slotLabel(entry.slot)}
                            </small>
                            {showTimingHint && <em className="timing-rec muted-rec">참고 · {timing.label}</em>}
                          </span>
                        </button>
                        <button
                          type="button"
                          className={checked ? 'check-mark on' : 'check-mark'}
                          aria-pressed={checked}
                          aria-label={`${product.name} 오늘 체크`}
                          onClick={() => {
                            if (closeIfOpen()) return;
                            toggleCheck(entry.id);
                          }}
                        >
                          <IconCheck />
                        </button>
                      </>
                    )}
                  </SwipeDeleteRow>
                );
              })}
            </div>
          </section>
        ))
      )}
      {later.length > 0 && (
        <section>
          <h2 className="section-label">이 날짜 이후 등록</h2>
          <div className="list-card">
            {later.map(({ entry, product }) => (
              <button key={entry.id} type="button" className="row-main later" onClick={() => navigate(`/p/${product.id}`)}>
                <ProductArt product={product} />
                <span>
                  <strong>{product.name}</strong>
                  <small>{entry.startDate}부터</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
