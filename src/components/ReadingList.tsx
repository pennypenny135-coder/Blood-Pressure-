import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { zhHK } from 'date-fns/locale';
import { CATEGORY_META, CRISIS_WARNING, classify } from '../lib/classify';
import { deleteReading, type Reading } from '../lib/db';
import { groupByDay } from '../lib/stats';
import { ConfirmDialog, Modal } from './Dialog';
import ReadingForm from './ReadingForm';
import { Button, CategoryBadge } from './ui';

const PERIOD_LABEL = { morning: '早上', evening: '夜晚' } as const;
const ARM_LABEL = { left: '左手', right: '右手' } as const;
const POSTURE_LABEL = { sitting: '坐', lying: '卧' } as const;

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-slate-100 px-2 py-0.5 text-sm font-medium text-slate-700">{children}</span>;
}

interface Props {
  readings: Reading[];
  /** 按日分組（時間軸）；否則平面列表 */
  grouped?: boolean;
  emptyText?: string;
}

export default function ReadingList({ readings, grouped = false, emptyText = '未有記錄' }: Props) {
  const [editing, setEditing] = useState<Reading | null>(null);
  const [deleting, setDeleting] = useState<Reading | null>(null);
  const [busy, setBusy] = useState(false);
  const [visibleDays, setVisibleDays] = useState(30);

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteReading(deleting.id);
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const renderItem = (r: Reading) => {
    const category = classify(r.systolic, r.diastolic);
    const meta = CATEGORY_META[category];
    const d = parseISO(r.datetime);
    return (
      <li
        key={r.id}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
        style={{ borderLeft: `10px solid ${meta.solid}` }}
      >
        <div className="p-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-extrabold tabular-nums text-slate-900">
              {r.systolic}/{r.diastolic}
            </span>
            <span className="text-sm text-slate-500">mmHg</span>
            {r.pulse !== null && <span className="text-base font-semibold text-slate-700">♥ {r.pulse}</span>}
            <CategoryBadge category={category} className="ml-auto" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-slate-800">{format(d, 'HH:mm')}</span>
            <Chip>{PERIOD_LABEL[r.period]}</Chip>
            <Chip>{ARM_LABEL[r.arm]}</Chip>
            <Chip>{POSTURE_LABEL[r.posture]}</Chip>
          </div>
          {r.note && <p className="mt-2 break-words text-base text-slate-700">📝 {r.note}</p>}
          {category === 'crisis' && (
            <p className="mt-2 rounded-lg bg-red-900 p-2 text-base font-semibold text-white">⚠ {CRISIS_WARNING}</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-2">
          <Button variant="secondary" onClick={() => setEditing(r)} aria-label={`編輯 ${format(d, 'HH:mm')} 嘅記錄`}>
            編輯
          </Button>
          <Button
            variant="secondary"
            className="border-red-300 text-red-700 hover:bg-red-50"
            onClick={() => setDeleting(r)}
            aria-label={`刪除 ${format(d, 'HH:mm')} 嘅記錄`}
          >
            刪除
          </Button>
        </div>
      </li>
    );
  };

  let body: React.ReactNode;
  if (readings.length === 0) {
    body = (
      <div className="rounded-2xl border-2 border-dashed border-teal-200 bg-white px-4 py-8 text-center text-lg font-semibold text-slate-600">
        {emptyText}
      </div>
    );
  } else if (grouped) {
    const groups = groupByDay(readings);
    const shown = groups.slice(0, visibleDays);
    body = (
      <div className="space-y-6">
        {shown.map((g) => (
          <section key={g.key} aria-label={format(g.date, 'yyyy年M月d日')}>
            <h3 className="mb-2 flex flex-wrap items-baseline gap-2 text-lg font-bold text-teal-900">
              {format(g.date, 'M月d日 EEEE', { locale: zhHK })}
              <span className="text-sm font-medium text-slate-500">{g.items.length} 筆</span>
            </h3>
            <ul className="space-y-3">{g.items.map(renderItem)}</ul>
          </section>
        ))}
        {groups.length > shown.length && (
          <Button variant="secondary" full onClick={() => setVisibleDays((n) => n + 30)}>
            載入更早嘅記錄
          </Button>
        )}
      </div>
    );
  } else {
    body = <ul className="space-y-3">{readings.map(renderItem)}</ul>;
  }

  return (
    <>
      {body}
      {editing && (
        <Modal title="編輯記錄" onClose={() => setEditing(null)}>
          <ReadingForm
            profileId={editing.profileId}
            initial={editing}
            onSaved={() => setEditing(null)}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title="刪除呢筆記錄？"
          message={
            <p>
              {format(parseISO(deleting.datetime), 'M月d日 HH:mm')}　
              <strong>
                {deleting.systolic}/{deleting.diastolic}
              </strong>
              <br />
              刪除後唔可以還原。
            </p>
          }
          confirmLabel="確定刪除"
          busy={busy}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
