import { NUTRIENTS, targetOf } from '../data/nutrients';
import type { Entry, NutrientKey, Product, Sex, Slot } from '../types';
import { slotLabel } from '../types';

export interface NutrientStatus {
  key: NutrientKey;
  name: string;
  unit: string;
  amount: number;
  target: number;
  ul: number | null;
  highAt: number;
  level: 'low' | 'ok' | 'high' | 'info';
  blurb: string;
  sources: { productId: string; name: string; amount: number }[];
}

export interface ComboFinding {
  id: string;
  severity: 'separate' | 'caution';
  title: string;
  detail: string;
  short: string;
  sameSlot: boolean;
  names: string[];
  productIds: string[];
}

export interface Suggestion {
  text: string;
  query?: string;
}

export interface SynergyTip {
  title: string;
  detail: string;
  /** active: 이미 둘 다 있음 / suggest: 추가하면 도움이 됨 */
  kind: 'active' | 'suggest';
  query?: string;
}

export interface Report {
  nutrients: NutrientStatus[];
  low: NutrientStatus[];
  ok: NutrientStatus[];
  high: NutrientStatus[];
  info: NutrientStatus[];
  combos: ComboFinding[];
  synergies: SynergyTip[];
  suggestions: Suggestion[];
  score: number | null;
  grade: string;
  unlinked: number;
}

interface Resolved {
  entry: Entry;
  product: Product;
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function namesOf(items: Resolved[]) {
  return items.map((item) => item.product.name);
}

function slotsOf(items: Resolved[]) {
  return new Set(items.map((item) => item.entry.slot));
}

function sharesSlot(a: Resolved[], b: Resolved[]) {
  const slots = slotsOf(a);
  return [...slotsOf(b)].some((slot) => slots.has(slot));
}

function joinNames(items: Resolved[]) {
  const names = [...new Set(namesOf(items))];
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')}하고 ${names[names.length - 1]}`;
}

export function gradeOf(score: number | null) {
  if (score == null) return '등록하면 점수가 나와요';
  if (score >= 90) return '균형이 좋아요';
  if (score >= 75) return '잘 짜여 있어요';
  if (score >= 60) return '조금 손보면 더 좋아져요';
  return '겹침과 빈칸부터 정리해 봐요';
}

export function analyze(entries: Entry[], products: Product[], sex: Sex | null): Omit<Report, 'suggestions' | 'grade'> & { grade: string } {
  const byId = new Map(products.map((product) => [product.id, product]));
  const resolved: Resolved[] = [];
  for (const entry of entries) {
    const product = byId.get(entry.productId);
    if (product) resolved.push({ entry, product });
  }

  const unlinked = entries.length - resolved.length;
  if (resolved.length === 0) {
    return {
      nutrients: [],
      low: [],
      ok: [],
      high: [],
      info: [],
      combos: [],
      synergies: [],
      score: null,
      grade: gradeOf(null),
      unlinked,
    };
  }

  const totals = new Map<NutrientKey, number>();
  const sources = new Map<NutrientKey, NutrientStatus['sources']>();

  for (const { entry, product } of resolved) {
    for (const [key, raw] of Object.entries(product.nutrients) as [NutrientKey, number][]) {
      const amount = raw * entry.servings;
      totals.set(key, (totals.get(key) ?? 0) + amount);
      const list = sources.get(key) ?? [];
      list.push({ productId: product.id, name: product.name, amount: round1(amount) });
      sources.set(key, list);
    }
  }

  const nutrients: NutrientStatus[] = [];
  for (const meta of NUTRIENTS) {
    const amount = round1(totals.get(meta.key) ?? 0);
    const target = targetOf(meta, sex);
    const overUl = meta.ul != null && amount > meta.ul;
    const overRef = amount >= meta.highAt;
    let level: NutrientStatus['level'] | 'skip' = 'skip';
    if (overUl || overRef) level = 'high';
    else if (!meta.watch) level = amount > 0 ? 'info' : 'skip';
    else if (amount + 1e-6 < target) level = 'low';
    else level = 'ok';
    if (level === 'skip') continue;
    nutrients.push({
      key: meta.key,
      name: meta.name,
      unit: meta.unit,
      amount,
      target,
      ul: meta.ul,
      highAt: meta.highAt,
      level,
      blurb: meta.blurb,
      sources: sources.get(meta.key) ?? [],
    });
  }

  const low = nutrients.filter((item) => item.level === 'low');
  const ok = nutrients.filter((item) => item.level === 'ok');
  const high = nutrients.filter((item) => item.level === 'high');
  const info = nutrients.filter((item) => item.level === 'info');

  const amountOf = (key: NutrientKey) => totals.get(key) ?? 0;
  const find = (pred: (item: Resolved) => boolean) => resolved.filter(pred);
  const ironItems = find((item) => (item.product.nutrients.iron ?? 0) * item.entry.servings >= 5);
  const calciumItems = find((item) => (item.product.nutrients.calcium ?? 0) * item.entry.servings >= 200);
  const zincItems = find((item) => (item.product.nutrients.zinc ?? 0) * item.entry.servings >= 8);
  const combos: ComboFinding[] = [];

  const pushPair = (
    id: string,
    left: Resolved[],
    right: Resolved[],
    title: string,
    together: string,
    apart: string,
  ) => {
    if (left.length === 0 || right.length === 0) return;
    const overlapIds = new Set(left.map((item) => item.product.id));
    const distinct = right.some((item) => !overlapIds.has(item.product.id)) || left.some((item) => !right.some((r) => r.product.id === item.product.id));
    if (!distinct && new Set([...left, ...right].map((item) => item.product.id)).size < 2) {
      const single = left[0]?.product;
      const hasBoth = single && predBoth(single, id);
      if (!hasBoth) return;
    }
    const same = sharesSlot(left, right);
    const productIds = [...new Set([...left, ...right].map((item) => item.product.id))];
    const names = [...new Set([...left, ...right].map((item) => item.product.name))];
    combos.push({
      id,
      severity: 'separate',
      title,
      detail: same ? together : apart,
      short: same ? '같은 시간대에 겹쳐 있어요' : '시간은 나뉘어 있어요. 2시간 간격을 유지해 보세요',
      sameSlot: same,
      names,
      productIds,
    });
  };

  pushPair(
    'iron-calcium',
    ironItems,
    calciumItems,
    '철분 + 칼슘',
    `${joinNames(ironItems)}하고 ${joinNames(calciumItems)}이 같은 시간대예요. 칼슘이 철분 흡수를 방해할 수 있으니 아침과 저녁처럼 나눠 보세요.`,
    `${joinNames(ironItems)}하고 ${joinNames(calciumItems)}은 먹는 시간이 다르게 등록돼 있어요. 실제로도 2시간 이상 간격을 두고 드세요.`,
  );
  pushPair(
    'iron-zinc',
    ironItems,
    zincItems,
    '철분 + 아연',
    `${joinNames(ironItems)}하고 ${joinNames(zincItems)}이 같은 시간대예요. 두 미네랄은 흡수를 두고 경쟁할 수 있어 시간을 나누는 편이 좋아요.`,
    `${joinNames(ironItems)}하고 ${joinNames(zincItems)}은 시간이 나뉘어 있어요. 그 간격을 2시간 이상으로 유지해 보세요.`,
  );
  pushPair(
    'calcium-zinc',
    calciumItems,
    zincItems,
    '칼슘 + 아연',
    `${joinNames(calciumItems)}하고 ${joinNames(zincItems)}이 같은 시간대예요. 고용량이라면 시간을 나눠 보세요.`,
    `${joinNames(calciumItems)}하고 ${joinNames(zincItems)}은 시간이 나뉘어 있어요. 간격을 유지하면 충분해요.`,
  );

  if (amountOf('vitaminE') >= 200 && amountOf('omega3') >= 800) {
    const related = find(
      (item) =>
        (item.product.nutrients.vitaminE ?? 0) * item.entry.servings >= 100 ||
        (item.product.nutrients.omega3 ?? 0) * item.entry.servings >= 300,
    );
    combos.push({
      id: 'e-omega',
      severity: 'caution',
      title: '고용량 비타민E + 오메가3',
      detail: '고용량 비타민E와 오메가3가 함께 있어요. 출혈 경향이 있거나 혈액 관련 약을 먹으면 전문가와 확인하세요.',
      short: '출혈 관련 약이 있으면 확인이 필요해요',
      sameSlot: false,
      names: [...new Set(namesOf(related))],
      productIds: [...new Set(related.map((item) => item.product.id))],
    });
  }

  if (amountOf('zinc') >= 25 && !resolved.some((item) => item.product.extraTags?.includes('copper'))) {
    combos.push({
      id: 'zinc-copper',
      severity: 'caution',
      title: '고용량 아연',
      detail: '아연이 25mg 이상인데 구리가 함께 있는 제품이 없어요. 오래 먹을 계획이면 구리 섭취도 함께 봐 주세요.',
      short: '구리가 같이 있는지 봐 주세요',
      sameSlot: false,
      names: [...new Set(namesOf(zincItems))],
      productIds: [...new Set(zincItems.map((item) => item.product.id))],
    });
  }

  const dSources = find((item) => (item.product.nutrients.vitaminD ?? 0) > 0);
  if (dSources.length >= 2 && amountOf('vitaminD') >= 50) {
    combos.push({
      id: 'vitamin-d-overlap',
      severity: 'caution',
      title: '비타민D가 여러 제품에 겹침',
      detail: `비타민D 합이 ${round1(amountOf('vitaminD'))}μg이에요. 상한 100μg 전인지, 제품이 서로 겹치는지 확인해 보세요.`,
      short: '비타민D 합을 확인해 보세요',
      sameSlot: slotsOf(dSources).size <= 1,
      names: [...new Set(namesOf(dSources))],
      productIds: [...new Set(dSources.map((item) => item.product.id))],
    });
  }

  const synergies: SynergyTip[] = [];
  if (amountOf('iron') >= 5 && amountOf('vitaminC') >= 200) {
    synergies.push({
      title: '철분 + 비타민C',
      detail: '비타민C가 철분 흡수를 돕는 쪽으로 알려져 있어요. 지금 조합에 둘 다 있어요.',
      kind: 'active',
    });
  } else if (amountOf('iron') >= 5 && amountOf('vitaminC') < 200) {
    synergies.push({
      title: '철분 + 비타민C',
      detail: '철분을 먹고 있어요. 비타민C를 추가하면 흡수에 도움이 되는 편이에요.',
      kind: 'suggest',
      query: '비타민C',
    });
  } else if (amountOf('vitaminC') >= 200 && amountOf('iron') < 5 && low.some((item) => item.key === 'iron')) {
    synergies.push({
      title: '철분 + 비타민C',
      detail: '비타민C는 있어요. 철분이 부족하면 함께 챙기는 조합을 검토해 보세요.',
      kind: 'suggest',
      query: '철분',
    });
  }

  if (amountOf('vitaminD') >= 10 && amountOf('calcium') >= 300) {
    synergies.push({
      title: '비타민D + 칼슘',
      detail: '비타민D와 칼슘을 함께 설계하는 경우가 많아요. 칼슘은 철분과 시간만 나누면 돼요.',
      kind: 'active',
    });
  } else if (amountOf('vitaminD') >= 10 && amountOf('calcium') < 300) {
    synergies.push({
      title: '비타민D + 칼슘',
      detail: '비타민D를 먹고 있어요. 칼슘을 추가하면 같이 설계하기 좋은 편이에요.',
      kind: 'suggest',
      query: '칼슘',
    });
  } else if (amountOf('calcium') >= 300 && amountOf('vitaminD') < 10) {
    synergies.push({
      title: '비타민D + 칼슘',
      detail: '칼슘을 먹고 있어요. 비타민D를 곁들이면 함께 설계하기 좋아요.',
      kind: 'suggest',
      query: '비타민D',
    });
  }

  let score = 100;
  if (low.some((item) => item.key === 'vitaminD')) score -= 12;
  const otherLow = low.filter((item) => item.key !== 'vitaminD').length;
  score -= Math.min(18, otherLow * 3);
  for (const combo of combos) {
    if (combo.severity === 'caution') score -= 4;
    else score -= combo.sameSlot ? 10 : 5;
  }
  score -= high.length * 15;
  score = Math.max(32, Math.min(98, score));

  return { nutrients, low, ok, high, info, combos, synergies, score, grade: gradeOf(score), unlinked };
}

function predBoth(product: Product, id: string) {
  if (id === 'iron-calcium') return (product.nutrients.iron ?? 0) >= 5 && (product.nutrients.calcium ?? 0) >= 200;
  if (id === 'iron-zinc') return (product.nutrients.iron ?? 0) >= 5 && (product.nutrients.zinc ?? 0) >= 8;
  if (id === 'calcium-zinc') return (product.nutrients.calcium ?? 0) >= 200 && (product.nutrients.zinc ?? 0) >= 8;
  return false;
}

const GAP_QUERY: Partial<Record<NutrientKey, { query: string; text: string }>> = {
  vitaminD: {
    query: '비타민D',
    text: '비타민D가 보충 참고치보다 적어요. 기름진 식사와 함께 단독 제품을 검토해 보세요.',
  },
  omega3: {
    query: '오메가3',
    text: '오메가3가 비어 있어요. 등푸른 생선 식사나 오메가3 제품을 비교해 보세요.',
  },
  magnesium: {
    query: '마그네슘',
    text: '마그네슘 보충이 거의 없어요. 저녁 쪽으로 나누면 다른 미네랄과 부딪힐 일이 적어요.',
  },
  iron: {
    query: '철분',
    text: '등록 제품만 보면 철분이 참고치보다 적어요. 식사로 충분한지 먼저 보고, 필요하면 단독 제품을 검토하세요.',
  },
  zinc: {
    query: '아연',
    text: '아연이 빠져 있어요. 굴, 고기, 콩으로 채우거나 아연 단독 제품을 검토해 보세요.',
  },
  calcium: {
    query: '칼슘',
    text: '칼슘 보충이 적어요. 유제품과 식사로 채우는 양이 충분하면 제품을 더하지 않아도 돼요.',
  },
  vitaminB12: {
    query: '비타민B12',
    text: '비타민B12가 없어요. 동물성 식품을 충분히 먹으면 괜찮고, 아니라면 B군 제품을 비교해 보세요.',
  },
  folate: {
    query: '엽산',
    text: '엽산이 참고치보다 적어요. 초록 채소와 종합비타민, 엽산 제품이 겹치지 않게 골라 보세요.',
  },
  vitaminC: {
    query: '비타민C',
    text: '비타민C가 제품 기준으로는 비어 있어요. 과일이나 야채로 채우는 것도 방법이에요.',
  },
};

export function buildReport(entries: Entry[], products: Product[], sex: Sex | null): Report {
  const base = analyze(entries, products, sex);
  if (entries.length === 0 || base.score == null) {
    return {
      ...base,
      suggestions: [
        {
          text:
            entries.length > 0
              ? '등록된 제품에서 함량을 찾지 못했어요. 검색에서 제품을 다시 추가하면 부족한 영양과 과다한 영양을 계산해요.'
              : '지금 먹는 영양제를 검색해 등록하면, 부족한 영양과 과다한 영양, 시간을 나눌 조합을 이 조합으로 계산해요.',
        },
      ],
    };
  }

  const suggestions: Suggestion[] = [];
  for (const item of base.high) {
    if (suggestions.length >= 3) break;
    const overUl = item.ul != null && item.amount > item.ul;
    suggestions.push({
      text: overUl
        ? `${item.name} 합이 상한 참고치 ${item.ul}${item.unit}보다 많아요. 겹치는 제품을 줄여 보세요.`
        : item.ul
          ? `${item.name} 합이 보충 참고치보다 많아 과다로 봤어요. 상한 ${item.ul}${item.unit}은 넘지 않았어요.`
          : `${item.name} 합이 보충 참고치보다 많아 과다로 봤어요.`,
    });
  }
  for (const combo of base.combos) {
    if (suggestions.length >= 3) break;
    suggestions.push({ text: combo.detail });
  }

  const iron = base.nutrients.find((item) => item.key === 'iron');
  const vitaminC = base.low.find((item) => item.key === 'vitaminC');
  if (suggestions.length < 3 && vitaminC && (iron?.amount ?? 0) >= 5) {
    suggestions.push({
      query: '비타민C',
      text: '철분을 먹고 있어서, 비타민C를 식사나 제품으로 곁들이면 흡수에 도움이 되는 편이에요.',
    });
  }

  const priority: NutrientKey[] = [
    'vitaminD',
    'omega3',
    'magnesium',
    'iron',
    'zinc',
    'calcium',
    'vitaminB12',
    'folate',
    'vitaminC',
  ];
  for (const key of priority) {
    if (suggestions.length >= 3) break;
    if (!base.low.some((item) => item.key === key)) continue;
    const gap = GAP_QUERY[key];
    if (!gap) continue;
    if (suggestions.some((item) => item.query === gap.query)) continue;
    suggestions.push({ query: gap.query, text: gap.text });
  }

  if (suggestions.length === 0) {
    suggestions.push({ text: '상한을 넘긴 항목과 시간을 꼭 나눠야 하는 조합이 두드러지지 않아요. 식사로 채우는 영양만 가끔 대조해 보세요.' });
  }

  return { ...base, suggestions: suggestions.slice(0, 3) };
}

export function slotPhrase(slot: Slot) {
  return slotLabel(slot);
}

/** 새 제품을 이 시간·횟수로 넣었을 때 새로 생기거나 심해지는 주의 조합 */
export function previewAddConflicts(
  candidate: Product,
  entries: Entry[],
  products: Product[],
  slots: Slot[],
  servings: number,
  sex: Sex | null,
): ComboFinding[] {
  if (slots.length === 0) return [];
  const catalog = products.some((item) => item.id === candidate.id) ? products : [...products, candidate];
  const others = entries.filter((entry) => entry.productId !== candidate.id);
  const nextEntries: Entry[] = [
    ...others,
    ...slots.map((slot, index) => ({
      id: `preview-${candidate.id}-${slot}-${index}`,
      productId: candidate.id,
      slot,
      servings,
      startDate: '2000-01-01',
    })),
  ];
  const before = new Set(analyze(entries, products, sex).combos.map((item) => `${item.id}:${item.sameSlot}:${item.severity}`));
  const after = analyze(nextEntries, catalog, sex).combos;
  return after.filter((item) => {
    if (!item.productIds.includes(candidate.id)) return false;
    const key = `${item.id}:${item.sameSlot}:${item.severity}`;
    return !before.has(key);
  });
}
