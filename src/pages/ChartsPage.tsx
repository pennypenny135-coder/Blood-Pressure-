import { useState } from 'react';
import { subDays } from 'date-fns';
import BPChart from '../components/BPChart';
import StatsCard from '../components/StatsCard';
import { Card, Segmented } from '../components/ui';
import { useProfiles } from '../hooks/useProfiles';
import { useReadings } from '../hooks/useReadings';
import { cn } from '../utils/cn';

type RangeKey = '7' | '30' | '90';

function Toggle({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'min-h-12 rounded-xl border-2 px-5 text-base font-semibold transition-colors',
        pressed ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-600'
      )}
    >
      {pressed ? '✓ ' : ''}
      {children}
    </button>
  );
}

export default function ChartsPage() {
  const { active } = useProfiles();
  const { readings } = useReadings(active?.id ?? null);
  const [range, setRange] = useState<RangeKey>('7');
  const [morning, setMorning] = useState(true);
  const [evening, setEvening] = useState(true);

  if (!active) return null;

  const end = new Date();
  const start = subDays(end, Number(range) - 1);

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold text-teal-900">睇圖</h1>
        <p className="text-base text-slate-600">「{active.name}」嘅血壓趨勢</p>
      </div>

      <Card className="space-y-4">
        <Segmented
          label="時間範圍"
          value={range}
          onChange={setRange}
          options={[
            { value: '7', label: '7 日' },
            { value: '30', label: '30 日' },
            { value: '90', label: '90 日' },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Toggle pressed={morning} onClick={() => setMorning((v) => !v)}>
            ☀ 朝早
          </Toggle>
          <Toggle pressed={evening} onClick={() => setEvening((v) => !v)}>
            🌙 夜晚
          </Toggle>
        </div>
        {!morning && !evening ? (
          <p className="rounded-xl bg-amber-50 p-3 text-base font-semibold text-amber-900">
            請最少開啟「朝早」或「夜晚」其中一個。
          </p>
        ) : (
          <BPChart readings={readings} start={start} end={end} showMorning={morning} showEvening={evening} height={300} />
        )}
      </Card>

      <StatsCard readings={readings} />
    </>
  );
}
