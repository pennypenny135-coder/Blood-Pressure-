import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Reading } from '../lib/db';

const EMPTY: Reading[] = [];

/** 指定檔案嘅全部讀數，新→舊 */
export function useReadings(profileId: string | null) {
  const readings = useLiveQuery(
    async () => {
      if (!profileId) return EMPTY;
      const list = await db.readings.where('profileId').equals(profileId).toArray();
      return list.sort((a, b) => b.datetime.localeCompare(a.datetime));
    },
    [profileId]
  );
  return { readings: readings ?? EMPTY, loading: readings === undefined };
}
