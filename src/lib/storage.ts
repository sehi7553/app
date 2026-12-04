import { CATALOG } from '../data/catalog';
import { isConditionId } from '../data/conditions';
import { isConcernId } from '../data/concerns';
import type { AlarmMap, ChatMessage, Persisted, Product, Profile, Slot } from '../types';
import { uid } from './dates';
import { enrichProduct, repairCustomNutrients } from './official';

const KEY = 'nutri.consult.v2';

const WELCOME: ChatMessage = {
  id: 'm-welcome',
  role: 'assistant',
  text: '안녕, 나는 영양 상담사 쥐야.찍🐭\n등록한 영양제를 쉬운 말로 같이 봐 줄게.찍🐭\n진단은 아니고, 하루 기준이랑만 비교해.찍🐭',
};

function normalizeProfile(profile: Profile): Profile {
  const conditions = Array.isArray(profile.conditions)
    ? profile.conditions.filter((item): item is Profile['conditions'][number] => typeof item === 'string' && isConditionId(item))
    : [];
  const concerns = Array.isArray(profile.concerns)
    ? profile.concerns.filter((item): item is Profile['concerns'][number] => typeof item === 'string' && isConcernId(item))
    : [];
  return {
    name: typeof profile.name === 'string' ? profile.name : '',
    sex: profile.sex === 'male' || profile.sex === 'female' ? profile.sex : null,
    hideHint: Boolean(profile.hideHint),
    conditions: [...new Set(conditions)],
    concerns: [...new Set(concerns)],
  };
}

export function createSeed(): Persisted {
  return {
    profile: { name: '', sex: null, hideHint: true, conditions: [], concerns: [] },
    entries: [],
    checks: {},
    customProducts: [],
    messages: [WELCOME],
    alarms: {},
    alarmFired: [],
    noticeSeen: [],
  };
}

function clockTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function withAlarms(data: Persisted): Persisted {
  const alarms: AlarmMap = {};
  const raw = data.alarms;
  if (raw && typeof raw === 'object') {
    for (const slot of ['morning', 'lunch', 'dinner', 'bedtime'] as Slot[]) {
      const value = raw[slot];
      if (clockTime(value)) alarms[slot] = value;
    }
  }
  const alarmFired = Array.isArray(data.alarmFired)
    ? data.alarmFired.filter((item): item is string => typeof item === 'string').slice(-80)
    : [];
  const noticeSeen = Array.isArray(data.noticeSeen)
    ? data.noticeSeen.filter((item): item is string => typeof item === 'string').slice(-120)
    : [];
  return { ...data, alarms, alarmFired, noticeSeen };
}

function isPersisted(value: unknown): value is Persisted {
  if (!value || typeof value !== 'object') return false;
  const data = value as Persisted;
  return Array.isArray(data.entries) && Array.isArray(data.messages) && !!data.profile && !!data.checks && Array.isArray(data.customProducts);
}

export function loadState(): Persisted {
  const fallback = createSeed();
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      localStorage.setItem(KEY, JSON.stringify(fallback));
      return fallback;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isPersisted(parsed)) return fallback;
    const state = withAlarms(parsed);
    state.profile = normalizeProfile(state.profile as Profile);
    state.customProducts = state.customProducts.map((product) => repairCustomNutrients(product));
    state.messages = state.messages.map((message) =>
      message.id === 'm-welcome' ? { ...message, text: WELCOME.text } : message,
    );
    // 이름·함량 보정을 저장해 다음에도 같은 오류가 다시 안 보이게 합니다.
    saveState(state);
    return state;
  } catch {
    return fallback;
  }
}

export function saveState(state: Persisted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 저장 공간이 가득 차도 화면의 현재 기록은 유지한다. */
  }
}

export function freshWelcome() {
  return { ...WELCOME, id: uid('m') };
}

export function catalogWith(custom: Product[]) {
  const ids = new Set(CATALOG.map((product) => product.id));
  return [...CATALOG, ...custom.filter((product) => !ids.has(product.id)).map(enrichProduct)];
}
