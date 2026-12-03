import { NUTRIENT_MAP } from '../data/nutrients';
import { formatNum } from '../lib/format';
import type { NutrientKey, Product } from '../types';

const OPEN_BLOCKS: { key: 'intake' | 'functionText' | 'caution'; title: string }[] = [
  { key: 'intake', title: '섭취방법' },
  { key: 'functionText', title: '기능성' },
  { key: 'caution', title: '섭취 시 주의사항' },
];

const FOLDED_BLOCKS: { key: 'standard' | 'appearance' | 'storage' | 'shelfLife'; title: string }[] = [
  { key: 'standard', title: '기준 및 규격' },
  { key: 'appearance', title: '성상' },
  { key: 'storage', title: '보관방법' },
  { key: 'shelfLife', title: '소비기한' },
];

export function formatRegistered(value: string) {
  if (/^\d{8}$/.test(value)) return `${value.slice(0, 4)}.${value.slice(4, 6)}.${value.slice(6)}`;
  return value;
}

export function FilingSections({
  product,
  preview = false,
  showNutrients = true,
}: {
  product: Product;
  preview?: boolean;
  showNutrients?: boolean;
}) {
  const filing = product.filing;
  if (!filing) return null;

  const nutrients = (Object.entries(product.nutrients) as [NutrientKey, number][]).sort(([a], [b]) => {
    if (a === 'probiotics') return -1;
    if (b === 'probiotics') return 1;
    return 0;
  });

  return (
    <div className={preview ? 'filing-preview' : 'filing-preview detail-filing'}>
      <div className="filing-facts">
        <div className="meta-row">
          <span>신고번호 {filing.reportNo}</span>
          {filing.registeredAt && <span>등록 {formatRegistered(filing.registeredAt)}</span>}
        </div>
      </div>
      {showNutrients && (
        <section className="filing-block filing-nutrients">
          <h3>영양성분</h3>
          {nutrients.length === 0 ? (
            <p className="muted">신고 문장에서 함량을 특정하지 못했어요. 기준 및 규격을 확인해 주세요.</p>
          ) : (
            <div className="detail-nutrient-list">
              {nutrients.map(([key, value]) => {
                const meta = NUTRIENT_MAP[key];
                return (
                  <div key={key} className="nutrient-row">
                    <span>{meta.name}</span>
                    <strong>
                      {formatNum(value)}
                      {meta.unit}
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
      {OPEN_BLOCKS.map((block) => {
        const text = filing[block.key];
        if (!text) return null;
        return (
          <section key={block.key} className={block.key === 'caution' ? 'filing-block caution' : 'filing-block'}>
            <h3>{block.title}</h3>
            <p>{text}</p>
          </section>
        );
      })}
      {FOLDED_BLOCKS.map((block) => {
        const text = filing[block.key];
        if (!text) return null;
        return (
          <details key={block.key} className="filing-fold">
            <summary>{block.title}</summary>
            <p>{text}</p>
          </details>
        );
      })}
    </div>
  );
}
