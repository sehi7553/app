import type { Entry } from '../types';
import { addDays, formatDateKey, stripTime } from './dates';
import { activeEntries, takenOn } from './stats';

export type PetStage = 'egg' | 'baby' | 'child' | 'teen' | 'adult';
export type PetMood = 'idle' | 'happy' | 'grow' | 'worried' | 'sick';

export interface PetStatus {
  stage: PetStage;
  mood: PetMood;
  streak: number;
  missStreak: number;
  todayComplete: boolean;
  todayRatio: number;
  todayTotal: number;
  title: string;
  line: string;
}

export const PET_STAGE_LABEL: Record<PetStage, string> = {
  egg: '알',
  baby: '아기',
  child: '아이',
  teen: '청소년',
  adult: '든든',
};

/** 단계 문턱: 알 3일 → 아기 7일 → 아이 14일 → 청소년 30일 */
export const PET_STAGE_AT = {
  baby: 3,
  child: 7,
  teen: 14,
  adult: 30,
} as const;

export const PET_LOOKS: { stage: PetStage; mood: PetMood; label: string; how: string }[] = [
  { stage: 'egg', mood: 'idle', label: '알 속 챙김쥐', how: '아직 시작 전' },
  { stage: 'egg', mood: 'happy', label: '품는 중인 알', how: '오늘 다 챙겼을 때 · 연속 1~2일' },
  { stage: 'egg', mood: 'sick', label: '기운 없는 알', how: '첫날부터 비웠을 때' },
  { stage: 'egg', mood: 'worried', label: '걱정하는 알', how: '알 단계에서 오늘 미완료' },
  { stage: 'baby', mood: 'happy', label: '아기 챙김쥐', how: '연속 3일+ · 부화' },
  { stage: 'baby', mood: 'grow', label: '태어난 아기', how: '연속 3일 달성' },
  { stage: 'baby', mood: 'worried', label: '불안한 아기', how: '연속 중 오늘 미완료' },
  { stage: 'baby', mood: 'sick', label: '아픈 아기', how: '빈 날 2일+' },
  { stage: 'child', mood: 'happy', label: '자라는 챙김쥐', how: '연속 7일+' },
  { stage: 'child', mood: 'grow', label: '성장한 아이', how: '연속 7일 달성' },
  { stage: 'child', mood: 'worried', label: '걱정하는 아이', how: '연속 중 오늘 미완료' },
  { stage: 'child', mood: 'sick', label: '아픈 챙김쥐', how: '빈 날 2일+' },
  { stage: 'teen', mood: 'happy', label: '쑥쑥 챙김쥐', how: '연속 14일+' },
  { stage: 'teen', mood: 'grow', label: '성장한 청소년', how: '연속 14일 달성' },
  { stage: 'teen', mood: 'worried', label: '불안한 청소년', how: '연속 중 오늘 미완료' },
  { stage: 'teen', mood: 'sick', label: '기운 없는 청소년', how: '빈 날 2일+' },
  { stage: 'adult', mood: 'happy', label: '든든한 챙김쥐', how: '연속 30일+' },
  { stage: 'adult', mood: 'grow', label: '성장 축하', how: '연속 30일 달성' },
  { stage: 'adult', mood: 'worried', label: '걱정하는 든든쥐', how: '연속 중 오늘 미완료' },
  { stage: 'adult', mood: 'sick', label: '기운 없는 든든쥐', how: '큰 뒤에도 며칠 비움' },
];

function dayState(checks: Record<string, string[]>, entries: Entry[], day: Date) {
  const key = formatDateKey(day);
  const active = activeEntries(entries, key);
  const taken = takenOn(checks, key, active).length;
  const total = active.length;
  if (total === 0) return { key, total: 0, taken: 0, complete: null as boolean | null, ratio: 0 };
  return { key, total, taken, complete: taken >= total, ratio: taken / total };
}

export function carePetStatus(
  checks: Record<string, string[]>,
  entries: Entry[],
  today = new Date(),
): PetStatus {
  const base = stripTime(today);
  const todayState = dayState(checks, entries, base);

  let streak = 0;
  let cursor = todayState.complete === true ? 0 : -1;
  if (todayState.complete === null && todayState.total === 0) cursor = -1;

  for (let offset = cursor; offset >= -90; offset -= 1) {
    const state = dayState(checks, entries, addDays(base, offset));
    if (state.complete === null) continue;
    if (!state.complete) break;
    streak += 1;
  }

  let missStreak = 0;
  for (let offset = todayState.complete === false ? 0 : -1; offset >= -14; offset -= 1) {
    const state = dayState(checks, entries, addDays(base, offset));
    if (state.complete === null) continue;
    if (state.complete) break;
    missStreak += 1;
  }

  const stage: PetStage =
    streak >= PET_STAGE_AT.adult
      ? 'adult'
      : streak >= PET_STAGE_AT.teen
        ? 'teen'
        : streak >= PET_STAGE_AT.child
          ? 'child'
          : streak >= PET_STAGE_AT.baby
            ? 'baby'
            : 'egg';

  const growDays = [PET_STAGE_AT.baby, PET_STAGE_AT.child, PET_STAGE_AT.teen, PET_STAGE_AT.adult];

  // 오늘 다 챙겼으면 과거 빈 날보다 오늘 완료를 우선합니다.
  let mood: PetMood = 'idle';
  if (todayState.complete === true) {
    mood = growDays.includes(streak as (typeof growDays)[number]) ? 'grow' : 'happy';
  } else if (todayState.complete === false && todayState.total > 0) {
    if (missStreak >= 2) mood = 'sick';
    else mood = streak > 0 ? 'worried' : 'sick';
  } else if (streak > 0) {
    mood = 'happy';
  }

  const title =
    stage === 'adult'
      ? '든든한 챙김쥐'
      : stage === 'teen'
        ? '쑥쑥 챙김쥐'
        : stage === 'child'
          ? '자라는 챙김쥐'
          : stage === 'baby'
            ? '아기 챙김쥐'
            : '알 속 챙김쥐';

  const toNext =
    stage === 'egg'
      ? PET_STAGE_AT.baby - streak
      : stage === 'baby'
        ? PET_STAGE_AT.child - streak
        : stage === 'child'
          ? PET_STAGE_AT.teen - streak
          : stage === 'teen'
            ? PET_STAGE_AT.adult - streak
            : 0;

  let line = '영양제를 등록하고 매일 챙기면 제가 자라요.';
  if (todayState.total === 0) line = '오늘 먹을 영양제가 없어요. 등록하면 같이 키워요.';
  else if (todayState.taken > 0 && todayState.complete === false) {
    line = `오늘 ${todayState.taken}/${todayState.total} 챙겼어요. 조금만 더 하면 돼요.`;
  } else if (mood === 'sick') {
    line = missStreak >= 2 ? `${missStreak}일째 비었대요… 조금만 챙겨 주세요.` : '오늘 아직 비어 있어서 기운이 없어요.';
  } else if (mood === 'worried') line = `연속 ${streak}일인데 오늘 ${todayState.taken}/${todayState.total}만 챙겼어요.`;
  else if (mood === 'grow') {
    if (streak === PET_STAGE_AT.baby) line = '알에서 나왔어요! 이제부터 같이 커가요.';
    else line = `와! 연속 ${streak}일! 한 단계 더 자랐어요.`;
  } else if (mood === 'happy' || (stage === 'egg' && streak > 0)) {
    if (stage === 'egg' && todayState.complete) line = `알을 품는 중이에요. ${toNext}일만 더 챙기면 태어나요.`;
    else if (stage === 'egg') line = `알을 품는 중이에요. 연속 ${streak}일 · ${toNext}일 남았어요.`;
    else if (todayState.complete && toNext > 0) line = `연속 ${streak}일! 다음 성장까지 ${toNext}일 남았어요.`;
    else if (todayState.complete) line = `연속 ${streak}일 챙김! 든든하게 잘 크고 있어요.`;
    else line = `연속 ${streak}일째예요. 오늘도 이어서 가요.`;
  }

  return {
    stage,
    mood,
    streak,
    missStreak,
    todayComplete: todayState.complete === true,
    todayRatio: todayState.ratio,
    todayTotal: todayState.total,
    title,
    line,
  };
}
