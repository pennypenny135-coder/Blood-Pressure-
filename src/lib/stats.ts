import { endOfDay, format, startOfDay, subDays, parseISO } from 'date-fns';
import { CATEGORY_ORDER, classify, isAbnormal, type Category } from './classify';
import type { Reading } from './db';

export interface Average {
  count: number;
  systolic: number;
  diastolic: number;
  pulse: number | null;
}

export type CategoryCounts = Record<Category, number>;

export interface Summary {
  last7: Average | null;
  morning: Average | null;
  evening: Average | null;
  counts: CategoryCounts;
  total: number;
  abnormal: number;
}

export function average(readings: Reading[]): Average | null {
  if (readings.length === 0) return null;
  const n = readings.length;
  const sys = readings.reduce((s, r) => s + r.systolic, 0);
  const dia = readings.reduce((s, r) => s + r.diastolic, 0);
  const pulses = readings.filter((r) => r.pulse !== null).map((r) => r.pulse as number);
  return {
    count: n,
    systolic: Math.round(sys / n),
    diastolic: Math.round(dia / n),
    pulse: pulses.length ? Math.round(pulses.reduce((s, p) => s + p, 0) / pulses.length) : null,
  };
}

export function emptyCounts(): CategoryCounts {
  return { normal: 0, elevated: 0, stage1: 0, stage2: 0, crisis: 0 };
}

export function categoryCounts(readings: Reading[]): CategoryCounts {
  const counts = emptyCounts();
  for (const r of readings) counts[classify(r.systolic, r.diastolic)] += 1;
  return counts;
}

export function abnormalCount(counts: CategoryCounts): number {
  return CATEGORY_ORDER.filter(isAbnormal).reduce((s, c) => s + counts[c], 0);
}

/** 包含 start 當日 00:00 至 end 當日 23:59:59 */
export function inRange(readings: Reading[], start: Date, end: Date): Reading[] {
  const s = startOfDay(start).getTime();
  const e = endOfDay(end).getTime();
  return readings.filter((r) => {
    const t = parseISO(r.datetime).getTime();
    return t >= s && t <= e;
  });
}

/** 最近 n 日（包括今日） */
export function lastNDays(readings: Reading[], n: number, now: Date = new Date()): Reading[] {
  return inRange(readings, subDays(now, n - 1), now);
}

export function summarize(readings: Reading[], now: Date = new Date()): Summary {
  const recent = lastNDays(readings, 7, now);
  const counts = categoryCounts(recent);
  return {
    last7: average(recent),
    morning: average(recent.filter((r) => r.period === 'morning')),
    evening: average(recent.filter((r) => r.period === 'evening')),
    counts,
    total: recent.length,
    abnormal: abnormalCount(counts),
  };
}

export interface DayGroup {
  key: string;
  date: Date;
  items: Reading[];
}

/** 按本地日期分組；輸入需要已按時間新→舊排序 */
export function groupByDay(readings: Reading[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const r of readings) {
    const d = parseISO(r.datetime);
    const key = format(d, 'yyyy-MM-dd');
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(r);
    } else {
      groups.push({ key, date: startOfDay(d), items: [r] });
    }
  }
  return groups;
}
