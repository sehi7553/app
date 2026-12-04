import type { Entry } from '../types';
import type { Report } from './analyze';

export function noticeIds(input: {
  dateKey: string;
  remaining: Entry[];
  report: Pick<Report, 'combos' | 'high'>;
}) {
  const ids: string[] = [];
  if (input.remaining.length > 0) ids.push(`remain:${input.dateKey}`);
  for (const combo of input.report.combos) ids.push(`combo:${combo.id}`);
  for (const item of input.report.high) ids.push(`high:${item.key}`);
  return ids;
}

export function hasUnreadNotices(current: string[], seen: string[]) {
  if (current.length === 0) return false;
  const known = new Set(seen);
  return current.some((id) => !known.has(id));
}
