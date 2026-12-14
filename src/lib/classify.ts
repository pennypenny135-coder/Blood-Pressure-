// 血壓分類：純函數，方便單元測試。以收縮壓／舒張壓之中較高嘅級別定級。

export type Category = 'normal' | 'elevated' | 'stage1' | 'stage2' | 'crisis';

export interface CategoryMeta {
  key: Category;
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  range: string;
  /** 色條／圖表用嘅實色 */
  solid: string;
  /** 淺底色 */
  soft: string;
  /** 淺底上面嘅文字色 */
  ink: string;
  /** badge 背景／文字（危險用深底白字） */
  badgeBg: string;
  badgeText: string;
}

export const CATEGORY_ORDER: Category[] = ['normal', 'elevated', 'stage1', 'stage2', 'crisis'];

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  normal: {
    key: 'normal',
    level: 0,
    label: '正常',
    range: '低於 120 及 低於 80',
    solid: '#16a34a',
    soft: '#dcfce7',
    ink: '#14532d',
    badgeBg: '#dcfce7',
    badgeText: '#14532d',
  },
  elevated: {
    key: 'elevated',
    level: 1,
    label: '偏高',
    range: '120–139 或 80–89',
    solid: '#ea580c',
    soft: '#ffedd5',
    ink: '#7c2d12',
    badgeBg: '#ffedd5',
    badgeText: '#7c2d12',
  },
  stage1: {
    key: 'stage1',
    level: 2,
    label: '1 級高血壓',
    range: '140–159 或 90–99',
    solid: '#f87171',
    soft: '#fee2e2',
    ink: '#991b1b',
    badgeBg: '#fee2e2',
    badgeText: '#991b1b',
  },
  stage2: {
    key: 'stage2',
    level: 3,
    label: '2 級高血壓',
    range: '160–179 或 100–109',
    solid: '#dc2626',
    soft: '#fecaca',
    ink: '#7f1d1d',
    badgeBg: '#fecaca',
    badgeText: '#7f1d1d',
  },
  crisis: {
    key: 'crisis',
    level: 4,
    label: '危險',
    range: '180 或以上 或 110 或以上',
    solid: '#7f1d1d',
    soft: '#fca5a5',
    ink: '#450a0a',
    badgeBg: '#7f1d1d',
    badgeText: '#ffffff',
  },
};

export const CRISIS_WARNING =
  '讀數去到危險水平：建議即時坐低休息，再量多幾次；如果讀數持續咁高，或者有唔舒服，請即時求醫。';

const BY_LEVEL: Category[] = ['normal', 'elevated', 'stage1', 'stage2', 'crisis'];

export function systolicLevel(systolic: number): number {
  if (systolic >= 180) return 4;
  if (systolic >= 160) return 3;
  if (systolic >= 140) return 2;
  if (systolic >= 120) return 1;
  return 0;
}

export function diastolicLevel(diastolic: number): number {
  if (diastolic >= 110) return 4;
  if (diastolic >= 100) return 3;
  if (diastolic >= 90) return 2;
  if (diastolic >= 80) return 1;
  return 0;
}

/** 以較高嘅一個級別定級 */
export function classify(systolic: number, diastolic: number): Category {
  return BY_LEVEL[Math.max(systolicLevel(systolic), diastolicLevel(diastolic))];
}

export function categoryMeta(systolic: number, diastolic: number): CategoryMeta {
  return CATEGORY_META[classify(systolic, diastolic)];
}

export function isAbnormal(category: Category): boolean {
  return category !== 'normal';
}
