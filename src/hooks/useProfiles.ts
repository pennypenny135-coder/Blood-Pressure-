import { useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { createProfile, db, deleteProfile, renameProfile, type Profile } from '../lib/db';
import { updateSettings, useSettings } from '../lib/settings';

const EMPTY: Profile[] = [];

export function useProfiles() {
  const profiles = useLiveQuery(() => db.profiles.orderBy('createdAt').toArray(), []);
  const settings = useSettings();

  const list = profiles ?? EMPTY;
  const loading = profiles === undefined;
  const active = list.find((p) => p.id === settings.activeProfileId) ?? list[0] ?? null;

  const setActive = useCallback((id: string) => updateSettings({ activeProfileId: id }), []);

  const add = useCallback(async (name: string) => {
    const profile = await createProfile(name);
    updateSettings({ activeProfileId: profile.id });
    return profile;
  }, []);

  const rename = useCallback((id: string, name: string) => renameProfile(id, name), []);

  const remove = useCallback(
    async (id: string) => {
      await deleteProfile(id);
      if (settings.activeProfileId === id) updateSettings({ activeProfileId: null });
    },
    [settings.activeProfileId]
  );

  return { profiles: list, loading, active, setActive, add, rename, remove };
}
