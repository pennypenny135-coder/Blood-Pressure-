// 只將「設定」放喺 localStorage（唔含任何血壓讀數）
import { useSyncExternalStore } from 'react';

export type Slot = 'morning' | 'evening';

export interface Settings {
  activeProfileId: string | null;
  introSeen: boolean;
  reminder: { enabled: boolean; morning: string; evening: string };
  /** 每個時段最後一次彈出系統通知嘅日期 yyyy-MM-dd */
  notified: Partial<Record<Slot, string>>;
  /** 每個時段最後一次收埋 banner 嘅日期 yyyy-MM-dd */
  dismissed: Partial<Record<Slot, string>>;
  installDismissed: boolean;
}

const KEY = 'bp-log:settings:v1';

const DEFAULTS: Settings = {
  activeProfileId: null,
  introSeen: false,
  reminder: { enabled: true, morning: '08:00', evening: '21:00' },
  notified: {},
  dismissed: {},
  installDismissed: false,
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULTS,
      ...parsed,
      reminder: { ...DEFAULTS.reminder, ...(parsed.reminder ?? {}) },
      notified: { ...(parsed.notified ?? {}) },
      dismissed: { ...(parsed.dismissed ?? {}) },
    };
  } catch {
    return DEFAULTS;
  }
}

let current: Settings = load();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* 私隱模式／容量滿：設定只留喺記憶體 */
  }
}

export function getSettings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings> | ((s: Settings) => Settings)): void {
  current = typeof patch === 'function' ? patch(current) : { ...current, ...patch };
  persist();
  emit();
}

export function resetSettings(): void {
  current = DEFAULTS;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      current = load();
      emit();
    }
  });
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}
