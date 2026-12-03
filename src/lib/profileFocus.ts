import { CONDITIONS, type ConditionMeta } from '../data/conditions';
import { CONCERNS, type ConcernMeta } from '../data/concerns';
import { NUTRIENT_MAP } from '../data/nutrients';
import type { NutrientStatus } from './analyze';
import type { ConcernId, ConditionId, NutrientKey } from '../types';

export type FocusKind = 'help' | 'watch';

export interface FocusNutrient {
  key: NutrientKey;
  name: string;
  unit: string;
  kind: FocusKind;
  status?: NutrientStatus;
  amountLabel: string;
  levelLabel: string;
}

export interface FocusGroup {
  id: string;
  label: string;
  note: string;
  type: 'concern' | 'condition';
  nutrients: FocusNutrient[];
}

const CONCERN_NUTRIENTS: Record<ConcernId, NutrientKey[]> = {
  weight: ['omega3', 'vitaminD', 'magnesium'],
  cholesterol: ['omega3', 'vitaminE'],
  bloodSugar: ['magnesium', 'vitaminD'],
  fatigue: ['vitaminB12', 'vitaminB6', 'iron', 'magnesium', 'vitaminD'],
  immunity: ['vitaminC', 'vitaminD', 'zinc'],
  sleep: ['magnesium', 'vitaminB6'],
  skin: ['biotin', 'zinc', 'omega3', 'vitaminA', 'vitaminE'],
  eye: ['lutein', 'omega3', 'vitaminA', 'zinc'],
  digestion: ['probiotics', 'vitaminD', 'zinc', 'magnesium'],
};

const CONDITION_HELP: Partial<Record<ConditionId, NutrientKey[]>> = {
  anemia: ['iron', 'vitaminC', 'folate', 'vitaminB12'],
  pregnancy: ['folate', 'iron', 'vitaminD', 'calcium'],
  diabetes: ['magnesium', 'vitaminD'],
  hypertension: ['magnesium', 'calcium'],
};

const CONDITION_WATCH: Partial<Record<ConditionId, NutrientKey[]>> = {
  anticoagulant: ['vitaminK', 'omega3'],
  kidney: ['magnesium', 'calcium'],
  liver: ['vitaminA', 'iron'],
  pregnancy: ['vitaminA'],
  hypertension: ['iron'],
};

function levelLabel(status?: NutrientStatus) {
  if (!status) return '미등록';
  if (status.level === 'low') return '부족';
  if (status.level === 'high') return '과다';
  if (status.level === 'ok') return '적정';
  return '참고';
}

function amountLabel(status: NutrientStatus | undefined, key: NutrientKey) {
  const meta = NUTRIENT_MAP[key];
  if (!status) return `참고치 ${meta.targetCommon}${meta.unit}`;
  return `${status.amount}${status.unit} / ${status.target}${status.unit}`;
}

function buildNutrients(
  keys: NutrientKey[],
  kind: FocusKind,
  byKey: Map<NutrientKey, NutrientStatus>,
): FocusNutrient[] {
  const seen = new Set<NutrientKey>();
  const list: FocusNutrient[] = [];
  for (const key of keys) {
    if (!(key in NUTRIENT_MAP) || seen.has(key)) continue;
    seen.add(key);
    const status = byKey.get(key);
    list.push({
      key,
      name: NUTRIENT_MAP[key].name,
      unit: NUTRIENT_MAP[key].unit,
      kind,
      status,
      amountLabel: amountLabel(status, key),
      levelLabel: levelLabel(status),
    });
  }
  return list;
}

function concernKeys(id: ConcernId): NutrientKey[] {
  return (CONCERN_NUTRIENTS[id] ?? []).filter((key) => key in NUTRIENT_MAP);
}

export function buildFocusGroups(
  concerns: ConcernId[],
  conditions: ConditionId[],
  nutrients: NutrientStatus[],
): FocusGroup[] {
  const byKey = new Map(nutrients.map((item) => [item.key, item]));
  const groups: FocusGroup[] = [];

  for (const id of concerns) {
    const meta: ConcernMeta | undefined = CONCERNS.find((item) => item.id === id);
    if (!meta) continue;
    groups.push({
      id: `concern-${id}`,
      label: meta.label,
      note: meta.note,
      type: 'concern',
      nutrients: buildNutrients(concernKeys(id), 'help', byKey),
    });
  }

  for (const id of conditions) {
    const meta: ConditionMeta | undefined = CONDITIONS.find((item) => item.id === id);
    if (!meta) continue;
    const help = buildNutrients(CONDITION_HELP[id] ?? [], 'help', byKey);
    const watch = buildNutrients(CONDITION_WATCH[id] ?? [], 'watch', byKey);
    groups.push({
      id: `condition-${id}`,
      label: meta.label,
      note: meta.note,
      type: 'condition',
      nutrients: [...help, ...watch],
    });
  }

  return groups.filter((group) => group.nutrients.length > 0 || group.note);
}
