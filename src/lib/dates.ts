export function stripTime(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number) {
  const next = stripTime(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatDateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function weekdayLabel(date: Date) {
  return WEEKDAYS[date.getDay()];
}

export function formatMonthDay(date: Date) {
  return `${date.getMonth() + 1}.${date.getDate()}`;
}

export function formatKorean(date: Date) {
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${weekdayLabel(date)}`;
}

export function startOfWeek(date: Date) {
  const base = stripTime(date);
  const day = base.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(base, diff);
}

export function isSameDay(a: Date, b: Date) {
  return formatDateKey(a) === formatDateKey(b);
}

export function recentDays(end: Date, count: number) {
  return Array.from({ length: count }, (_, index) => addDays(end, index - (count - 1)));
}

export function uid(prefix: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
