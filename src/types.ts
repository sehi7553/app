export type NutrientKey =
  | 'vitaminA'
  | 'vitaminC'
  | 'vitaminD'
  | 'vitaminE'
  | 'vitaminB6'
  | 'vitaminB12'
  | 'folate'
  | 'biotin'
  | 'calcium'
  | 'magnesium'
  | 'iron'
  | 'zinc'
  | 'omega3'
  | 'lutein'
  | 'coq10'
  | 'vitaminK'
  | 'probiotics';

export type Category = '비타민' | '미네랄' | '오메가' | '눈' | '장' | '간' | '홍삼' | '종합';

export type Slot = 'morning' | 'lunch' | 'dinner' | 'bedtime';

export type Sex = 'male' | 'female';

export interface Filing {
  reportNo: string;
  registeredAt: string;
  appearance: string;
  intake: string;
  storage: string;
  shelfLife: string;
  functionText: string;
  caution: string;
  standard: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  summary: string;
  description: string;
  servingLabel: string;
  nutrients: Partial<Record<NutrientKey, number>>;
  extraTags?: string[];
  aliases: string[];
  caution?: string;
  howTo: string;
  custom?: boolean;
  filing?: Filing;
}

export interface Entry {
  id: string;
  productId: string;
  slot: Slot;
  servings: number;
  startDate: string;
}

export interface ConsultLink {
  label: string;
  query: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  links?: ConsultLink[];
}

export type ConditionId =
  | 'hypertension'
  | 'diabetes'
  | 'kidney'
  | 'liver'
  | 'pregnancy'
  | 'anticoagulant'
  | 'anemia';

export type ConcernId =
  | 'weight'
  | 'cholesterol'
  | 'bloodSugar'
  | 'fatigue'
  | 'immunity'
  | 'sleep'
  | 'skin'
  | 'eye'
  | 'digestion';

export interface Profile {
  name: string;
  sex: Sex | null;
  hideHint: boolean;
  conditions: ConditionId[];
  concerns: ConcernId[];
}

export type AlarmMap = Partial<Record<Slot, string>>;

export interface Persisted {
  profile: Profile;
  entries: Entry[];
  checks: Record<string, string[]>;
  customProducts: Product[];
  messages: ChatMessage[];
  alarms: AlarmMap;
  alarmFired: string[];
  /** 알림 시트에서 확인한 알림 id */
  noticeSeen: string[];
}

export const SLOTS: { id: Slot; label: string; hint: string }[] = [
  { id: 'morning', label: '아침', hint: '기상 후 · 오전' },
  { id: 'lunch', label: '점심', hint: '점심 식후' },
  { id: 'dinner', label: '저녁', hint: '저녁 식후' },
  { id: 'bedtime', label: '자기 전', hint: '잠들기 전' },
];

export const CATEGORIES: Category[] = ['비타민', '미네랄', '오메가', '눈', '장', '간', '홍삼', '종합'];

export function isSlot(value: string | null | undefined): value is Slot {
  return value === 'morning' || value === 'lunch' || value === 'dinner' || value === 'bedtime';
}

export function slotLabel(slot: Slot) {
  return SLOTS.find((item) => item.id === slot)?.label ?? slot;
}
