import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NUTRIENTS } from '../data/nutrients';
import { addDays, formatDateKey, startOfWeek } from '../lib/dates';
import { previewAddConflicts } from '../lib/analyze';
import { formatNum, formatServings } from '../lib/format';
import { recommendTiming } from '../lib/timing';
import { useApp } from '../state/AppState';
import { SLOTS, slotLabel, type Product, type Sex, type Slot } from '../types';
import { EmphasizedText } from './EmphasizedText';
import { IconAlarm, IconCheck, IconClose } from './Icons';
import { ProductArt } from './ProductArt';
import { SwipeDeleteRow } from './SwipeDeleteRow';

export function Sheets() {
  const { overlay, setOverlay } = useApp();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOverlay(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOverlay]);

  if (!overlay) return null;
  return (
    <>
      <button className="backdrop" aria-label="닫기" onClick={() => setOverlay(null)} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="handle" />
        {overlay.type === 'profile' && <ProfileSheet />}
        {overlay.type === 'notices' && <NoticeSheet />}
        {overlay.type === 'calendar' && <CalendarSheet />}
        {overlay.type === 'register' && <RegisterSheet key={overlay.productId} productId={overlay.productId} initialSlot={overlay.slot} />}
        {overlay.type === 'add-time' && <AddTimeSheet key={overlay.product.id} product={overlay.product} initialSlot={overlay.slot} />}
        {overlay.type === 'slot' && <SlotSheet key={overlay.slot} slot={overlay.slot} alarmOpen={overlay.alarm} />}
      </div>
    </>
  );
}

function ProfileSheet() {
  const { profile, setProfile, clearEntries, setOverlay } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);
  return (
    <div className="sheet-body">
      <img className="profile-photo" src="/consultant.jpg" alt="영양 상담사" />
      <h2>AI 영양제 컨설팅</h2>
      <p className="muted">상담사와 함께 보는 성인 기준 조합이에요. 기록은 이 브라우저에만 저장돼요.</p>
      <label className="field">
        <span>이름</span>
        <input
          value={profile.name}
          maxLength={12}
          placeholder="선택"
          onChange={(event) => setProfile({ name: event.target.value })}
        />
      </label>
      <p className="section-label">참고치 기준</p>
      <div className="seg">
        {([
          ['female', '여성'],
          ['male', '남성'],
          ['common', '공통'],
        ] as const).map(([id, label]) => {
          const selected = id === 'common' ? profile.sex == null : profile.sex === id;
          return (
            <button
              key={id}
              type="button"
              className={selected ? 'on' : ''}
              onClick={() => setProfile({ sex: id === 'common' ? null : (id as Sex) })}
            >
              {label}
            </button>
          );
        })}
      </div>
      <p className="muted">철분과 아연 참고치만 성별에 따라 조금 달라져요.</p>
      <div className="sheet-actions">
        {confirmClear ? (
          <button type="button" className="btn text" onClick={clearEntries}>
            정말 비울까요
          </button>
        ) : (
          <button type="button" className="btn text" onClick={() => setConfirmClear(true)}>
            등록 영양제 비우기
          </button>
        )}
        <button type="button" className="btn line" onClick={() => setOverlay(null)}>
          닫기
        </button>
      </div>
    </div>
  );
}

function NoticeSheet() {
  const { activeEntries, isTaken, report, isToday, dateKey, getProduct, markNoticesRead } = useApp();
  const remaining = activeEntries.filter((entry) => !isTaken(entry.id));
  const notes: { title: string; body: string; names?: string[] }[] = [];
  if (remaining.length) {
    notes.push({
      title: isToday ? '아직 체크하지 않았어요' : '이 날 남은 영양제',
      body: remaining.map((entry) => getProduct(entry.productId)?.name ?? '영양제').join(', '),
    });
  }
  for (const combo of report.combos) {
    notes.push({ title: combo.title, body: combo.detail, names: combo.names });
  }
  for (const item of report.high) {
    notes.push({ title: `${item.name}이 상한 참고치를 넘어요`, body: item.blurb });
  }

  useEffect(() => {
    markNoticesRead();
  }, [markNoticesRead]);

  return (
    <div className="sheet-body">
      <h2>알림</h2>
      <p className="muted">{dateKey} 기준</p>
      {notes.length === 0 ? (
        <p>오늘 체크와 조합 모두 안정적이에요.</p>
      ) : (
        notes.map((note) => (
          <article key={note.title} className="note">
            <strong>{note.title}</strong>
            <p>
              <EmphasizedText text={note.body} names={note.names} />
            </p>
          </article>
        ))
      )}
    </div>
  );
}

function CalendarSheet() {
  const { selectedDate, setSelectedDate, setOverlay } = useApp();
  const [cursor, setCursor] = useState(() => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const pad = (first.getDay() + 6) % 7;
    const count = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const days: (Date | null)[] = Array.from({ length: pad }, () => null);
    for (let day = 1; day <= count; day += 1) days.push(new Date(cursor.getFullYear(), cursor.getMonth(), day));
    return days;
  }, [cursor]);

  return (
    <div className="sheet-body">
      <div className="cal-head">
        <button type="button" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="이전 달">
          ‹
        </button>
        <strong>
          {cursor.getFullYear()}년 {cursor.getMonth() + 1}월
        </strong>
        <button type="button" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="다음 달">
          ›
        </button>
      </div>
      <div className="cal-grid cal-week">
        {['월', '화', '수', '목', '금', '토', '일'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="cal-grid">
        {cells.map((day, index) =>
          day ? (
            <button
              key={formatDateKey(day)}
              type="button"
              className={formatDateKey(day) === formatDateKey(selectedDate) ? 'on' : ''}
              onClick={() => {
                setSelectedDate(day);
                setOverlay(null);
              }}
            >
              {day.getDate()}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>
    </div>
  );
}

function RegisterSheet({ productId, initialSlot }: { productId: string; initialSlot?: Slot }) {
  const { getProduct } = useApp();
  const product = getProduct(productId);
  if (!product) return <p>제품을 찾지 못했어요.</p>;
  return <ScheduleProductSheet product={product} initialSlot={initialSlot} />;
}

function AddTimeSheet({ product, initialSlot }: { product: Product; initialSlot?: Slot }) {
  return <ScheduleProductSheet product={product} initialSlot={initialSlot} keep />;
}

function ScheduleProductSheet({
  product,
  initialSlot,
  keep = false,
}: {
  product: Product;
  initialSlot?: Slot;
  keep?: boolean;
}) {
  const { entries, products, profile, keepProduct, saveEntry, removeEntry, setOverlay, showToast } = useApp();
  const timing = recommendTiming(product);
  const existingEntries = entries.filter((entry) => entry.productId === product.id);
  const [slots, setSlots] = useState<Slot[]>(() => {
    if (existingEntries.length > 0) return existingEntries.map((entry) => entry.slot);
    return [initialSlot ?? timing.slot];
  });
  const [servings, setServings] = useState(existingEntries[0]?.servings ?? 1);
  const conflicts = useMemo(
    () => previewAddConflicts(product, entries, products, slots, servings, profile.sex),
    [product, entries, products, slots, servings, profile.sex],
  );

  const toggleSlot = (id: Slot) => {
    setSlots((current) => {
      if (current.includes(id)) {
        if (current.length === 1) return current;
        return current.filter((slot) => slot !== id);
      }
      return [...current, id];
    });
  };

  return (
    <div className="sheet-body">
      <div className="register-head">
        <ProductArt product={product} variant="row" />
        <div>
          <h2>{product.name}</h2>
          <p className="muted">
            {existingEntries.length > 0
              ? '이미 먹는 중이에요. 시간은 여러 개 고를 수 있어요.'
              : '먹는 시간은 여러 개 고를 수 있어요.'}
          </p>
        </div>
      </div>
      <p className="timing-hint">
        <span className="timing-rec">{timing.label}</span>
        <span>{timing.tip}</span>
      </p>
      {conflicts.length > 0 && (
        <div className="pair-warn" role="status">
          <strong>이 조합은 주의가 필요해요</strong>
          {conflicts.map((item) => (
            <p key={`${item.id}-${item.sameSlot}`}>
              <EmphasizedText text={`${item.title} · ${item.detail}`} names={item.names} />
            </p>
          ))}
        </div>
      )}
      <p className="section-label">언제 먹나요 · 중복 선택</p>
      <div className="seg multi">
        {SLOTS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${slots.includes(item.id) ? 'on' : ''}${item.id === timing.slot ? ' rec' : ''}`.trim()}
            aria-pressed={slots.includes(item.id)}
            onClick={() => toggleSlot(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="stepper">
        <span>한 번에</span>
        <div>
          <button type="button" onClick={() => setServings((value) => Math.max(0.5, roundStep(value - 0.5)))} aria-label="줄이기">
            −
          </button>
          <strong>{formatServings(servings)}회</strong>
          <button type="button" onClick={() => setServings((value) => Math.min(5, roundStep(value + 0.5)))} aria-label="늘리기">
            +
          </button>
        </div>
      </div>
      <p className="muted">
        {product.servingLabel} × {formatServings(servings)}
        {slots.length > 1 ? ` · ${slots.length}개 시간` : ''}
        {Object.entries(product.nutrients).length > 0 &&
          ` · ${Object.entries(product.nutrients)
            .map(([key, value]) => {
              const meta = NUTRIENTS.find((item) => item.key === key);
              return meta ? `${meta.name} ${formatNum((value ?? 0) * servings)}${meta.unit}` : '';
            })
            .filter(Boolean)
            .join(', ')}`}
      </p>
      <button
        type="button"
        className="btn primary"
        disabled={slots.length === 0}
        onClick={() => {
          if (keep) keepProduct(product);
          const selected = new Set(slots);
          for (const slot of slots) {
            saveEntry({ productId: product.id, slot, servings });
          }
          for (const entry of existingEntries) {
            if (!selected.has(entry.slot)) removeEntry(entry.id, { silent: true });
          }
          showToast(
            existingEntries.length > 0
              ? `${slots.map((slot) => slotLabel(slot)).join(', ')}으로 수정했어요`
              : `${slots.map((slot) => slotLabel(slot)).join(', ')}에 등록했어요`,
          );
          setOverlay(null);
        }}
      >
        {existingEntries.length > 0 ? '수정해서 저장' : '영양제 등록하기'}
      </button>
    </div>
  );
}

function SlotSheet({ slot, alarmOpen = false }: { slot: Slot; alarmOpen?: boolean }) {
  const navigate = useNavigate();
  const {
    activeEntries,
    getProduct,
    isTaken,
    toggleCheck,
    removeEntry,
    setOverlay,
    isToday,
    alarms,
    setAlarm,
    clearAlarm,
    showToast,
  } = useApp();
  const meta = SLOTS.find((item) => item.id === slot);
  const items = activeEntries.filter((entry) => entry.slot === slot);
  const saved = alarms[slot] ?? '';
  const [draft, setDraft] = useState(saved);
  const [open, setOpen] = useState(alarmOpen);
  const [swipeId, setSwipeId] = useState<string | null>(null);
  return (
    <div className="sheet-body">
      <div className="sheet-head">
        <h2>{meta?.label} 영양제</h2>
        <button type="button" className="sheet-x" aria-label="닫기" onClick={() => setOverlay(null)}>
          <IconClose />
        </button>
      </div>
      <p className="muted">{isToday ? '오늘 챙겼는지 체크해요.' : '선택한 날짜의 체크예요.'}</p>
      <button type="button" className={open ? 'alarm-toggle on' : 'alarm-toggle'} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <IconAlarm />
        <span>{saved || '알람 시각'}</span>
      </button>
      {open && (
        <>
          <label className="field">
            <span>알람 시각</span>
            <input type="time" value={draft} onChange={(event) => setDraft(event.target.value)} />
          </label>
          <button
            type="button"
            className="btn primary"
            disabled={!draft}
            onClick={() => {
              setAlarm(slot, draft);
              void askNotify();
              showToast('알람을 켰어요');
            }}
          >
            이 시각에 알리기
          </button>
          {saved && (
            <button
              type="button"
              className="btn text"
              onClick={() => {
                clearAlarm(slot);
                setDraft('');
                showToast('알람을 껐어요');
              }}
            >
              알람 끄기
            </button>
          )}
        </>
      )}
      <div className="slot-list">
        {items.map((entry) => {
          const product = getProduct(entry.productId);
          if (!product) return null;
          const checked = isTaken(entry.id);
          return (
            <SwipeDeleteRow
              key={entry.id}
              open={swipeId === entry.id}
              onOpenChange={(next) => setSwipeId(next ? entry.id : null)}
              onDelete={() => {
                removeEntry(entry.id);
                setSwipeId(null);
              }}
            >
              {({ closeIfOpen }) => (
                <>
                  <button
                    type="button"
                    className="slot-row-main"
                    onClick={() => {
                      if (closeIfOpen()) return;
                      setOverlay(null);
                      navigate(`/p/${product.id}`);
                    }}
                  >
                    <ProductArt product={product} variant="mini" />
                    <span>
                      <strong>{product.name}</strong>
                      <small>{formatServings(entry.servings)}회</small>
                      {(() => {
                        const timing = recommendTiming(product);
                        return timing.slot !== entry.slot ? (
                          <em className="timing-rec muted-rec">참고 · {timing.label}</em>
                        ) : null;
                      })()}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={checked ? 'check-mark on' : 'check-mark'}
                    aria-pressed={checked}
                    aria-label={`${product.name} 체크`}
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
    </div>
  );
}

function askNotify() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
  return Notification.requestPermission().catch(() => undefined);
}

function roundStep(value: number) {
  return Math.round(value * 2) / 2;
}

export function weekDays(selected: Date) {
  const start = startOfWeek(selected);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}
