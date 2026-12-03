import type { Entry } from '../types';
import { addDays, formatDateKey, recentDays, weekdayLabel } from './dates';

export interface DayStat {
  key: string;
  date: Date;
  label: string;
  taken: number;
  total: number;
  ratio: number;
}

export function activeEntries(entries: Entry[], dateKey: string) {
  return entries.filter((entry) => entry.startDate <= dateKey);
}

export function takenOn(checks: Record<string, string[]>, dateKey: string, entries: Entry[]) {
  const ids = new Set(entries.map((entry) => entry.id));
  return (checks[dateKey] ?? []).filter((id) => ids.has(id));
}

export function windowStats(checks: Record<string, string[]>, entries: Entry[], end: Date) {
  const build = (day: Date): DayStat => {
    const key = formatDateKey(day);
    const active = activeEntries(entries, key);
    const taken = takenOn(checks, key, active).length;
    return {
      key,
      date: day,
      label: weekdayLabel(day),
      taken,
      total: active.length,
      ratio: active.length ? taken / active.length : 0,
    };
  };
  const days = recentDays(end, 7).map(build);
  const prevDays = recentDays(addDays(end, -7), 7).map(build);
  const totalTaken = days.reduce((sum, day) => sum + day.taken, 0);
  const possible = days.reduce((sum, day) => sum + day.total, 0);
  const prevTaken = prevDays.reduce((sum, day) => sum + day.taken, 0);
  return {
    days,
    totalTaken,
    prevTaken,
    rate: possible ? totalTaken / possible : 0,
  };
}
