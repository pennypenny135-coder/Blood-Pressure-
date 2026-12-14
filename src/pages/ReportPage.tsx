import { useMemo, useState } from 'react';
import { differenceInCalendarDays, eachDayOfInterval, format, isSameDay, isValid, parse, parseISO, startOfDay, subDays } from 'date-fns';
import { zhHK } from 'date-fns/locale';
import BPChart from '../components/BPChart';
import CsvPanel from '../components/CsvPanel';
import { Button, Card, CategoryBadge, FieldError, FieldLabel, Segmented, SectionTitle, inputClass } from '../components/ui';
import { useProfiles } from '../hooks/useProfiles';
import { useReadings } from '../hooks/useReadings';
import { CATEGORY_META, CATEGORY_ORDER, classify } from '../lib/classify';
import type { Period, Reading } from '../lib/db';
import { average, categoryCounts, inRange, type Average } from '../lib/stats';
import { cn } from '../utils/cn';

const DATE_FMT = 'yyyy-MM-dd';
const MAX_DAYS = 90;

type Mode = '7' | 'custom';

function readingsFor(readings: Reading[], day: Date, period: Period): Reading[] {
  return readings
    .filter((r) => r.period === period && isSameDay(parseISO(r.datetime), day))
    .sort((a, b) => a.datetime.localeCompare(b.datetime));
}

function AvgBlock({ title, avg }: { title: string; avg: Average | null }) {
  if (!avg) {
    return (
      <div className="avoid-break rounded-xl border border-slate-300 p-3">
        <p className="text-sm font-semibold text-slate-600">{title}</p>
        <p className="text-2xl font-bold text-slate-400">—</p>
      </div>
    );
  }
  const category = classify(avg.systolic, avg.diastolic);
  const meta = CATEGORY_META[category];
  return (
    <div className="avoid-break rounded-xl border p-3" style={{ background: meta.soft, color: meta.ink, borderColor: meta.solid }}>
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-3xl font-extrabold tabular-nums">
        {avg.systolic}/{avg.diastolic}
      </p>
      <p className="text-sm font-medium">
        {avg.count} 次{avg.pulse !== null ? `・脈搏 ${avg.pulse}` : ''}・{meta.label}
      </p>
    </div>
  );
}

function Cell({ r }: { r?: Reading }) {
  if (!r) return <td className="border border-slate-300 px-2 py-1 text-center text-slate-400">—</td>;
  const category = classify(r.systolic, r.diastolic);
  const meta = CATEGORY_META[category];
  return (
    <td
      className="border border-slate-300 px-2 py-1 text-center align-middle"
      style={{ background: meta.soft, color: meta.ink }}
    >
      <div className="cell-main text-lg font-extrabold tabular-nums">
        {r.systolic}/{r.diastolic}
      </div>
      <div className="cell-sub text-xs font-medium">
        {format(parseISO(r.datetime), 'HH:mm')}・{meta.label}
        {r.pulse !== null ? `・脈${r.pulse}` : ''}
      </div>
    </td>
  );
}

export default function ReportPage() {
  const { active } = useProfiles();
  const { readings } = useReadings(active?.id ?? null);

  const today = startOfDay(new Date());
  const [mode, setMode] = useState<Mode>('7');
  const [from, setFrom] = useState(() => format(subDays(startOfDay(new Date()), 6), DATE_FMT));
  const [to, setTo] = useState(() => format(startOfDay(new Date()), DATE_FMT));

  const { start, end, rangeError } = useMemo(() => {
    const t = startOfDay(new Date());
    if (mode === '7') return { start: subDays(t, 6), end: t, rangeError: null as string | null };
    const s = parse(from, DATE_FMT, new Date());
    const e = parse(to, DATE_FMT, new Date());
    let err: string | null = null;
    if (!isValid(s) || !isValid(e)) err = '請揀開始同結束日期';
    else if (s > e) err = '開始日期要早過或等於結束日期';
    else if (e > t) err = '結束日期唔可以係未來';
    else if (differenceInCalendarDays(e, s) + 1 > MAX_DAYS) err = `日期範圍最多 ${MAX_DAYS} 日`;
    return { start: s, end: e, rangeError: err };
  }, [mode, from, to]);

  const inScope = useMemo(
    () => (rangeError ? [] : inRange(readings, start, end)),
    [readings, start, end, rangeError]
  );

  const days = useMemo(
    () => (rangeError ? [] : eachDayOfInterval({ start, end })),
    [start, end, rangeError]
  );

  const columns = useMemo(() => {
    let max = 2;
    for (const day of days) {
      max = Math.max(max, readingsFor(inScope, day, 'morning').length, readingsFor(inScope, day, 'evening').length);
    }
    return Math.min(max, 6);
  }, [days, inScope]);

  if (!active) return null;

  const overall = average(inScope);
  const morningAvg = average(inScope.filter((r) => r.period === 'morning'));
  const eveningAvg = average(inScope.filter((r) => r.period === 'evening'));
  const counts = categoryCounts(inScope);
  const rangeText = `${format(start, 'yyyy年M月d日')} 至 ${format(end, 'yyyy年M月d日')}`;

  const print = () => {
    const original = document.title;
    document.title = `血壓記錄報告-${active.name}-${format(start, 'yyyyMMdd')}-${format(end, 'yyyyMMdd')}`;
    const restore = () => {
      document.title = original;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  };

  const renderRow = (day: Date, period: Period) => {
    const list = readingsFor(inScope, day, period);
    const avg = average(list);
    const first = period === 'morning';
    return (
      <tr key={`${day.toISOString()}-${period}`} className={cn(!first && 'border-b-2 border-slate-500')}>
        {first && (
          <th
            rowSpan={2}
            scope="rowgroup"
            className="border border-slate-300 bg-slate-50 px-2 py-1 text-center align-middle text-base font-bold text-slate-900"
          >
            <div>{format(day, 'M/d')}</div>
            <div className="text-xs font-medium text-slate-600">{format(day, 'EEE', { locale: zhHK })}</div>
          </th>
        )}
        <th scope="row" className="border border-slate-300 bg-slate-50 px-2 py-1 text-center text-base font-semibold text-slate-800">
          {first ? '早上' : '夜晚'}
        </th>
        {Array.from({ length: columns }, (_, i) => (
          <Cell key={i} r={list[i]} />
        ))}
        <td className="border border-slate-300 px-2 py-1 text-center align-middle">
          {avg ? (
            <>
              <div className="cell-main text-lg font-bold tabular-nums">
                {avg.systolic}/{avg.diastolic}
              </div>
              <div className="cell-sub text-xs text-slate-600">{avg.count} 次</div>
            </>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </td>
      </tr>
    );
  };

  return (
    <>
      <div className="no-print">
        <h1 className="text-2xl font-extrabold text-teal-900">出報告</h1>
        <p className="text-base text-slate-600">整理成覆診時俾醫生睇嘅表格，可以列印或者儲存做 PDF。</p>
      </div>

      <Card className="no-print space-y-4">
        <Segmented
          label="報告範圍"
          value={mode}
          onChange={setMode}
          options={[
            { value: '7', label: '最近 7 日' },
            { value: 'custom', label: '自訂日期' },
          ]}
        />
        {mode === 'custom' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="r-from">由</FieldLabel>
              <input
                id="r-from"
                type="date"
                className={inputClass}
                value={from}
                max={format(today, DATE_FMT)}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="r-to">到</FieldLabel>
              <input
                id="r-to"
                type="date"
                className={inputClass}
                value={to}
                max={format(today, DATE_FMT)}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
          </div>
        )}
        <FieldError>{rangeError}</FieldError>
        <Button full className="min-h-14 text-lg" onClick={print} disabled={Boolean(rangeError)}>
          🖨 列印／儲存 PDF
        </Button>
      </Card>

      {rangeError ? null : (
        <article className="report-sheet rounded-2xl border border-slate-200 bg-white p-4 sm:p-6" aria-label="血壓記錄報告">
          <header className="avoid-break border-b-2 border-teal-700 pb-3">
            <h2 className="text-3xl font-extrabold text-teal-900">血壓記錄報告</h2>
            <dl className="mt-2 grid gap-x-6 gap-y-1 text-base sm:grid-cols-2">
              <div className="flex gap-2">
                <dt className="font-semibold text-slate-600">病人：</dt>
                <dd className="font-bold text-slate-900">{active.name}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold text-slate-600">日期範圍：</dt>
                <dd className="font-bold text-slate-900">{rangeText}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold text-slate-600">記錄數目：</dt>
                <dd className="font-bold text-slate-900">{inScope.length} 筆</dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold text-slate-600">製作日期：</dt>
                <dd className="font-bold text-slate-900">{format(new Date(), 'yyyy年M月d日')}</dd>
              </div>
            </dl>
          </header>

          <section className="avoid-break mt-4">
            <h3 className="mb-2 text-xl font-bold text-teal-900">平均值</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <AvgBlock title="整體平均" avg={overall} />
              <AvgBlock title="早上平均" avg={morningAvg} />
              <AvgBlock title="夜晚平均" avg={eveningAvg} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {CATEGORY_ORDER.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-sm font-bold"
                  style={{
                    background: CATEGORY_META[c].badgeBg,
                    color: CATEGORY_META[c].badgeText,
                    borderColor: CATEGORY_META[c].solid,
                  }}
                >
                  {CATEGORY_META[c].label} {counts[c]} 次
                </span>
              ))}
            </div>
          </section>

          <section className="mt-5">
            <h3 className="mb-2 text-xl font-bold text-teal-900">逐日記錄（早上／夜晚）</h3>
            <div className="report-scroll overflow-x-auto">
              <table className="report-table w-full min-w-[34rem] border-collapse text-left">
                <thead>
                  <tr className="bg-teal-700 text-white">
                    <th className="border border-teal-800 px-2 py-1.5 text-center text-base">日期</th>
                    <th className="border border-teal-800 px-2 py-1.5 text-center text-base">時段</th>
                    {Array.from({ length: columns }, (_, i) => (
                      <th key={i} className="border border-teal-800 px-2 py-1.5 text-center text-base">
                        第 {i + 1} 次
                      </th>
                    ))}
                    <th className="border border-teal-800 px-2 py-1.5 text-center text-base">平均</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <FragmentRows key={day.toISOString()}>
                      {renderRow(day, 'morning')}
                      {renderRow(day, 'evening')}
                    </FragmentRows>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              格內顯示：上壓／下壓、量度時間、分類、脈搏。顏色對應分類：
              {CATEGORY_ORDER.map((c) => `${CATEGORY_META[c].label}（${CATEGORY_META[c].range}）`).join('、')}。
            </p>
          </section>

          <section className="print-break-before mt-6">
            <h3 className="mb-2 text-xl font-bold text-teal-900">趨勢圖</h3>
            <BPChart readings={inScope} start={start} end={end} height={320} animate={false} />
            <div className="mt-4 flex flex-wrap gap-2">
              {CATEGORY_ORDER.map((c) => (
                <CategoryBadge key={c} category={c} />
              ))}
            </div>
            <p className="mt-6 border-t border-slate-300 pt-3 text-sm text-slate-600">
              本報告由血壓日誌根據使用者自行輸入嘅讀數整理，只作記錄用途，唔代替專業醫療建議。
            </p>
          </section>
        </article>
      )}

      <Card className="no-print">
        <SectionTitle>CSV 匯入／匯出</SectionTitle>
        <CsvPanel />
      </Card>
    </>
  );
}

function FragmentRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
