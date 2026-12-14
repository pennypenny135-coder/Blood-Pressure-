import ReadingList from '../components/ReadingList';
import StatsCard from '../components/StatsCard';
import { useProfiles } from '../hooks/useProfiles';
import { useReadings } from '../hooks/useReadings';

export default function HistoryPage() {
  const { active } = useProfiles();
  const { readings } = useReadings(active?.id ?? null);

  if (!active) return null;

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold text-teal-900">歷史記錄</h1>
        <p className="text-base text-slate-600">
          「{active.name}」共 {readings.length} 筆，由新到舊
        </p>
      </div>
      <StatsCard readings={readings} />
      <ReadingList readings={readings} grouped emptyText="未有任何記錄，去「記錄」頁記低第一筆啦。" />
    </>
  );
}
