import { useApp } from '../state/AppState';
import { formatKorean } from '../lib/dates';

export function DateStepper() {
  const { selectedDate, shiftDate, isToday, setSelectedDate } = useApp();
  return (
    <div className="date-step">
      <button type="button" onClick={() => shiftDate(-1)} aria-label="이전 날">
        ‹
      </button>
      <button type="button" className="date-step-label" onClick={() => setSelectedDate(new Date())}>
        {formatKorean(selectedDate)}
        {isToday ? ' · 오늘' : ''}
      </button>
      <button type="button" onClick={() => shiftDate(1)} aria-label="다음 날">
        ›
      </button>
    </div>
  );
}
