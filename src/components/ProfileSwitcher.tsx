import { useProfiles } from '../hooks/useProfiles';

export default function ProfileSwitcher() {
  const { profiles, active, setActive } = useProfiles();
  if (!active) return null;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <label htmlFor="profile-switcher" className="shrink-0 text-base font-semibold text-slate-700">
        檔案
      </label>
      <select
        id="profile-switcher"
        value={active.id}
        onChange={(e) => setActive(e.target.value)}
        className="h-12 min-w-0 max-w-[12rem] flex-1 truncate rounded-xl border-2 border-teal-700 bg-white px-3 text-base font-semibold text-teal-900"
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
}
