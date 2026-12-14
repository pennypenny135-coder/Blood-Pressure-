import { Outlet, ScrollRestoration, useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import ProfileSwitcher from './ProfileSwitcher';
import { Button } from './ui';
import { BellIcon, HeartPulseIcon, XIcon } from './icons';
import { useProfiles } from '../hooks/useProfiles';
import { useReminder } from '../hooks/useReminder';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { slotLabel } from '../lib/notification';
import { updateSettings, useSettings } from '../lib/settings';

export default function Layout() {
  const { active } = useProfiles();
  const { bannerSlots, dismiss } = useReminder(active?.id ?? null);
  const navigate = useNavigate();
  const settings = useSettings();
  const { canInstall, install } = useInstallPrompt();

  return (
    <div className="min-h-dvh bg-teal-50">
      <Navbar />
      <div className="app-main md:pl-64">
        <header className="no-print sticky top-0 z-30 border-b border-teal-100 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2">
            <div className="flex items-center gap-2 text-teal-800 md:hidden">
              <HeartPulseIcon width={30} height={30} />
              <span className="text-lg font-extrabold">血壓日誌</span>
            </div>
            <p className="hidden text-base text-slate-600 md:block">而家記錄緊：</p>
            <ProfileSwitcher />
          </div>
        </header>

        <main className="app-content mx-auto flex max-w-4xl flex-col gap-5 px-4 pb-28 pt-5 md:pb-10">
          <div className="no-print space-y-3 empty:hidden">
            {bannerSlots.map((slot) => (
              <div
                key={slot}
                role="status"
                className="flex items-center gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-3 text-amber-950"
              >
                <BellIcon className="shrink-0" />
                <p className="flex-1 text-base font-semibold">
                  {slotLabel(slot)}量血壓時間到喇，記低一筆啦。
                </p>
                <Button className="px-3" onClick={() => navigate('/record')}>
                  去記錄
                </Button>
                <button
                  type="button"
                  aria-label="收埋提醒"
                  onClick={() => dismiss(slot)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full hover:bg-amber-100"
                >
                  <XIcon />
                </button>
              </div>
            ))}
            {canInstall && !settings.installDismissed && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-teal-600 bg-white p-3">
                <p className="min-w-0 flex-1 text-base font-semibold text-teal-900">
                  安裝血壓日誌上部機，一撳就開，仲可以離線用。
                </p>
                <Button onClick={() => void install()}>安裝</Button>
                <Button variant="ghost" onClick={() => updateSettings({ installDismissed: true })}>
                  唔使喇
                </Button>
              </div>
            )}
          </div>
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
