import type { NutrientKey, Product, Slot } from '../types';
import { slotLabel } from '../types';

export interface TimingAdvice {
  slot: Slot;
  /** 예: 아침 권장 */
  label: string;
  tip: string;
}

const NUTRIENT_TIMING: Partial<Record<NutrientKey, { slot: Slot; tip: string; weight: number }>> = {
  vitaminD: { slot: 'morning', tip: '지용성이라 아침·점심 식사와 함께', weight: 3 },
  vitaminA: { slot: 'morning', tip: '식사와 함께 아침이 무난해요', weight: 2 },
  vitaminE: { slot: 'morning', tip: '지용성이라 식사와 함께', weight: 2 },
  vitaminK: { slot: 'morning', tip: '식사와 함께 챙기기 좋아요', weight: 2 },
  omega3: { slot: 'morning', tip: '식후에 먹으면 속이 편한 편이에요', weight: 4 },
  coq10: { slot: 'morning', tip: '지용성이라 아침 식사와 함께', weight: 3 },
  lutein: { slot: 'morning', tip: '식사와 함께 아침·점심이 좋아요', weight: 3 },
  vitaminC: { slot: 'morning', tip: '아침에 챙기면 하루 리듬에 맞춰요', weight: 2 },
  vitaminB6: { slot: 'morning', tip: '활동 시간에 맞춘 아침 복용이 흔해요', weight: 3 },
  vitaminB12: { slot: 'morning', tip: '아침에 챙기는 편이 좋아요', weight: 3 },
  folate: { slot: 'morning', tip: '아침 식사와 함께', weight: 2 },
  biotin: { slot: 'morning', tip: '아침에 챙기기 좋아요', weight: 1 },
  iron: { slot: 'morning', tip: '공복·아침이 흡수에 유리한 편이에요', weight: 5 },
  calcium: { slot: 'dinner', tip: '저녁 식사와 나누어 챙기는 경우가 많아요', weight: 3 },
  magnesium: { slot: 'bedtime', tip: '자기 전에 먹으면 이완에 맞춰요', weight: 5 },
  zinc: { slot: 'dinner', tip: '저녁·식간이 무난해요', weight: 3 },
  probiotics: { slot: 'morning', tip: '공복 아침이나 자기 전이 흔해요', weight: 4 },
};

const CATEGORY_TIMING: Partial<Record<Product['category'], { slot: Slot; tip: string }>> = {
  오메가: { slot: 'morning', tip: '식후에 먹으면 비린내가 덜한 편이에요' },
  눈: { slot: 'morning', tip: '식사와 함께 아침·점심이 좋아요' },
  홍삼: { slot: 'morning', tip: '아침에 챙기는 경우가 많아요' },
  장: { slot: 'morning', tip: '공복 아침이나 자기 전이 흔해요' },
  간: { slot: 'dinner', tip: '저녁 식후가 무난한 편이에요' },
  비타민: { slot: 'morning', tip: '아침 식사와 함께 챙기기 좋아요' },
  미네랄: { slot: 'dinner', tip: '성분에 따라 저녁이 편한 경우가 많아요' },
  종합: { slot: 'morning', tip: '종합은 아침 식사와 함께가 흔해요' },
};

function parseIntakeText(text: string): TimingAdvice | null {
  const raw = text.replace(/\s+/g, ' ').trim();
  if (!raw) return null;

  if (/자기\s*전|취침|잠들|취침\s*전|자기전/.test(raw)) {
    return { slot: 'bedtime', label: '자기 전 권장', tip: '신고·안내 문구 기준이에요' };
  }
  if (/저녁|석식|저녁\s*식/.test(raw)) {
    return { slot: 'dinner', label: '저녁 권장', tip: '신고·안내 문구 기준이에요' };
  }
  if (/점심|중식|낮\s*시|오후/.test(raw) && !/아침/.test(raw)) {
    return { slot: 'lunch', label: '점심 권장', tip: '신고·안내 문구 기준이에요' };
  }
  if (/아침|기상|오전|기상\s*후/.test(raw)) {
    return { slot: 'morning', label: '아침 권장', tip: '신고·안내 문구 기준이에요' };
  }
  if (/식전/.test(raw)) {
    return { slot: 'morning', label: '아침 권장', tip: '식전 안내에 맞춰 아침이 무난해요' };
  }
  if (/식후|식사\s*와|식사\s*중|식사\s*시/.test(raw)) {
    return { slot: 'morning', label: '아침 권장', tip: '식사와 함께라면 아침·점심이 편해요' };
  }
  return null;
}

function fromNutrients(product: Product): TimingAdvice | null {
  let best: { slot: Slot; tip: string; score: number } | null = null;
  for (const [key, amount] of Object.entries(product.nutrients) as [NutrientKey, number][]) {
    if (!amount || amount <= 0) continue;
    const rule = NUTRIENT_TIMING[key];
    if (!rule) continue;
    const score = rule.weight * Math.log10(amount + 10);
    if (!best || score > best.score) best = { slot: rule.slot, tip: rule.tip, score };
  }
  if (!best) return null;
  return {
    slot: best.slot,
    label: `${slotLabel(best.slot)} 권장`,
    tip: best.tip,
  };
}

/** 제품 성·안내문 기준으로 언제 먹으면 좋은지 추천합니다. */
export function recommendTiming(product: Product): TimingAdvice {
  const fromText = parseIntakeText([product.howTo, product.filing?.intake, product.description, product.summary].filter(Boolean).join(' '));
  if (fromText) return fromText;

  const fromNutrient = fromNutrients(product);
  if (fromNutrient) return fromNutrient;

  const fromCategory = CATEGORY_TIMING[product.category];
  if (fromCategory) {
    return {
      slot: fromCategory.slot,
      label: `${slotLabel(fromCategory.slot)} 권장`,
      tip: fromCategory.tip,
    };
  }

  return {
    slot: 'morning',
    label: '아침 권장',
    tip: '특별한 안내가 없으면 아침 식사가 무난해요',
  };
}
