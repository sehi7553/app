import type { ConditionId } from '../types';

export type { ConditionId };

export interface ConditionMeta {
  id: ConditionId;
  label: string;
  note: string;
}

export const CONDITIONS: ConditionMeta[] = [
  {
    id: 'hypertension',
    label: '고혈압',
    note: '칼륨·마그네슘 보충제를 많이 쓸 때는 혈압약과 겹치지 않는지 의사·약사와 확인해 주세요.',
  },
  {
    id: 'diabetes',
    label: '당뇨',
    note: '크롬·시나몬 등을 포함한 제품은 혈당에 영향을 줄 수 있어요. 수치는 참고만 하고 약 조절은 의료진과 하세요.',
  },
  {
    id: 'kidney',
    label: '신장 질환',
    note: '칼륨·마그네슘·인·단백질 함량이 높은 제품은 신장 상태에 따라 부담이 될 수 있어요.',
  },
  {
    id: 'liver',
    label: '간 질환',
    note: '고용량 비타민A·일부 허브 성분은 간에 부담이 될 수 있어요. 임의로 용량을 올리지 마세요.',
  },
  {
    id: 'pregnancy',
    label: '임신·수유',
    note: '임신·수유 중에는 비타민A 과다와 일부 허브 성분을 특히 조심하고, 산전 비타민은 의료진 권고를 따르세요.',
  },
  {
    id: 'anticoagulant',
    label: '항응고제',
    note: '비타민K·오메가3 고용량은 항응고제와 맞물릴 수 있어요. 용량을 바꾸기 전에 반드시 확인하세요.',
  },
  {
    id: 'anemia',
    label: '빈혈 관리',
    note: '철분 흡수는 비타민C와 함께면 도움이 되고, 칼슘·차·커피와는 시간을 나누는 편이 나아요.',
  },
];

export const CONDITION_MAP = Object.fromEntries(CONDITIONS.map((item) => [item.id, item])) as Record<
  ConditionId,
  ConditionMeta
>;

export function isConditionId(value: string): value is ConditionId {
  return value in CONDITION_MAP;
}

export function notesForConditions(ids: ConditionId[]) {
  return CONDITIONS.filter((item) => ids.includes(item.id)).map((item) => item.note);
}
