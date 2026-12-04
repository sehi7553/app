import type { ReactNode } from 'react';

const TIP_PHRASES = [
  '같은 시간대',
  '시간이 나뉘어',
  '먹는 시간이 다르게',
  '2시간 이상',
  '2시간',
  '간격을 유지하면',
  '간격을 두고',
  '그 간격을',
  '시간을 나눠',
  '나눠 보세요',
  '나누는 편이',
  '흡수를 방해',
  '경쟁할 수',
  '전문가와 확인',
  '고용량',
  '구리 섭취',
  '상한',
];

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function EmphasizedText({
  text,
  names = [],
  phrases,
}: {
  text: string;
  names?: string[];
  /** 지정하면 TIP_PHRASES 대신 이 목록만 강조합니다. */
  phrases?: string[];
}) {
  const highlights = [...new Set([...(phrases ?? TIP_PHRASES), ...names])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (highlights.length === 0) return <>{text}</>;

  const pattern = new RegExp(`(${highlights.map(escapeRegExp).join('|')})`, 'g');
  const nameSet = new Set(names);
  const parts = text.split(pattern);
  const nodes: ReactNode[] = [];

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (!part) continue;
    if (highlights.includes(part)) {
      nodes.push(
        <strong key={`${i}-${part}`} className={nameSet.has(part) ? 'em-name' : 'em-tip'}>
          {part}
        </strong>,
      );
    } else {
      nodes.push(part);
    }
  }

  return <span className="em-text">{nodes}</span>;
}
