import type { ReactNode } from 'react';

interface IconProps {
  filled?: boolean;
}

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {children}
    </svg>
  );
}

export function IconHeart({ filled = false }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconCapsule() {
  return (
    <Svg>
      <rect x="3.5" y="8" width="17" height="8" rx="4" transform="rotate(-35 12 12)" />
      <path d="M9 7.2 16.8 16.8" />
    </Svg>
  );
}

export function IconPlus() {
  return (
    <Svg>
      <path d="M12 5v14M5 12h14" strokeWidth="2.2" />
    </Svg>
  );
}

export function IconChart() {
  return (
    <Svg>
      <path d="M5 19V10M12 19V5M19 19v-7" strokeLinecap="round" />
    </Svg>
  );
}

export function IconChat() {
  return (
    <Svg>
      <path d="M6 17.5 4 20V6.8A2.8 2.8 0 0 1 6.8 4h10.4A2.8 2.8 0 0 1 20 6.8v7.4a2.8 2.8 0 0 1-2.8 2.8H6z" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconBack() {
  return (
    <Svg>
      <path d="M15 5 8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function IconAlarm() {
  return (
    <Svg>
      <circle cx="12" cy="13" r="6.2" />
      <path d="M12 10.2V13l2 1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.4 6.2 4.6 4.4M17.6 6.2 19.4 4.4M8 20.2h8" strokeLinecap="round" />
    </Svg>
  );
}

export function IconBell() {
  return (
    <Svg>
      <path d="M6 16h12l-1.2-2.1V10a4.8 4.8 0 0 0-9.6 0v3.9L6 16z" strokeLinejoin="round" />
      <path d="M10 16a2 2 0 0 0 4 0" />
    </Svg>
  );
}

export function IconUser() {
  return (
    <Svg>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 19c1.4-2.6 3.6-3.8 6.5-3.8S16.1 16.4 18.5 19" strokeLinecap="round" />
    </Svg>
  );
}

export function IconCaret() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconForward() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSearch() {
  return (
    <Svg>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" strokeLinecap="round" />
    </Svg>
  );
}

export function IconClose() {
  return (
    <Svg>
      <path d="m7 7 10 10M17 7 7 17" strokeLinecap="round" />
    </Svg>
  );
}

export function IconCheck() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true">
      <path d="m5.5 12.5 4.2 4.2 8.8-9.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
