import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildReport } from '../lib/analyze';
import { formatDateKey, isSameDay, stripTime, uid } from '../lib/dates';
import { activeEntries as selectActive, takenOn } from '../lib/stats';
import { hasUnreadNotices, noticeIds } from '../lib/notices';
import { catalogWith, freshWelcome, loadState, saveState } from '../lib/storage';
import type { AlarmMap, ChatMessage, ConsultLink, Entry, Persisted, Product, Profile, Slot } from '../types';

export type Overlay =
  | { type: 'profile' }
  | { type: 'notices' }
  | { type: 'calendar' }
  | { type: 'register'; productId: string; slot?: Slot }
  | { type: 'add-time'; product: Product; slot?: Slot }
  | { type: 'slot'; slot: Slot; alarm?: boolean }
  | null;

interface AppValue {
  profile: Profile;
  setProfile: (patch: Partial<Profile>) => void;
  entries: Entry[];
  activeEntries: Entry[];
  laterEntries: Entry[];
  products: Product[];
  getProduct: (id: string) => Product | undefined;
  entryByProduct: (productId: string) => Entry | undefined;
  checks: Record<string, string[]>;
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  shiftDate: (days: number) => void;
  dateKey: string;
  isToday: boolean;
  report: ReturnType<typeof buildReport>;
  takenIds: string[];
  isTaken: (entryId: string) => boolean;
  toggleCheck: (entryId: string) => void;
  saveEntry: (input: {
    productId: string;
    slot: Slot;
    servings: number;
    replaceEntryId?: string;
  }) => 'created' | 'updated';
  removeEntry: (id: string, options?: { silent?: boolean }) => void;
  addCustom: (product: Product, slot: Slot, servings: number) => void;
  keepProduct: (product: Product) => void;
  removeCustom: (productId: string) => void;
  messages: Persisted['messages'];
  addExchange: (user: string, assistant: string, links?: ConsultLink[]) => void;
  clearMessages: () => void;
  clearEntries: () => void;
  toast: string | null;
  showToast: (message: string) => void;
  intakePop: number;
  overlay: Overlay;
  setOverlay: (overlay: Overlay) => void;
  alarms: AlarmMap;
  alarmFired: string[];
  setAlarm: (slot: Slot, time: string) => void;
  clearAlarm: (slot: Slot) => void;
  markAlarmFired: (key: string) => void;
  currentNoticeIds: string[];
  unreadNotices: boolean;
  markNoticesRead: () => void;
}

const Ctx = createContext<AppValue | null>(null);

function withoutIds(checks: Record<string, string[]>, ids: Set<string>) {
  const next: Record<string, string[]> = {};
  for (const [day, list] of Object.entries(checks)) {
    next[day] = list.filter((id) => !ids.has(id));
  }
  return next;
}

export function AppState({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Persisted>(() => loadState());
  const [selectedDate, setSelectedDateState] = useState(() => stripTime(new Date()));
  const [toast, setToast] = useState<string | null>(null);
  const [intakePop, setIntakePop] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);

  useEffect(() => {
    saveState(data);
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!intakePop) return;
    const timer = window.setTimeout(() => setIntakePop(0), 1100);
    return () => window.clearTimeout(timer);
  }, [intakePop]);

  const showToast = useCallback((message: string) => setToast(message), []);
  const dateKey = formatDateKey(selectedDate);
  const products = useMemo(() => catalogWith(data.customProducts), [data.customProducts]);
  const productMap = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const active = useMemo(() => selectActive(data.entries, dateKey), [data.entries, dateKey]);
  const laterEntries = useMemo(
    () => data.entries.filter((entry) => entry.startDate > dateKey),
    [data.entries, dateKey],
  );
  const report = useMemo(() => buildReport(active, products, data.profile.sex), [active, products, data.profile.sex]);
  const takenIds = useMemo(() => takenOn(data.checks, dateKey, active), [data.checks, dateKey, active]);
  const takenSet = useMemo(() => new Set(takenIds), [takenIds]);
  const remainingEntries = useMemo(
    () => active.filter((entry) => !takenSet.has(entry.id)),
    [active, takenSet],
  );
  const currentNoticeIds = useMemo(
    () => noticeIds({ dateKey, remaining: remainingEntries, report }),
    [dateKey, remainingEntries, report],
  );
  const unreadNotices = hasUnreadNotices(currentNoticeIds, data.noticeSeen);

  const setSelectedDate = useCallback((date: Date) => setSelectedDateState(stripTime(date)), []);
  const shiftDate = useCallback((days: number) => {
    setSelectedDateState((current) => {
      const next = stripTime(current);
      next.setDate(next.getDate() + days);
      return next;
    });
  }, []);

  const value: AppValue = {
    profile: data.profile,
    setProfile: (patch) => setData((current) => ({ ...current, profile: { ...current.profile, ...patch } })),
    entries: data.entries,
    activeEntries: active,
    laterEntries,
    products,
    getProduct: (id) => productMap.get(id),
    entryByProduct: (productId) => data.entries.find((entry) => entry.productId === productId),
    checks: data.checks,
    selectedDate,
    setSelectedDate,
    shiftDate,
    dateKey,
    isToday: isSameDay(selectedDate, new Date()),
    report,
    takenIds,
    isTaken: (entryId) => takenSet.has(entryId),
    toggleCheck: (entryId) => {
      const already = takenSet.has(entryId);
      setData((current) => {
        const list = new Set(current.checks[dateKey] ?? []);
        if (list.has(entryId)) list.delete(entryId);
        else list.add(entryId);
        return { ...current, checks: { ...current.checks, [dateKey]: [...list] } };
      });
      if (!already) setIntakePop((n) => n + 1);
      try {
        navigator.vibrate?.(10);
      } catch {
        /* 진동을 지원하지 않는 환경 */
      }
    },
    saveEntry: ({ productId, slot, servings, replaceEntryId }) => {
      if (replaceEntryId) {
        const exists = data.entries.some((entry) => entry.id === replaceEntryId);
        setData((current) => ({
          ...current,
          entries: current.entries.map((entry) =>
            entry.id === replaceEntryId ? { ...entry, productId, slot, servings } : entry,
          ),
        }));
        return exists ? 'updated' : 'created';
      }
      const existing = data.entries.find((entry) => entry.productId === productId && entry.slot === slot);
      setData((current) => {
        const found = current.entries.find((entry) => entry.productId === productId && entry.slot === slot);
        if (found) {
          return {
            ...current,
            entries: current.entries.map((entry) => (entry.id === found.id ? { ...entry, slot, servings } : entry)),
          };
        }
        const entry: Entry = { id: uid('e'), productId, slot, servings, startDate: dateKey };
        return { ...current, entries: [...current.entries, entry] };
      });
      return existing ? 'updated' : 'created';
    },
    removeEntry: (id, options) => {
      setData((current) => ({
        ...current,
        entries: current.entries.filter((entry) => entry.id !== id),
        checks: withoutIds(current.checks, new Set([id])),
      }));
      if (!options?.silent) showToast('목록에서 뺐어요');
    },
    addCustom: (product, slot, servings) => {
      const entry: Entry = { id: uid('e'), productId: product.id, slot, servings, startDate: dateKey };
      setData((current) => ({
        ...current,
        customProducts: [...current.customProducts.filter((item) => item.id !== product.id), product],
        entries: [...current.entries, entry],
      }));
    },
    keepProduct: (product) => {
      setData((current) => ({
        ...current,
        customProducts: [...current.customProducts.filter((item) => item.id !== product.id), product],
      }));
    },
    removeCustom: (productId) => {
      setData((current) => {
        const ids = new Set(current.entries.filter((entry) => entry.productId === productId).map((entry) => entry.id));
        return {
          ...current,
          customProducts: current.customProducts.filter((product) => product.id !== productId),
          entries: current.entries.filter((entry) => entry.productId !== productId),
          checks: withoutIds(current.checks, ids),
        };
      });
      showToast('직접 등록한 제품을 지웠어요');
    },
    messages: data.messages,
    addExchange: (user, assistant, links) => {
      setData((current) => ({
        ...current,
        messages: [
          ...current.messages,
          { id: uid('m'), role: 'user' as const, text: user },
          {
            id: uid('m'),
            role: 'assistant' as const,
            text: assistant,
            ...(links && links.length > 0 ? { links } : {}),
          },
        ].slice(-40) satisfies ChatMessage[],
      }));
    },
    clearMessages: () => {
      setData((current) => ({
        ...current,
        messages: [freshWelcome()],
      }));
      showToast('상담 기록을 지웠어요');
    },
    clearEntries: () => {
      setData((current) => ({
        ...current,
        entries: [],
        checks: {},
        profile: { ...current.profile, hideHint: true },
      }));
      showToast('등록한 영양제를 비웠어요');
    },
    toast,
    showToast,
    intakePop,
    overlay,
    setOverlay,
    alarms: data.alarms,
    alarmFired: data.alarmFired,
    setAlarm: (slot, time) => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
      setData((current) => ({ ...current, alarms: { ...current.alarms, [slot]: time } }));
    },
    clearAlarm: (slot) => {
      setData((current) => {
        const alarms = { ...current.alarms };
        delete alarms[slot];
        return { ...current, alarms };
      });
    },
    markAlarmFired: (key) => {
      setData((current) =>
        current.alarmFired.includes(key) ? current : { ...current, alarmFired: [...current.alarmFired, key].slice(-80) },
      );
    },
    currentNoticeIds,
    unreadNotices,
    markNoticesRead: () => {
      setData((current) => {
        const next = new Set(current.noticeSeen);
        for (const id of currentNoticeIds) next.add(id);
        const noticeSeen = [...next].slice(-120);
        if (noticeSeen.length === current.noticeSeen.length && noticeSeen.every((id, index) => id === current.noticeSeen[index])) {
          return current;
        }
        return { ...current, noticeSeen };
      });
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('앱 상태가 준비되지 않았어요.');
  return ctx;
}
