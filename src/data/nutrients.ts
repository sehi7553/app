import type { NutrientKey, Sex } from '../types';

export interface NutrientMeta {
  key: NutrientKey;
  name: string;
  unit: string;
  targetMale: number;
  targetFemale: number;
  targetCommon: number;
  ul: number | null;
  highAt: number;
  watch: boolean;
  blurb: string;
}

export const NUTRIENTS: NutrientMeta[] = [
  {
    key: 'vitaminD',
    name: '비타민D',
    unit: 'μg',
    targetMale: 15,
    targetFemale: 15,
    targetCommon: 15,
    ul: 100,
    highAt: 50,
    watch: true,
    blurb: '기름기 있는 식사와 함께 챙기면 흡수가 좋아요. 여러 제품에 조금씩 들어 있는지 합을 보세요.',
  },
  {
    key: 'omega3',
    name: '오메가3',
    unit: 'mg',
    targetMale: 500,
    targetFemale: 500,
    targetCommon: 500,
    ul: 3000,
    highAt: 2000,
    watch: true,
    blurb: 'EPA와 DHA를 합친 보충 참고치예요. 식후에 먹으면 비린내가 덜한 편이에요.',
  },
  {
    key: 'magnesium',
    name: '마그네슘',
    unit: 'mg',
    targetMale: 200,
    targetFemale: 200,
    targetCommon: 200,
    ul: 350,
    highAt: 350,
    watch: true,
    blurb: '보충제 기준이에요. 식사로 먹는 양까지 더한 값이 아니며, 속이 예민하면 용량을 나눠 보세요.',
  },
  {
    key: 'calcium',
    name: '칼슘',
    unit: 'mg',
    targetMale: 300,
    targetFemale: 300,
    targetCommon: 300,
    ul: 2500,
    highAt: 1000,
    watch: true,
    blurb: '식사로도 많이 채우는 영양소라, 보충 참고치는 하루 필요량 전체가 아니에요. 철분·아연과는 시간을 나누세요.',
  },
  {
    key: 'iron',
    name: '철분',
    unit: 'mg',
    targetMale: 10,
    targetFemale: 14,
    targetCommon: 12,
    ul: 45,
    highAt: 30,
    watch: true,
    blurb: '필요량은 사람마다 달라요. 칼슘과 한 번에 먹으면 흡수가 줄어들 수 있어요.',
  },
  {
    key: 'zinc',
    name: '아연',
    unit: 'mg',
    targetMale: 10,
    targetFemale: 8,
    targetCommon: 9,
    ul: 35,
    highAt: 25,
    watch: true,
    blurb: '오래 고용량으로 먹으면 구리 흡수에 영향을 줄 수 있어요. 철분과는 시간을 나누는 편이 좋아요.',
  },
  {
    key: 'vitaminC',
    name: '비타민C',
    unit: 'mg',
    targetMale: 100,
    targetFemale: 100,
    targetCommon: 100,
    ul: 2000,
    highAt: 1000,
    watch: true,
    blurb: '식사로도 채우기 쉬운 편이에요. 철분과 함께 챙기면 흡수를 돕는 쪽으로 알려져 있어요.',
  },
  {
    key: 'vitaminB12',
    name: '비타민B12',
    unit: 'μg',
    targetMale: 2.4,
    targetFemale: 2.4,
    targetCommon: 2.4,
    ul: null,
    highAt: 1000,
    watch: true,
    blurb: '동물성 식품을 충분히 먹으면 보충이 필요 없을 수 있어요.',
  },
  {
    key: 'folate',
    name: '엽산',
    unit: 'μg',
    targetMale: 400,
    targetFemale: 400,
    targetCommon: 400,
    ul: 1000,
    highAt: 1000,
    watch: true,
    blurb: '보충제 엽산의 상한 참고치를 넘기지 않는 범위에서 보세요.',
  },
  {
    key: 'vitaminA',
    name: '비타민A',
    unit: 'μg',
    targetMale: 750,
    targetFemale: 650,
    targetCommon: 700,
    ul: 3000,
    highAt: 1500,
    watch: false,
    blurb: '종합비타민에 이미 들어 있는 경우가 많아요. 단독 제품과 합이 상한을 넘지 않는지 보세요.',
  },
  {
    key: 'vitaminE',
    name: '비타민E',
    unit: 'mg',
    targetMale: 12,
    targetFemale: 12,
    targetCommon: 12,
    ul: 540,
    highAt: 200,
    watch: false,
    blurb: '고용량은 출혈 경향이 있거나 관련 약을 먹을 때 주의가 필요해요.',
  },
  {
    key: 'vitaminB6',
    name: '비타민B6',
    unit: 'mg',
    targetMale: 1.5,
    targetFemale: 1.5,
    targetCommon: 1.5,
    ul: 100,
    highAt: 50,
    watch: false,
    blurb: '종합비타민이나 B군 제품에 함께 들어 있는 경우가 많아요.',
  },
  {
    key: 'biotin',
    name: '비오틴',
    unit: 'μg',
    targetMale: 30,
    targetFemale: 30,
    targetCommon: 30,
    ul: null,
    highAt: 5000,
    watch: false,
    blurb: '고용량은 일부 혈액검사 결과를 왜곡할 수 있어요. 검사 전이라면 의료진에게 알리세요.',
  },
  {
    key: 'lutein',
    name: '루테인',
    unit: 'mg',
    targetMale: 10,
    targetFemale: 10,
    targetCommon: 10,
    ul: null,
    highAt: 30,
    watch: false,
    blurb: '지방이 있는 식사와 함께 먹는 제품이 많아요.',
  },
  {
    key: 'coq10',
    name: '코엔자임Q10',
    unit: 'mg',
    targetMale: 100,
    targetFemale: 100,
    targetCommon: 100,
    ul: null,
    highAt: 300,
    watch: false,
    blurb: '식후 흡수가 무난한 편이에요. 개인별 필요량은 달라요.',
  },
  {
    key: 'vitaminK',
    name: '비타민K',
    unit: 'μg',
    targetMale: 75,
    targetFemale: 65,
    targetCommon: 70,
    ul: null,
    highAt: 500,
    watch: false,
    blurb: '항응고제를 먹는 경우에는 용량을 임의로 바꾸지 말고 의사와 확인하세요.',
  },
  {
    key: 'probiotics',
    name: '프로바이오틱스',
    unit: '억 CFU',
    targetMale: 1,
    targetFemale: 1,
    targetCommon: 1,
    ul: null,
    highAt: 1000,
    watch: false,
    blurb: '유산균·프로바이오틱스 생균수예요. 고시형 참고 범위는 하루 1억~100억 CFU 안팎이며, 표시량 기준인지 확인해 보세요.',
  },
];

export const NUTRIENT_MAP = Object.fromEntries(NUTRIENTS.map((item) => [item.key, item])) as Record<
  NutrientKey,
  NutrientMeta
>;

export function targetOf(meta: NutrientMeta, sex: Sex | null) {
  if (sex === 'male') return meta.targetMale;
  if (sex === 'female') return meta.targetFemale;
  return meta.targetCommon;
}

export const DISCLAIMER =
  '성인 참고치를 단순화한 일반 정보예요. 식사로 먹는 양은 포함되지 않고, 진단이나 처방을 대신하지 않아요. 질환이 있거나 약을 먹고 있다면 의사·약사와 확인하세요.';
