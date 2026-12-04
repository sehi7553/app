import type { Category, NutrientKey, Product } from '../types';

export const HF_KEY = 'nutri.consult.hfkey';

export interface OfficialRow {
  PRDLST_REPORT_NO?: string;
  PRDLST_NM?: string;
  BSSH_NM?: string;
  PRDLST_CDNM?: string;
  RAWMTRL_NM?: string;
  INDIV_RAWMTRL_NM?: string;
  PRIMARY_FNCLTY?: string;
  NTK_MTHD?: string;
  IFTKN_ATNT_MATR_CN?: string;
  STDR_STND?: string;
  PRDT_SHAP_CD_NM?: string;
  REGIST_DT?: string;
  SUNGSANG?: string;
  PRSRV_PD?: string;
  DISTB_PD?: string;
}

export interface OfficialResponse {
  ok: boolean;
  reason?: 'key' | 'upstream';
  message?: string;
  total?: number;
  rows?: OfficialRow[];
}

const CAP: Record<NutrientKey, [number, number]> = {
  vitaminD: [1, 250],
  omega3: [50, 4000],
  magnesium: [10, 800],
  calcium: [20, 1500],
  iron: [1, 60],
  zinc: [1, 50],
  vitaminC: [10, 3000],
  vitaminB12: [0.4, 2000],
  folate: [20, 2000],
  vitaminA: [50, 3000],
  vitaminE: [1, 1000],
  vitaminB6: [0.3, 100],
  biotin: [5, 10000],
  vitaminK: [5, 1000],
  lutein: [1, 40],
  coq10: [10, 500],
  /** 억 CFU 단위 */
  probiotics: [0.1, 10000],
};

function clean(text: string | undefined) {
  return text?.replace(/\r\n/g, '\n').trim() ?? '';
}

function normalize(text: string) {
  return text
    .replace(/[µμ㎍]/g, 'ug')
    .replace(/㎎/g, 'mg')
    .replace(/마이크로그램|mcg/gi, 'ug')
    .replace(/밀리그램/g, 'mg')
    .replace(/아이유/gi, 'IU')
    .replace(/,/g, '')
    .replace(/\s+/g, ' ');
}

function fits(key: NutrientKey, value: number) {
  const [min, max] = CAP[key];
  return value >= min && value <= max;
}

function toUnit(key: NutrientKey, value: number, unit: string) {
  const u = unit.toLowerCase();
  if (key === 'vitaminD') {
    if (u === 'iu') return value / 40;
    if (u === 'mg') return value * 1000;
    if (u === 'ug') return value;
    return null;
  }
  if (key === 'vitaminA' && u === 'iu') return value * 0.3;
  if (u === 'g') return value * 1000;
  if (u === 'ug') {
    const ugKeys: NutrientKey[] = ['vitaminB12', 'folate', 'biotin', 'vitaminK', 'vitaminA', 'vitaminD'];
    return ugKeys.includes(key) ? value : null;
  }
  if (u === 'mg') {
    const ugKeys: NutrientKey[] = ['vitaminB12', 'folate', 'biotin', 'vitaminK', 'vitaminA'];
    return ugKeys.includes(key) ? null : value;
  }
  return null;
}

function findAmount(text: string, name: RegExp, key: NutrientKey) {
  const re = new RegExp(name.source, name.flags.includes('g') ? name.flags : `${name.flags}g`);
  const amounts = /(\d+(?:\.\d+)?)\s*(ug|mg|g|IU)/gi;
  let best: { value: number; dist: number } | null = null;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const from = Math.max(0, match.index - 36);
    const to = Math.min(text.length, match.index + match[0].length + 36);
    const slice = text.slice(from, to);
    const nameAt = match.index - from;
    amounts.lastIndex = 0;
    let amount: RegExpExecArray | null;
    while ((amount = amounts.exec(slice))) {
      const around = slice.slice(Math.max(0, amount.index - 10), amount.index + amount[0].length + 8);
      if (/\/\s*kg|이하|CFU|cfu|대장균|카드뮴/.test(around)) continue;
      const value = toUnit(key, Number(amount[1]), amount[2]);
      if (value == null || !fits(key, value)) continue;
      const dist = Math.abs(amount.index - nameAt);
      const rounded = Math.round(value * 10) / 10;
      if (!best || dist < best.dist) best = { value: rounded, dist };
    }
    if (re.lastIndex === match.index) re.lastIndex += 1;
  }
  return best?.value ?? null;
}

function omegaAmount(text: string) {
  const epa = findAmount(text, /EPA/i, 'omega3');
  const dha = findAmount(text, /DHA/i, 'omega3');
  if (epa != null && dha != null && epa !== dha && fits('omega3', epa + dha)) return Math.round((epa + dha) * 10) / 10;
  if (epa != null && dha != null) return epa;
  return findAmount(text, /오메가\s*-?\s*3|알티지/i, 'omega3') ?? epa ?? dha;
}

/** 억 CFU로 환산. 하루 섭취량·표시량을 우선하고 g당 규격은 뒤로 둡니다. */
export function probioticsAmount(text: string): number | null {
  const raw = normalize(text);
  const hits: { value: number; score: number }[] = [];

  const push = (value: number, index: number, length: number) => {
    if (!Number.isFinite(value) || !fits('probiotics', value)) return;
    const around = raw.slice(Math.max(0, index - 28), Math.min(raw.length, index + length + 28));
    let score = 0;
    if (/프로바이오|생균|보장균|유산균|일일섭취|1일|하루/.test(around)) score += 4;
    if (/표시량|섭취량/.test(around)) score += 3;
    if (/\/\s*g|CFU\s*\/\s*g|cfu\s*\/\s*g/.test(around)) score -= 5;
    if (/대장균|음성|미만|이하/.test(around) && !/표시량\s*이상/.test(around)) score -= 4;
    const rounded = Math.round(value * 10) / 10;
    hits.push({ value: rounded, score: score - index / 100000 });
  };

  for (const match of raw.matchAll(/(\d+(?:\.\d+)?)\s*억\s*(?:CFU|cfu|마리)?/g)) {
    push(Number(match[1]), match.index ?? 0, match[0].length);
  }

  for (const match of raw.matchAll(/(\d+(?:\.\d+)?)\s*[×xX*]\s*10\s*(?:\^|＾)?\s*(\d+)\s*(?:CFU|cfu)?/g)) {
    const cfu = Number(match[1]) * 10 ** Number(match[2]);
    push(cfu / 1e8, match.index ?? 0, match[0].length);
  }

  for (const match of raw.matchAll(/(\d{8,12})\s*(?:CFU|cfu)/g)) {
    push(Number(match[1]) / 1e8, match.index ?? 0, match[0].length);
  }

  if (hits.length === 0) return null;
  hits.sort((a, b) => b.score - a.score || b.value - a.value);
  return hits[0]?.value ?? null;
}

export function readNutrients(blob: string): Partial<Record<NutrientKey, number>> {
  const text = normalize(blob);
  const nutrients: Partial<Record<NutrientKey, number>> = {};
  const rules: [NutrientKey, RegExp][] = [
    ['vitaminB12', /비타민\s*B\s*12|코발라민|시아노코발라민/i],
    ['vitaminB6', /비타민\s*B\s*6|피리독신/i],
    ['vitaminD', /비타민\s*D\s*3?|비타민디|콜레칼시페롤/i],
    ['vitaminC', /비타민\s*C|아스코르브산?/i],
    ['folate', /엽산|폴산|폴레이트/i],
    ['biotin', /비오틴|바이오틴/i],
    ['vitaminE', /비타민\s*E|토코페롤/i],
    ['vitaminK', /비타민\s*K/i],
    ['vitaminA', /비타민\s*A|레티놀/i],
    ['magnesium', /마그네슘/],
    ['calcium', /칼슘/],
    // 기준규격은 '철로서 10mg'처럼 '철'만 쓰는 경우가 많음
    ['iron', /철분|헴철|제일철|구연산철|황산철|푸마르산철|철\s*로서|(?<![가-힣A-Za-z])철(?![가-힣A-Za-z])/],
    ['zinc', /아연/],
    ['lutein', /루테인/],
    ['coq10', /코엔자임\s*Q\s*10|코큐텐|CoQ\s*10/i],
  ];
  for (const [key, name] of rules) {
    const amount = findAmount(text, name, key);
    if (amount != null) nutrients[key] = amount;
  }
  const omega = omegaAmount(text);
  if (omega != null) nutrients.omega3 = omega;
  const probiotics = probioticsAmount(text);
  if (probiotics != null) nutrients.probiotics = probiotics;
  return nutrients;
}

function categoryOf(blob: string): Category {
  if (/홍삼|인삼/.test(blob)) return '홍삼';
  if (/루테인|지아잔틴|마리골드/.test(blob)) return '눈';
  if (/프로바이오|유산균/.test(blob)) return '장';
  if (/밀크씨슬|실리마린/.test(blob)) return '간';
  if (/오메가|EPA|DHA|알티지/i.test(blob)) return '오메가';
  if (/칼슘|마그네슘|아연|철|무기질/.test(blob)) return '미네랄';
  if (/종합|멀티/.test(blob)) return '종합';
  if (/비타민/.test(blob)) return '비타민';
  return '종합';
}

export function nutrientSummary(nutrients: Product['nutrients']) {
  const names: Record<NutrientKey, string> = {
    vitaminD: '비타민D',
    omega3: '오메가3',
    magnesium: '마그네슘',
    calcium: '칼슘',
    iron: '철분',
    zinc: '아연',
    vitaminC: '비타민C',
    vitaminB12: '비타민B12',
    folate: '엽산',
    vitaminA: '비타민A',
    vitaminE: '비타민E',
    vitaminB6: '비타민B6',
    biotin: '비오틴',
    vitaminK: '비타민K',
    lutein: '루테인',
    coq10: '코엔자임Q10',
    probiotics: '프로바이오틱스',
  };
  const units: Record<NutrientKey, string> = {
    vitaminD: 'μg',
    omega3: 'mg',
    magnesium: 'mg',
    calcium: 'mg',
    iron: 'mg',
    zinc: 'mg',
    vitaminC: 'mg',
    vitaminB12: 'μg',
    folate: 'μg',
    vitaminA: 'μg',
    vitaminE: 'mg',
    vitaminB6: 'mg',
    biotin: 'μg',
    vitaminK: 'μg',
    lutein: 'mg',
    coq10: 'mg',
    probiotics: '억 CFU',
  };
  return Object.entries(nutrients)
    .map(([key, value]) => `${names[key as NutrientKey]} ${value}${units[key as NutrientKey]}`)
    .join(' · ');
}

/** 제품명 앞 + 등 잡표시를 걷어냅니다. */
export function cleanProductName(name: string) {
  return name.replace(/^[+\s]+/, '').replace(/\s+/g, ' ').trim();
}

/**
 * 직접 등록 제품이 이름과 전혀 다른 성분(특히 비타민C만)으로 저장된 경우를 보정합니다.
 * 금액을 새로 만들지 않고, 이름에 맞는 키로 옮기거나 잘못된 키만 비웁니다.
 */
export function repairCustomNutrients(product: Product): Product {
  const name = cleanProductName(product.name);
  const base = name !== product.name ? { ...product, name } : product;
  if (base.filing) return base;

  const keys = Object.keys(base.nutrients) as NutrientKey[];
  const onlyVitaminC = keys.length === 1 && keys[0] === 'vitaminC';
  const nameSaysC = /비타민\s*C|비타\s*C|아스코르브/i.test(name);
  if (!onlyVitaminC || nameSaysC) return base;

  const amount = base.nutrients.vitaminC ?? 0;
  const inferred: Partial<Record<NutrientKey, number>> = {};
  if (/오메가|EPA|DHA|알티지/i.test(name)) inferred.omega3 = amount;
  if (/마그네슘/.test(name)) inferred.magnesium = amount;
  if (/칼슘/.test(name)) inferred.calcium = amount;
  if (/철분|(?<![가-힣])철(?![가-힣])/.test(name)) inferred.iron = amount;
  if (/아연/.test(name)) inferred.zinc = amount;
  if (/프로바이오|유산균|생균/.test(name)) inferred.probiotics = amount;
  if (/루테인/.test(name)) inferred.lutein = amount;
  if (/비타민\s*D|콜레칼시페롤/i.test(name)) inferred.vitaminD = amount;
  if (/비타민\s*B\s*12|코발라민/i.test(name)) inferred.vitaminB12 = amount;
  if (/엽산|폴산/.test(name)) inferred.folate = amount;
  if (/비타민\s*B\s*6|피리독신/i.test(name)) inferred.vitaminB6 = amount;
  if (/비오틴|바이오틴/.test(name)) inferred.biotin = amount;
  if (/코엔자임|코큐텐|CoQ/i.test(name)) inferred.coq10 = amount;

  const nextKeys = Object.keys(inferred);
  if (nextKeys.length === 0) {
    return { ...base, nutrients: {}, summary: base.summary || '함량을 다시 확인해 주세요' };
  }
  const nutrients = inferred;
  return {
    ...base,
    nutrients,
    summary: nutrientSummary(nutrients) || base.summary,
  };
}

/** 저장된 신고 제품에 균수 등 최신 파싱을 다시 입힙니다. */
export function enrichProduct(product: Product): Product {
  const repaired = repairCustomNutrients(product);
  if (!repaired.filing) return repaired;
  const blob = [
    repaired.name,
    repaired.filing.standard,
    repaired.filing.intake,
    repaired.filing.functionText,
    repaired.filing.caution,
    repaired.description,
  ]
    .filter(Boolean)
    .join('\n');
  const parsed = readNutrients(blob);
  if (Object.keys(parsed).length === 0) return repaired;
  const nutrients = { ...repaired.nutrients, ...parsed };
  const summary = nutrientSummary(nutrients);
  return {
    ...repaired,
    nutrients,
    summary: summary || repaired.summary,
    description: repaired.description.startsWith('식약처에 신고된 건강기능식품') ? '' : repaired.description,
    category: /프로바이오|유산균/.test(blob) ? '장' : repaired.category,
  };
}

export function mapOfficial(row: OfficialRow): Product | null {
  const name = row.PRDLST_NM?.trim();
  const reportNo = row.PRDLST_REPORT_NO?.trim();
  if (!name || !reportNo) return null;
  const filing = {
    reportNo,
    registeredAt: clean(row.REGIST_DT),
    appearance: clean(row.SUNGSANG),
    intake: clean(row.NTK_MTHD),
    storage: clean(row.PRSRV_PD),
    shelfLife: clean(row.DISTB_PD),
    functionText: clean(row.PRIMARY_FNCLTY),
    caution: clean(row.IFTKN_ATNT_MATR_CN),
    standard: clean(row.STDR_STND),
  };
  const blob = [name, row.RAWMTRL_NM, row.INDIV_RAWMTRL_NM, row.PRDLST_CDNM, filing.standard, filing.intake, filing.functionText]
    .filter(Boolean)
    .join('\n');
  const nutrients = readNutrients(blob);
  const summary = nutrientSummary(nutrients) || '신고 문장에서 함량을 특정하지 못했어요';
  return {
    id: `hf-${reportNo.replace(/[^\w가-힣-]/g, '')}`,
    name,
    brand: clean(row.BSSH_NM) || '신고 업소',
    category: categoryOf(blob),
    summary,
    description: '',
    servingLabel: '1회',
    nutrients,
    extraTags: /구리/.test(blob) ? ['copper'] : undefined,
    aliases: [name, row.BSSH_NM, reportNo].filter((item): item is string => Boolean(item)),
    caution: filing.caution || undefined,
    howTo: filing.intake || '신고된 섭취방법을 확인해 주세요',
    custom: true,
    filing,
  };
}
