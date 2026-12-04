import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BackButton } from '../components/BackButton';
import { FilingSections } from '../components/FilingSections';
import { IconSearch } from '../components/Icons';
import { ProductArt } from '../components/ProductArt';
import { previewAddConflicts } from '../lib/analyze';
import { HF_KEY, mapOfficial, type OfficialResponse, type OfficialRow } from '../lib/official';
import { recommendTiming } from '../lib/timing';
import { useApp } from '../state/AppState';
import { isSlot, slotLabel, type Product, type Slot } from '../types';
import { EmphasizedText } from '../components/EmphasizedText';

export function SearchPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const paramQuery = params.get('q') ?? '';
  const slotQuery = params.get('slot');
  const preset: Slot | null = isSlot(slotQuery) ? slotQuery : null;
  const { entryByProduct, entries, products, profile, setOverlay } = useApp();
  const [query, setQuery] = useState(paramQuery);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rows, setRows] = useState<OfficialRow[]>([]);
  const [total, setTotal] = useState(0);
  const [officialState, setOfficialState] = useState<'idle' | 'loading' | 'more' | 'key' | 'error' | 'done'>('idle');
  const [officialMessage, setOfficialMessage] = useState('');
  const [keyDraft, setKeyDraft] = useState(() => localStorage.getItem(HF_KEY) ?? '');
  const [keyVersion, setKeyVersion] = useState(0);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const loadLockRef = useRef(false);

  useEffect(() => {
    setQuery(paramQuery);
    setPage(1);
  }, [paramQuery]);

  const official = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/\s+/g, '');
    const list = rows.map((row) => mapOfficial(row)).filter((product): product is Product => Boolean(product));
    if (!q) return list;
    const scoreOf = (name: string) => {
      const n = name.toLowerCase().replace(/\s+/g, '');
      if (n === q) return 0;
      if (n.startsWith(q)) return 1;
      if (n.includes(q)) return 2;
      // 검색어가 제품명 앞쪽에 가까울수록 우선
      const at = n.indexOf(q);
      return at < 0 ? 50 : 3 + Math.min(20, Math.floor(at / 4));
    };
    return [...list].sort((a, b) => scoreOf(a.name) - scoreOf(b.name) || a.name.localeCompare(b.name, 'ko'));
  }, [rows, query]);
  const selected = official.find((product) => product.id === selectedId) ?? null;
  const selectedConflicts = useMemo(() => {
    if (!selected) return [];
    if (entries.some((entry) => entry.productId === selected.id)) return [];
    const slot = preset ?? recommendTiming(selected).slot;
    return previewAddConflicts(selected, entries, products, [slot], 1, profile.sex);
  }, [selected, preset, entries, products, profile.sex]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRows([]);
      setTotal(0);
      setOfficialState('idle');
      setOfficialMessage('');
      return;
    }
    const requestedPage = page;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setOfficialState(requestedPage === 1 ? 'loading' : 'more');
      try {
        const key = localStorage.getItem(HF_KEY) ?? '';
        const response = await fetch(`/api/hf?q=${encodeURIComponent(q)}&page=${requestedPage}`, {
          signal: controller.signal,
          headers: key ? { 'X-Foodsafety-Key': key } : {},
        });
        const body = (await response.json()) as OfficialResponse;
        if (controller.signal.aborted) return;
        if (body.reason === 'key') {
          setRows([]);
          setOfficialState('key');
          setOfficialMessage(body.message || '공공데이터포털 인증키가 필요해요.');
          return;
        }
        if (!body.ok) {
          if (requestedPage === 1) setRows([]);
          setOfficialState('error');
          setOfficialMessage(body.message || '신고 정보를 가져오지 못했어요.');
          return;
        }
        const next = body.rows ?? [];
        setRows((current) => (requestedPage === 1 ? next : [...current, ...next]));
        setTotal(body.total ?? next.length);
        setOfficialState('done');
        setOfficialMessage('');
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setOfficialState('error');
        setOfficialMessage('신고 정보를 가져오지 못했어요.');
      }
    }, requestedPage === 1 ? 400 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, page, keyVersion]);

  const pick = (product: Product) => {
    setSelectedId(product.id);
    window.setTimeout(() => {
      document.getElementById('picked-supplement')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  };

  const addSelected = () => {
    if (!selected) return;
    setOverlay({
      type: 'add-time',
      product: selected,
      slot: preset ?? recommendTiming(selected).slot,
    });
  };

  const saveKey = () => {
    const next = keyDraft.trim();
    if (next) localStorage.setItem(HF_KEY, next);
    else localStorage.removeItem(HF_KEY);
    setPage(1);
    setKeyVersion((value) => value + 1);
  };

  const onQuery = (value: string) => {
    setQuery(value);
    setPage(1);
    setSelectedId(null);
  };

  const hasMore = official.length > 0 && official.length < total;
  const canLoadMore = hasMore && officialState === 'done';

  useEffect(() => {
    if (officialState === 'done') loadLockRef.current = false;
  }, [officialState]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !canLoadMore) return;
    const root = target.closest('.scroll');
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (loadLockRef.current) return;
        loadLockRef.current = true;
        setPage((current) => current + 1);
      },
      { root: root instanceof Element ? root : null, rootMargin: '120px 0px', threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [canLoadMore, official.length, page]);

  return (
    <div className="page">
      <header className="topbar">
        <BackButton />
        <h1>영양제 검색</h1>
        <button type="button" className="text-btn" onClick={() => navigate('/custom')}>
          직접 등록
        </button>
      </header>
      <label className="searchbar">
        <IconSearch />
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="제품명으로 검색"
          aria-label="영양제 검색"
        />
      </label>
      {preset && <p className="muted">추가하면 {slotLabel(preset)} 시간이 미리 선택돼요.</p>}

      {query.trim().length < 2 && (
        <section className="search-guide">
          <strong>제품명을 검색해 주세요</strong>
          <p>식약처 신고 제품에서 찾아드려요.</p>
        </section>
      )}

      {query.trim().length >= 2 && (
        <section className="official-block">
          {officialState === 'loading' && (
            <div className="search-load-more">
              <span className="search-spinner" aria-label="불러오는 중" />
            </div>
          )}
          {officialState === 'error' && <p className="muted">{officialMessage}</p>}
          {officialState === 'key' && (
            <div className="key-box">
              <p>{officialMessage} 공공데이터포털에서 발급된 건강기능식품 인증키를 넣어 주세요.</p>
              <label className="field">
                <span>인증키</span>
                <input
                  type="password"
                  value={keyDraft}
                  autoComplete="off"
                  onChange={(event) => setKeyDraft(event.target.value)}
                  placeholder="공공데이터포털 인증키"
                />
              </label>
              <button type="button" className="btn primary" onClick={saveKey}>
                키 저장 후 다시 검색
              </button>
            </div>
          )}
          {officialState === 'done' && official.length === 0 && <p className="muted">이 이름과 맞는 신고 제품이 없어요.</p>}
          {official.length > 0 && (
            <>
              <p className="muted">신고 {total.toLocaleString('ko-KR')}건 중 {official.length}건. 제품을 누르면 아래에 상세가 열려요.</p>
              {selected && (
                <div id="picked-supplement" className="picked">
                  <div className="picked-bar">
                    <ProductArt product={selected} />
                    <div className="picked-main">
                      <h2>{selected.name}</h2>
                      <p>{selected.brand}</p>
                      <em className="timing-rec">{recommendTiming(selected).label}</em>
                    </div>
                    <button
                      type="button"
                      className="text-btn picked-add"
                      aria-label={entryByProduct(selected.id) ? '시간 추가' : '추가'}
                      onClick={addSelected}
                    >
                      +
                    </button>
                  </div>
                  {selectedConflicts.length > 0 && (
                    <div className="pair-warn" role="status">
                      <strong>지금 조합과 겹칠 수 있어요</strong>
                      {selectedConflicts.map((item) => (
                        <p key={`${item.id}-${item.sameSlot}`}>
                          <EmphasizedText text={`${item.title} · ${item.detail}`} names={item.names} />
                        </p>
                      ))}
                    </div>
                  )}
                  <FilingSections product={selected} preview />
                </div>
              )}
              <div className="list-card">
                {official.map((product) => {
                  const owned = Boolean(entryByProduct(product.id));
                  const active = product.id === selected?.id;
                  const timing = recommendTiming(product);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      className={active ? 'row-main result selected' : 'row-main result'}
                      aria-pressed={active}
                      onClick={() => pick(product)}
                    >
                      <ProductArt product={product} />
                      <span>
                        <strong>{product.name}</strong>
                        <small>{product.brand}</small>
                        <em className="timing-rec">{timing.label}</em>
                      </span>
                      {owned && <em className="badge">먹는 중</em>}
                    </button>
                  );
                })}
              </div>
              {(hasMore || officialState === 'more') && (
                <div
                  ref={loadMoreRef}
                  className="search-load-more"
                  aria-live="polite"
                  aria-busy={officialState === 'more'}
                >
                  {officialState === 'more' ? (
                    <span className="search-spinner" aria-label="불러오는 중" />
                  ) : (
                    <span className="sr-only">아래로 내리면 이어서 불러와요</span>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

