import { useMemo } from 'react';
import { format } from 'date-fns';
import { zhHK } from 'date-fns/locale';
import ReadingForm from '../components/ReadingForm';
import ReadingList from '../components/ReadingList';
import { Card, SectionTitle } from '../components/ui';
import { useProfiles } from '../hooks/useProfiles';
import { useReadings } from '../hooks/useReadings';
import { inRange } from '../lib/stats';

export default function RecordPage() {
  const { active } = useProfiles();
  const { readings } = useReadings(active?.id ?? null);

  const today = useMemo(() => {
    const now = new Date();
    return inRange(readings, now, now);
  }, [readings]);

  if (!active) return null;

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold text-teal-900">記低一筆</h1>
        <p className="text-base text-slate-600">為「{active.name}」記錄血壓</p>
      </div>
      <Card>
        <ReadingForm key={active.id} profileId={active.id} />
      </Card>
      <div>
        <SectionTitle>今日讀數（{format(new Date(), 'M月d日 EEEE', { locale: zhHK })}）</SectionTitle>
        <ReadingList readings={today} emptyText="今日未有記錄，量完記低佢啦。" />
      </div>
    </>
  );
}
