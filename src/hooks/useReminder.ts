import { useCallback, useEffect, useMemo, useState } from 'react';
import { format, isSameDay, parseISO, set } from 'date-fns';
import { permissionState, reminderText, showNotification } from '../lib/notification';
import { updateSettings, useSettings, type Slot } from '../lib/settings';
import { useReadings } from './useReadings';

/** 過咗提醒時間幾耐之內仍然視為「到時間」 */
const WINDOW_MS = 3 * 60 * 60 * 1000;
const SLOTS: Slot[] = ['morning', 'evening'];

function slotTime(time: string, now: Date): Date {
  const [h, m] = time.split(':').map((n) => Number(n));
  return set(now, { hours: Number.isFinite(h) ? h : 0, minutes: Number.isFinite(m) ? m : 0, seconds: 0, milliseconds: 0 });
}

/**
 * 每日提醒：
 * - 有通知權限 → 到時間彈系統通知（每個時段每日一次）
 * - 冇權限／唔支援 → 回傳 bannerSlots，由 Layout 顯示 in-app banner
 * 已經記低該時段讀數就唔會提醒。
 */
export function useReminder(profileId: string | null) {
  const settings = useSettings();
  const { readings } = useReadings(profileId);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', tick);
    };
  }, []);

  const today = format(now, 'yyyy-MM-dd');
  const { enabled, morning, evening } = settings.reminder;

  const dueSlots = useMemo(() => {
    if (!enabled || !profileId) return [] as Slot[];
    const times: Record<Slot, string> = { morning, evening };
    return SLOTS.filter((slot) => {
      const diff = now.getTime() - slotTime(times[slot], now).getTime();
      if (diff < 0 || diff > WINDOW_MS) return false;
      const done = readings.some((r) => r.period === slot && isSameDay(parseISO(r.datetime), now));
      return !done;
    });
  }, [enabled, profileId, morning, evening, now, readings]);

  const granted = permissionState() === 'granted';

  useEffect(() => {
    if (!granted) return;
    for (const slot of dueSlots) {
      if (settings.notified[slot] === today) continue;
      updateSettings((s) => ({ ...s, notified: { ...s.notified, [slot]: today } }));
      const text = reminderText(slot);
      void showNotification(text.title, text.body, `bp-${slot}`).then((ok) => {
        if (!ok) updateSettings((s) => ({ ...s, notified: { ...s.notified, [slot]: undefined } }));
      });
    }
  }, [dueSlots, granted, settings.notified, today]);

  const bannerSlots = useMemo(
    () =>
      dueSlots.filter((slot) => {
        if (settings.dismissed[slot] === today) return false;
        // 有權限而且已經彈過通知 → 唔使 banner
        if (granted && settings.notified[slot] === today) return false;
        return true;
      }),
    [dueSlots, settings.dismissed, settings.notified, granted, today]
  );

  const dismiss = useCallback(
    (slot: Slot) => updateSettings((s) => ({ ...s, dismissed: { ...s.dismissed, [slot]: today } })),
    [today]
  );

  return { bannerSlots, dismiss };
}
