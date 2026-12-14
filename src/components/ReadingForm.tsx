import { useMemo, useRef, useState, type FormEvent } from 'react';
import { format, parseISO } from 'date-fns';
import { addReading, updateReading, type Arm, type Period, type Posture, type Reading } from '../lib/db';
import { CATEGORY_META, CRISIS_WARNING, classify } from '../lib/classify';
import { LIMITS, hasErrors, validateReading, type ReadingErrors } from '../lib/validate';
import { Button, CategoryBadge, FieldError, FieldLabel, Segmented, inputClass } from './ui';
import { cn } from '../utils/cn';

const DT_FORMAT = "yyyy-MM-dd'T'HH:mm";

function inferPeriod(d: Date): Period {
  return d.getHours() < 12 ? 'morning' : 'evening';
}

function toNum(s: string): number | null {
  const t = s.trim();
  return t === '' ? null : Number(t);
}

interface Props {
  profileId: string;
  initial?: Reading;
  onSaved?: (reading: Reading | null) => void;
  onCancel?: () => void;
}

type FieldKey = keyof ReadingErrors;

export default function ReadingForm({ profileId, initial, onSaved, onCancel }: Props) {
  const editing = Boolean(initial);
  const formRef = useRef<HTMLFormElement>(null);

  const [datetime, setDatetime] = useState(() => format(initial ? parseISO(initial.datetime) : new Date(), DT_FORMAT));
  const [systolic, setSystolic] = useState(initial ? String(initial.systolic) : '');
  const [diastolic, setDiastolic] = useState(initial ? String(initial.diastolic) : '');
  const [pulse, setPulse] = useState(initial?.pulse != null ? String(initial.pulse) : '');
  const [period, setPeriod] = useState<Period>(initial?.period ?? inferPeriod(new Date()));
  const [periodTouched, setPeriodTouched] = useState(editing);
  const [arm, setArm] = useState<Arm>(initial?.arm ?? 'left');
  const [posture, setPosture] = useState<Posture>(initial?.posture ?? 'sitting');
  const [note, setNote] = useState(initial?.note ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<{ sys: number; dia: number } | null>(null);

  const parsedDate = useMemo(() => (datetime ? new Date(datetime) : null), [datetime]);
  const sysNum = toNum(systolic);
  const diaNum = toNum(diastolic);

  const errors = validateReading({
    datetime: parsedDate,
    systolic: sysNum,
    diastolic: diaNum,
    pulse: toNum(pulse),
    note,
  });

  const show = (k: FieldKey) => (submitted || touched[k] ? errors[k] : undefined);
  const touch = (k: FieldKey) => () => setTouched((t) => ({ ...t, [k]: true }));

  const previewable =
    sysNum !== null &&
    diaNum !== null &&
    !errors.systolic &&
    !errors.diastolic;
  const category = previewable ? classify(sysNum, diaNum) : null;
  const meta = category ? CATEGORY_META[category] : null;

  const onDatetimeChange = (value: string) => {
    setDatetime(value);
    const d = new Date(value);
    if (!periodTouched && !Number.isNaN(d.getTime())) setPeriod(inferPeriod(d));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setLastSaved(null);
    setSubmitted(true);
    if (hasErrors(errors) || !parsedDate || sysNum === null || diaNum === null) {
      window.setTimeout(() => {
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      }, 0);
      return;
    }
    setSaving(true);
    try {
      const input = {
        profileId,
        datetime: parsedDate.toISOString(),
        systolic: sysNum,
        diastolic: diaNum,
        pulse: toNum(pulse),
        period,
        arm,
        posture,
        note: note.trim() === '' ? null : note.trim(),
      };
      if (initial) {
        await updateReading(initial.id, input);
        onSaved?.(null);
      } else {
        const saved = await addReading(input);
        setLastSaved({ sys: saved.systolic, dia: saved.diastolic });
        setSystolic('');
        setDiastolic('');
        setPulse('');
        setNote('');
        setSubmitted(false);
        setTouched({});
        const now = new Date();
        setDatetime(format(now, DT_FORMAT));
        if (!periodTouched) setPeriod(inferPeriod(now));
        onSaved?.(saved);
        formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    } catch {
      setSaveError('儲存失敗，請再試一次。（如果用緊私隱瀏覽模式，可能無法儲存資料）');
    } finally {
      setSaving(false);
    }
  };

  const invalidProps = (k: FieldKey) => ({
    'aria-invalid': show(k) ? (true as const) : undefined,
    'aria-describedby': show(k) ? `err-${k}` : undefined,
  });

  const bigInput = (k: FieldKey) =>
    cn(inputClass, 'h-16 text-3xl font-bold', show(k) && 'border-red-600 bg-red-50');

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-5">
      {lastSaved && (
        <div
          role="status"
          className="rounded-xl border-2 border-teal-600 bg-teal-50 p-3 text-base font-semibold text-teal-900"
        >
          ✓ 已記低 {lastSaved.sys}/{lastSaved.dia}（{CATEGORY_META[classify(lastSaved.sys, lastSaved.dia)].label}）
        </div>
      )}

      <div>
        <FieldLabel htmlFor="f-datetime">日期同時間</FieldLabel>
        <input
          id="f-datetime"
          type="datetime-local"
          className={cn(inputClass, show('datetime') && 'border-red-600 bg-red-50')}
          value={datetime}
          max={format(new Date(), DT_FORMAT)}
          onChange={(e) => onDatetimeChange(e.target.value)}
          onBlur={touch('datetime')}
          required
          {...invalidProps('datetime')}
        />
        <FieldError id="err-datetime">{show('datetime')}</FieldError>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel htmlFor="f-sys">收縮壓（上壓）</FieldLabel>
          <input
            id="f-sys"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="例如 120"
            className={bigInput('systolic')}
            value={systolic}
            onChange={(e) => setSystolic(e.target.value)}
            onBlur={touch('systolic')}
            {...invalidProps('systolic')}
          />
        </div>
        <div>
          <FieldLabel htmlFor="f-dia">舒張壓（下壓）</FieldLabel>
          <input
            id="f-dia"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="例如 80"
            className={bigInput('diastolic')}
            value={diastolic}
            onChange={(e) => setDiastolic(e.target.value)}
            onBlur={touch('diastolic')}
            {...invalidProps('diastolic')}
          />
        </div>
        <div className="col-span-2 -mt-2 space-y-1 empty:hidden">
          <FieldError id="err-systolic">{show('systolic')}</FieldError>
          <FieldError id="err-diastolic">{show('diastolic')}</FieldError>
        </div>
      </div>

      <div
        aria-live="polite"
        className="rounded-2xl border-2 p-3"
        style={
          meta
            ? { background: meta.soft, borderColor: meta.solid, color: meta.ink }
            : { background: '#f8fafc', borderColor: '#cbd5e1', color: '#475569' }
        }
      >
        {meta && category ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl font-extrabold">{meta.label}</span>
              <CategoryBadge category={category} />
            </div>
            <p className="mt-1 text-base">參考範圍：{meta.range}（以較高嘅一項定級）</p>
            {category === 'crisis' && <p className="mt-2 text-base font-bold">⚠ {CRISIS_WARNING}</p>}
          </>
        ) : (
          <p className="text-base">輸入上壓同下壓後，會即時顯示血壓分類。</p>
        )}
      </div>

      <div>
        <FieldLabel htmlFor="f-pulse">脈搏（每分鐘，可唔填）</FieldLabel>
        <input
          id="f-pulse"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          placeholder="例如 72"
          className={cn(inputClass, 'text-xl font-semibold', show('pulse') && 'border-red-600 bg-red-50')}
          value={pulse}
          onChange={(e) => setPulse(e.target.value)}
          onBlur={touch('pulse')}
          {...invalidProps('pulse')}
        />
        <FieldError id="err-pulse">{show('pulse')}</FieldError>
      </div>

      <div>
        <p className="mb-1.5 text-base font-semibold text-slate-800">時段</p>
        <Segmented
          label="時段"
          value={period}
          onChange={(v) => {
            setPeriod(v);
            setPeriodTouched(true);
          }}
          options={[
            { value: 'morning', label: '☀ 早上' },
            { value: 'evening', label: '🌙 夜晚' },
          ]}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-base font-semibold text-slate-800">手臂</p>
          <Segmented
            label="手臂"
            value={arm}
            onChange={setArm}
            options={[
              { value: 'left', label: '左手' },
              { value: 'right', label: '右手' },
            ]}
          />
        </div>
        <div>
          <p className="mb-1.5 text-base font-semibold text-slate-800">姿勢</p>
          <Segmented
            label="姿勢"
            value={posture}
            onChange={setPosture}
            options={[
              { value: 'sitting', label: '坐' },
              { value: 'lying', label: '卧' },
            ]}
          />
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="f-note">備註（可唔填）</FieldLabel>
        <input
          id="f-note"
          type="text"
          maxLength={LIMITS.noteMax}
          placeholder="例如：食完藥後、行完樓梯"
          className={cn(inputClass, show('note') && 'border-red-600 bg-red-50')}
          value={note}
          onChange={(e) => setNote(e.target.value.replace(/[\r\n]+/g, ' '))}
          onBlur={touch('note')}
          {...invalidProps('note')}
        />
        <div className="mt-1 flex justify-between gap-2">
          <FieldError id="err-note">{show('note')}</FieldError>
          <span className="ml-auto text-sm text-slate-500" aria-live="off">
            {note.length}/{LIMITS.noteMax}
          </span>
        </div>
      </div>

      {saveError && <FieldError>{saveError}</FieldError>}
      {submitted && hasErrors(errors) && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-base font-semibold text-red-800">
          請先修正紅色標示嘅欄位，先可以儲存。
        </p>
      )}

      <div className={cn('grid gap-3', editing ? 'grid-cols-2' : 'grid-cols-1')}>
        {editing && onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            取消
          </Button>
        )}
        <Button type="submit" disabled={saving} className="min-h-14 text-lg">
          {saving ? '儲存緊…' : editing ? '儲存修改' : '記低一筆'}
        </Button>
      </div>
    </form>
  );
}
