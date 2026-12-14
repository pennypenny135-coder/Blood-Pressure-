// 錄入驗證：純函數

export const LIMITS = {
  systolic: { min: 30, max: 300 },
  diastolic: { min: 20, max: 200 },
  pulse: { min: 20, max: 250 },
  noteMax: 50,
} as const;

export interface ReadingDraft {
  datetime: Date | null;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  note: string;
}

export type ReadingErrors = Partial<Record<'datetime' | 'systolic' | 'diastolic' | 'pulse' | 'note', string>>;

function checkNumber(
  value: number | null,
  min: number,
  max: number,
  label: string,
  required: boolean
): string | undefined {
  if (value === null) return required ? `請輸入${label}` : undefined;
  if (!Number.isFinite(value)) return `${label}要係數字`;
  if (!Number.isInteger(value)) return `${label}要係整數`;
  if (value < min || value > max) return `${label}要喺 ${min}–${max} 之間`;
  return undefined;
}

/** toleranceMs：容許時鐘誤差（匯入用） */
export function validateReading(draft: ReadingDraft, now: Date = new Date(), toleranceMs = 0): ReadingErrors {
  const errors: ReadingErrors = {};

  if (!draft.datetime || Number.isNaN(draft.datetime.getTime())) {
    errors.datetime = '請選擇日期同時間';
  } else if (draft.datetime.getTime() > now.getTime() + toleranceMs) {
    errors.datetime = '日期時間唔可以係未來';
  }

  const sysErr = checkNumber(draft.systolic, LIMITS.systolic.min, LIMITS.systolic.max, '收縮壓', true);
  if (sysErr) errors.systolic = sysErr;

  const diaErr = checkNumber(draft.diastolic, LIMITS.diastolic.min, LIMITS.diastolic.max, '舒張壓', true);
  if (diaErr) errors.diastolic = diaErr;

  if (!sysErr && !diaErr && draft.systolic !== null && draft.diastolic !== null && draft.systolic <= draft.diastolic) {
    errors.systolic = '收縮壓（上壓）要高過舒張壓（下壓）';
  }

  const pulseErr = checkNumber(draft.pulse, LIMITS.pulse.min, LIMITS.pulse.max, '脈搏', false);
  if (pulseErr) errors.pulse = pulseErr;

  if (draft.note.trim().length > LIMITS.noteMax) {
    errors.note = `備註最多 ${LIMITS.noteMax} 字`;
  }

  return errors;
}

export function hasErrors(errors: ReadingErrors): boolean {
  return Object.keys(errors).length > 0;
}
