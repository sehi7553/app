import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconBack, IconPlus } from '../components/Icons';
import { NUTRIENTS } from '../data/nutrients';
import { uid } from '../lib/dates';
import { cleanProductName } from '../lib/official';
import { useApp } from '../state/AppState';
import { CATEGORIES, SLOTS, type Category, type NutrientKey, type Product, type Slot } from '../types';

interface Row {
  key: NutrientKey | '';
  amount: string;
}

export function CustomPage() {
  const navigate = useNavigate();
  const { addCustom, showToast } = useApp();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('비타민');
  const [slot, setSlot] = useState<Slot>('morning');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<Row[]>([{ key: 'vitaminD', amount: '' }]);

  const submit = () => {
    const trimmed = cleanProductName(name);
    if (trimmed.length < 2) {
      showToast('제품 이름을 두 글자 이상 적어 주세요');
      return;
    }
    const nutrients: Product['nutrients'] = {};
    for (const row of rows) {
      if (!row.key) continue;
      const amount = Number(row.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) continue;
      nutrients[row.key] = amount;
    }
    const product: Product = {
      id: uid('custom'),
      name: trimmed,
      brand: '직접 등록',
      category,
      summary: note.trim() || '직접 등록한 영양제',
      description: note.trim() || '직접 입력한 제품이에요. 적은 함량만 분석에 반영돼요.',
      servingLabel: '1회',
      nutrients,
      aliases: [trimmed],
      howTo: SLOTS.find((item) => item.id === slot)?.hint ?? '선택한 시간',
      custom: true,
    };
    addCustom(product, slot, 1);
    showToast('영양제를 등록했어요');
    navigate(`/p/${product.id}`);
  };

  return (
    <div className="page">
      <header className="topbar">
        <button type="button" className="back" onClick={() => navigate(-1)} aria-label="뒤로가기">
          <IconBack />
        </button>
        <h1>직접 등록</h1>
        <span className="spacer" />
      </header>
      <label className="field">
        <span>제품 이름</span>
        <input value={name} maxLength={30} onChange={(event) => setName(event.target.value)} placeholder="예: 우리집 비타민D" />
      </label>
      <p className="section-label">분류</p>
      <div className="chips">
        {CATEGORIES.map((item) => (
          <button key={item} type="button" className={category === item ? 'chip on' : 'chip'} onClick={() => setCategory(item)}>
            {item}
          </button>
        ))}
      </div>
      <p className="section-label">언제 먹나요</p>
      <div className="seg">
        {SLOTS.map((item) => (
          <button key={item.id} type="button" className={slot === item.id ? 'on' : ''} onClick={() => setSlot(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="section-label-row">
        <p className="section-label">1회 함량</p>
        {rows.length < 4 && (
          <button
            type="button"
            className="section-add"
            aria-label="성분 추가"
            onClick={() => setRows((current) => [...current, { key: '', amount: '' }])}
          >
            <IconPlus />
          </button>
        )}
      </div>
      {rows.map((row, index) => (
        <div key={`${row.key}-${index}`} className="nutrient-edit">
          <select
            value={row.key}
            onChange={(event) =>
              setRows((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, key: event.target.value as NutrientKey } : item)))
            }
          >
            <option value="">성분 선택</option>
            {NUTRIENTS.map((nutrient) => (
              <option key={nutrient.key} value={nutrient.key}>
                {nutrient.key === 'probiotics' ? '프로바이오틱스 (억 CFU)' : `${nutrient.name} (${nutrient.unit})`}
              </option>
            ))}
          </select>
          <input
            inputMode="decimal"
            value={row.amount}
            placeholder="함량"
            onChange={(event) =>
              setRows((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, amount: event.target.value } : item)))
            }
          />
        </div>
      ))}
      <label className="field">
        <span>메모</span>
        <textarea value={note} maxLength={120} onChange={(event) => setNote(event.target.value)} placeholder="브랜드, 주의할 점" />
      </label>
      <p className="muted">함량을 비워 두면 체크와 상담 목록에만 들어가고, 부족·과다 계산에는 빠져요.</p>
      <button type="button" className="btn primary" onClick={submit}>
        영양제 등록하기
      </button>
    </div>
  );
}
