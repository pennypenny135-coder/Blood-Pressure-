import { useMemo } from 'react';
import { CATEGORY_META, CATEGORY_ORDER, classify } from '../lib/classify';
import type { Reading } from '../lib/db';
import { summarize, type Average } from '../lib/stats';
import { Card, CategoryBadge, SectionTitle } from './ui';

function AvgBlock({ title, avg }: { title: string; avg: Average | null }) {
  if (!avg) {
    return (
      <div className="rounded-xl bg-slate-50 p-3">
        <p className="text-base font-semibold text-slate-600">{title}</p>
        <p className="mt-1 text-2xl font-bold text-slate-400">—</p>
        <p className="text-sm text-slate-500">未有記錄</p>
      </div>
    );
  }
  const category = classify(avg.systolic, avg.diastolic);
  const meta = CATEGORY_META[category];
  return (
    <div className="rounded-xl p-3" style={{ background: meta.soft, color: meta.ink }}>
      <p className="text-base font-semibold">{title}</p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums">
        {avg.systolic}/{avg.diastolic}
      </p>
      <p className="text-sm font-medium">
        {avg.count} 次{avg.pulse !== null ? `・脈搏 ${avg.pulse}` : ''}
      </p>
      <CategoryBadge category={category} className="mt-1" />
    </div>
  );
}

export default function StatsCard({ readings }: { readings: Reading[] }) {
  const summary = useMemo(() => summarize(readings), [readings]);

  return (
    <Card>
      <SectionTitle>最近 7 日統計</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        <AvgBlock title="7 日平均" avg={summary.last7} />
        <AvgBlock title="早上平均" avg={summary.morning} />
        <AvgBlock title="夜晚平均" avg={summary.evening} />
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 p-3">
        <p className="text-base font-semibold text-slate-800">
          異常次數：
          <span className="text-2xl font-extrabold tabular-nums text-slate-900"> {summary.abnormal} </span>
          次（共 {summary.total} 次）
        </p>
        <p className="text-sm text-slate-500">「異常」即係唔屬於「正常」類別嘅讀數。</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORY_ORDER.map((c) => (
            <span
              key={c}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold"
              style={{
                background: CATEGORY_META[c].badgeBg,
                color: CATEGORY_META[c].badgeText,
                borderColor: CATEGORY_META[c].solid,
              }}
            >
              {CATEGORY_META[c].label}
              <span className="text-base tabular-nums">{summary.counts[c]}</span>
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
