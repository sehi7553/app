import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BackButton } from '../components/BackButton';
import { IconSearch } from '../components/Icons';
import { ProductArt } from '../components/ProductArt';
import { NUTRIENTS } from '../data/nutrients';
import { formatNum } from '../lib/format';
import { HF_KEY, mapOfficial, type OfficialResponse, type OfficialRow } from '../lib/official';
import { useApp } from '../state/AppState';
import type { NutrientKey, Product } from '../types';

export function ComparePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetA = params.get('a');
  const { getProduct } = useApp();

  const [left, setLeft] = useState<Product | null>(null);
  const [right, setRight] = useState<Product | null>(null);
  const [activeSlot, setActiveSlot] = useState<'left' | 'right'>('left');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<OfficialRow[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'key' | 'error' | 'done'>('idle');
  const [searchMessage, setSearchMessage] = useState('');

  useEffect(() => {
    if (!presetA) return;
    const product = getProduct(presetA);
    if (!product) return;
    setLeft(product);
    setActiveSlot('right');
  }, [presetA, getProduct]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRows([]);
      setSearchState('idle');
      setSearchMessage('');
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchState('loading');
      try {
        const key = localStorage.getItem(HF_KEY) ?? '';
        const response = await fetch(`/api/hf?q=${encodeURIComponent(q)}&page=1`, {
          signal: controller.signal,
          headers: key ? { 'X-Foodsafety-Key': key } : {},
        });
        const body = (await response.json()) as OfficialResponse;
        if (controller.signal.aborted) return;
        if (body.reason === 'key') {
          setRows([]);
          setSearchState('key');
          setSearchMessage(body.message || '공공데이터포털 인증키가 필요해요.');
          return;
        }
        if (!body.ok) {
          setRows([]);
          setSearchState('error');
          setSearchMessage(body.message || '신고 정보를 가져오지 못했어요.');
          return;
        }
        setRows(body.rows ?? []);
        setSearchState('done');
        setSearchMessage('');
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setSearchState('error');
        setSearchMessage('신고 정보를 가져오지 못했어요.');
      }
    }, 400);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const results = useMemo(
    () => rows.map((row) => mapOfficial(row)).filter((product): product is Product => Boolean(product)),
    [rows],
  );

  const rowsTable = useMemo(() => {
    if (!left && !right) return [];
    return NUTRIENTS.map((meta) => {
      const a = amountOf(left, meta.key);
      const b = amountOf(right, meta.key);
      if (a == null && b == null) return null;
      return { key: meta.key, name: meta.name, unit: meta.unit, a, b };
    }).filter((row): row is NonNullable<typeof row> => Boolean(row));
  }, [left, right]);

  const pick = (product: Product) => {
    if (left?.id === product.id || right?.id === product.id) return;
    if (activeSlot === 'left' || !left) {
      setLeft(product);
      setActiveSlot(right ? 'left' : 'right');
    } else {
      setRight(product);
      setActiveSlot('left');
    }
    setQuery('');
    setRows([]);
    setSearchState('idle');
  };

  const clearSlot = (side: 'left' | 'right') => {
    if (side === 'left') setLeft(null);
    else setRight(null);
    setActiveSlot(side);
  };

  return (
    <div className="page">
      <header className="topbar">
        <BackButton />
        <div className="titles">
          <h1>제품 비교</h1>
          <p className="muted">검색해서 최대 2개를 골라요.</p>
        </div>
        <span className="spacer" />
      </header>

      <div className="report-links">
        <button type="button" className="chip" onClick={() => navigate('/evaluate')}>
          건강 리포트
        </button>
        <button type="button" className="chip" onClick={() => navigate('/analyze')}>
          영양 분석
        </button>
        <button type="button" className="chip on" onClick={() => navigate('/compare')}>
          제품 비교
        </button>
      </div>

      <section className="compare-slots">
        <CompareSlot
          label="제품 A"
          product={left}
          active={activeSlot === 'left'}
          onSelect={() => setActiveSlot('left')}
          onClear={() => clearSlot('left')}
        />
        <CompareSlot
          label="제품 B"
          product={right}
          active={activeSlot === 'right'}
          onSelect={() => setActiveSlot('right')}
          onClear={() => clearSlot('right')}
        />
      </section>

      <label className="searchbar">
        <IconSearch />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={activeSlot === 'left' ? '제품 A 검색' : '제품 B 검색'}
          aria-label="비교할 영양제 검색"
        />
      </label>

      {query.trim().length > 0 && query.trim().length < 2 && <p className="muted">제품명 2글자 이상 입력해 주세요.</p>}
      {searchState === 'loading' && <div className="search-load-more"><span className="search-spinner" aria-label="불러오는 중" /></div>}
      {searchState === 'error' && <p className="muted">{searchMessage}</p>}
      {searchState === 'key' && <p className="muted">{searchMessage} 마이·검색에서 인증키를 저장해 주세요.</p>}
      {searchState === 'done' && results.length === 0 && <p className="muted">이 이름과 맞는 신고 제품이 없어요.</p>}

      {results.length > 0 && (
        <div className="list-card compare-results">
          {results.map((product) => {
            const taken = left?.id === product.id || right?.id === product.id;
            return (
              <button
                key={product.id}
                type="button"
                className={taken ? 'row-main result selected' : 'row-main result'}
                disabled={taken}
                onClick={() => pick(product)}
              >
                <ProductArt product={product} />
                <span>
                  <strong>{product.name}</strong>
                  <small>{product.brand}</small>
                </span>
                {taken && <em className="badge">선택됨</em>}
              </button>
            );
          })}
        </div>
      )}

      {left && right ? (
        <section className="compare-table card">
          <div className="compare-head">
            <span />
            <strong className="compare-col-title">A</strong>
            <strong className="compare-col-title">B</strong>
          </div>
          {rowsTable.length === 0 ? (
            <p className="muted">두 제품 모두 함량 정보가 없어요.</p>
          ) : (
            rowsTable.map((row) => (
              <div key={row.key} className="compare-row">
                <span>{row.name}</span>
                <strong className={cellClass(row.a, row.b, 'a')}>
                  {row.a == null ? '—' : `${formatNum(row.a)}${row.unit}`}
                </strong>
                <strong className={cellClass(row.a, row.b, 'b')}>
                  {row.b == null ? '—' : `${formatNum(row.b)}${row.unit}`}
                </strong>
              </div>
            ))
          )}
        </section>
      ) : (
        <p className="muted compare-hint">
          {!left && !right ? '검색해서 비교할 제품 2개를 골라 주세요.' : '하나 더 고르면 성분표를 보여 줄게요.'}
        </p>
      )}
    </div>
  );
}

function CompareSlot({
  label,
  product,
  active,
  onSelect,
  onClear,
}: {
  label: string;
  product: Product | null;
  active: boolean;
  onSelect: () => void;
  onClear: () => void;
}) {
  if (!product) {
    return (
      <button type="button" className={active ? 'compare-slot empty on' : 'compare-slot empty'} onClick={onSelect}>
        <strong>{label}</strong>
        <small>검색해서 넣기</small>
      </button>
    );
  }
  return (
    <div className={active ? 'compare-slot on' : 'compare-slot'}>
      <button type="button" className="compare-slot-main" onClick={onSelect}>
        <ProductArt product={product} variant="mini" />
        <span>
          <strong>{product.name}</strong>
          <small>{label} · 1회</small>
        </span>
      </button>
      <button type="button" className="text-btn" onClick={onClear}>
        빼기
      </button>
    </div>
  );
}

function amountOf(product: Product | null | undefined, key: NutrientKey) {
  if (!product) return null;
  const base = product.nutrients[key];
  if (base == null) return null;
  return Math.round(base * 10) / 10;
}

function cellClass(a: number | null, b: number | null, side: 'a' | 'b') {
  if (a == null || b == null) return undefined;
  if (a === b) return undefined;
  const higher = a > b ? 'a' : 'b';
  return side === higher ? 'compare-higher' : undefined;
}
