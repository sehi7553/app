import type { ConcernId } from '../types';

export type { ConcernId };

export interface ConcernMeta {
  id: ConcernId;
  label: string;
  note: string;
}

export const CONCERNS: ConcernMeta[] = [
  {
    id: 'weight',
    label: '체중 관리',
    note: '체중 관리에는 식사·활동이 기본이에요. 보조제는 한두 가지 성분에 기대기보다 전체 조합과 함께 봐요.',
  },
  {
    id: 'cholesterol',
    label: '콜레스테롤',
    note: '오메가3·식이섬유 계열을 볼 때 자주 나와요. 수치 관리는 생활습관과 의료진 확인이 우선이에요.',
  },
  {
    id: 'bloodSugar',
    label: '혈당 관리',
    note: '크롬·식이섬유 등이 언급되는 경우가 많아요. 혈당약은 임의로 바꾸지 말고 의료진과 맞춰 주세요.',
  },
  {
    id: 'fatigue',
    label: '피로·활력',
    note: '비타민B군·마그네슘·철분 부족이 겹치면 피로감이 커질 수 있어요. 수면·식사도 같이 봐 주세요.',
  },
  {
    id: 'immunity',
    label: '면역·환절기',
    note: '비타민C·D·아연이 자주 묶여요. 고용량을 한꺼번에 올리기보다 하루 합을 먼저 확인해요.',
  },
  {
    id: 'sleep',
    label: '수면',
    note: '마그네슘·일부 허브 성분이 수면 제품에 많이 들어가요. 낮 카페인·저녁 식사 타이밍도 함께 봐요.',
  },
  {
    id: 'skin',
    label: '피부·모발',
    note: '비오틴·아연·오메가3가 자주 거론돼요. 피부 변화는 천천히 나타나니 단기 효과만 기대하지 마세요.',
  },
  {
    id: 'eye',
    label: '눈 건강',
    note: '루테인·오메가3·비타민A 계열이 자주 나와요. 화면 사용 습관도 같이 조절해 보세요.',
  },
  {
    id: 'digestion',
    label: '장·소화',
    note: '유산균·식이섬유 제품이 많아요. 항생제·자극적인 식사와 시간을 나누면 더 편할 수 있어요.',
  },
];

export const CONCERN_MAP = Object.fromEntries(CONCERNS.map((item) => [item.id, item])) as Record<
  ConcernId,
  ConcernMeta
>;

export function isConcernId(value: string): value is ConcernId {
  return value in CONCERN_MAP;
}

export function notesForConcerns(ids: ConcernId[]) {
  return CONCERNS.filter((item) => ids.includes(item.id)).map((item) => item.note);
}
