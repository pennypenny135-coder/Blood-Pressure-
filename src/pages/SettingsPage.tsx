import { useEffect, useState, type FormEvent } from 'react';
import { ConfirmDialog } from '../components/Dialog';
import CsvPanel from '../components/CsvPanel';
import { Button, Card, FieldError, FieldLabel, SectionTitle, inputClass } from '../components/ui';
import { useInstallPrompt, isStandalone } from '../hooks/useInstallPrompt';
import { useProfiles } from '../hooks/useProfiles';
import { clearAllData, countReadings, type Profile } from '../lib/db';
import {
  notificationsSupported,
  permissionState,
  requestNotificationPermission,
  showNotification,
  type PermissionState,
} from '../lib/notification';
import { resetSettings, updateSettings, useSettings } from '../lib/settings';
import { cn } from '../utils/cn';

export const DISCLAIMER = '本應用只作記錄用途，唔代替專業醫療建議。如血壓長期偏高或有任何症狀，請諮詢醫生。';

const NAME_MAX = 20;

function validateName(name: string, existing: Profile[], selfId?: string): string | null {
  const n = name.trim();
  if (n === '') return '請輸入檔案名稱';
  if (n.length > NAME_MAX) return `名稱最多 ${NAME_MAX} 字`;
  if (existing.some((p) => p.id !== selfId && p.name.trim() === n)) return '已經有同名嘅檔案';
  return null;
}

function ProfileRow({ profile, canDelete, onDelete }: { profile: Profile; canDelete: boolean; onDelete: () => void }) {
  const { rename, active, setActive, profiles } = useProfiles();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [error, setError] = useState<string | null>(null);
  const isActive = active?.id === profile.id;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateName(name, profiles, profile.id);
    if (err) {
      setError(err);
      return;
    }
    await rename(profile.id, name);
    setEditing(false);
    setError(null);
  };

  return (
    <li className={cn('rounded-xl border-2 p-3', isActive ? 'border-teal-700 bg-teal-50' : 'border-slate-200 bg-white')}>
      {editing ? (
        <form onSubmit={(e) => void save(e)} className="space-y-2">
          <FieldLabel htmlFor={`rename-${profile.id}`}>檔案名稱</FieldLabel>
          <input
            id={`rename-${profile.id}`}
            className={inputClass}
            value={name}
            maxLength={NAME_MAX}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={error ? true : undefined}
          />
          <FieldError>{error}</FieldError>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(false);
                setName(profile.name);
                setError(null);
              }}
            >
              取消
            </Button>
            <Button type="submit">儲存</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 break-words text-lg font-bold text-slate-900">
            {profile.name}
            {isActive && <span className="ml-2 rounded-full bg-teal-700 px-2 py-0.5 text-sm font-semibold text-white">使用中</span>}
          </p>
          {!isActive && (
            <Button variant="secondary" onClick={() => setActive(profile.id)}>
              轉用
            </Button>
          )}
          <Button variant="secondary" onClick={() => setEditing(true)}>
            改名
          </Button>
          <Button
            variant="secondary"
            className="border-red-300 text-red-700 hover:bg-red-50"
            disabled={!canDelete}
            onClick={onDelete}
            title={canDelete ? undefined : '最少要保留一個檔案'}
          >
            刪除
          </Button>
        </div>
      )}
    </li>
  );
}

function ProfilesSection() {
  const { profiles, add, remove } = useProfiles();
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<{ profile: Profile; count: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateName(newName, profiles);
    if (err) {
      setError(err);
      return;
    }
    await add(newName);
    setNewName('');
    setError(null);
  };

  const askDelete = async (profile: Profile) => {
    setToDelete({ profile, count: await countReadings(profile.id) });
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await remove(toDelete.profile.id);
      setToDelete(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <SectionTitle>檔案管理</SectionTitle>
      <p className="mb-3 text-base text-slate-600">幫屋企人記，每個檔案嘅數據互相獨立。例如「我」、「阿媽」、「阿爸」。</p>
      <ul className="space-y-3">
        {profiles.map((p) => (
          <ProfileRow key={p.id} profile={p} canDelete={profiles.length > 1} onDelete={() => void askDelete(p)} />
        ))}
      </ul>

      <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-2" noValidate>
        <FieldLabel htmlFor="new-profile">新增檔案</FieldLabel>
        <div className="flex gap-2">
          <input
            id="new-profile"
            className={cn(inputClass, error && 'border-red-600')}
            placeholder="例如：阿媽"
            maxLength={NAME_MAX}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            aria-invalid={error ? true : undefined}
          />
          <Button type="submit" className="shrink-0">
            新增
          </Button>
        </div>
        <FieldError>{error}</FieldError>
      </form>

      {toDelete && (
        <ConfirmDialog
          title={`刪除「${toDelete.profile.name}」？`}
          message={
            <p>
              呢個檔案同埋入面 <strong>{toDelete.count}</strong> 筆血壓記錄會一併永久刪除，<strong>唔可以還原</strong>。
              如果想保留，請先去「報告」頁匯出 CSV。
            </p>
          }
          confirmLabel="確定刪除"
          busy={busy}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setToDelete(null)}
        />
      )}
    </Card>
  );
}

function ReminderSection() {
  const settings = useSettings();
  const { reminder } = settings;
  const [permission, setPermission] = useState<PermissionState>(permissionState());
  const [testMsg, setTestMsg] = useState<string | null>(null);

  useEffect(() => {
    setPermission(permissionState());
  }, []);

  const setReminder = (patch: Partial<typeof reminder>) => updateSettings({ reminder: { ...reminder, ...patch } });

  const toggle = async (enabled: boolean) => {
    setReminder({ enabled });
    if (enabled && permission === 'default') setPermission(await requestNotificationPermission());
  };

  const test = async () => {
    setTestMsg(null);
    const state = permission === 'default' ? await requestNotificationPermission() : permission;
    setPermission(state);
    if (state !== 'granted') {
      setTestMsg('未有通知權限，所以會用 App 內嘅提示橫幅代替。');
      return;
    }
    const ok = await showNotification('血壓日誌', '呢個係測試通知。', 'bp-test');
    setTestMsg(ok ? '已發出測試通知。' : '發出通知失敗，會改用 App 內提示橫幅。');
  };

  const permissionText: Record<PermissionState, string> = {
    granted: '已允許通知',
    denied: '通知被封鎖（請喺瀏覽器設定入面開返），會用 App 內橫幅提醒',
    default: '未允許通知，會先用 App 內橫幅提醒',
    unsupported: '呢個瀏覽器唔支援通知，會用 App 內橫幅提醒',
  };

  return (
    <Card>
      <SectionTitle>每日提醒</SectionTitle>
      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 text-base font-semibold text-slate-900">
        開啟每日提醒
        <input
          type="checkbox"
          className="h-7 w-7 accent-teal-700"
          checked={reminder.enabled}
          onChange={(e) => void toggle(e.target.checked)}
        />
      </label>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="rem-morning">朝早提醒時間</FieldLabel>
          <input
            id="rem-morning"
            type="time"
            className={inputClass}
            value={reminder.morning}
            disabled={!reminder.enabled}
            onChange={(e) => e.target.value && setReminder({ morning: e.target.value })}
          />
        </div>
        <div>
          <FieldLabel htmlFor="rem-evening">夜晚提醒時間</FieldLabel>
          <input
            id="rem-evening"
            type="time"
            className={inputClass}
            value={reminder.evening}
            disabled={!reminder.enabled}
            onChange={(e) => e.target.value && setReminder({ evening: e.target.value })}
          />
        </div>
      </div>

      <p className="mt-3 text-base text-slate-700">狀態：{permissionText[permission]}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {notificationsSupported() && permission === 'default' && (
          <Button onClick={() => void requestNotificationPermission().then(setPermission)}>允許通知</Button>
        )}
        <Button variant="secondary" onClick={() => void test()}>
          試發通知
        </Button>
      </div>
      {testMsg && (
        <p role="status" className="mt-2 text-base font-semibold text-teal-900">
          {testMsg}
        </p>
      )}
      <p className="mt-3 text-sm text-slate-600">
        因為冇用伺服器，提醒要開住血壓日誌（或者已安裝嘅 App 喺背景）先會彈出。已經記低該時段讀數就唔會再提醒。
      </p>
    </Card>
  );
}

function AboutSection() {
  const { canInstall, install } = useInstallPrompt();
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const clear = async () => {
    setBusy(true);
    try {
      await clearAllData();
      resetSettings();
      setConfirmClear(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Card>
        <SectionTitle>備份（CSV）</SectionTitle>
        <p className="mb-4 text-base text-slate-600">
          數據只存喺呢部機。換機或者清除瀏覽器資料之前，記得匯出 CSV 做備份。
        </p>
        <CsvPanel />
        <div className="mt-6 border-t border-slate-200 pt-4">
          <Button variant="danger" full onClick={() => setConfirmClear(true)}>
            清除本機所有資料
          </Button>
        </div>
        {confirmClear && (
          <ConfirmDialog
            title="清除所有資料？"
            message={<p>所有檔案同血壓記錄會永久刪除，<strong>唔可以還原</strong>。建議先匯出 CSV 備份。</p>}
            confirmLabel="確定清除"
            busy={busy}
            onConfirm={() => void clear()}
            onCancel={() => setConfirmClear(false)}
          />
        )}
      </Card>

      <Card>
        <SectionTitle>關於血壓日誌</SectionTitle>
        <ul className="space-y-2 text-base text-slate-700">
          <li>🔒 所有數據儲存喺你部機嘅 IndexedDB，唔使登記，唔會上傳任何伺服器。</li>
          <li>📴 安裝之後可以離線使用。</li>
          <li>📱 iPhone：喺 Safari 撳「分享」→「加入主畫面」。Android／電腦 Chrome：撳下面「安裝」或者網址列嘅安裝圖示。</li>
        </ul>
        {canInstall && (
          <Button className="mt-3" onClick={() => void install()}>
            安裝血壓日誌
          </Button>
        )}
        {isStandalone() && <p className="mt-3 text-base font-semibold text-teal-800">✓ 已經以 App 模式執行</p>}
        <p className="mt-3 text-sm text-slate-500">版本 1.0.0</p>
      </Card>

      <section
        aria-label="免責聲明"
        className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-base font-semibold text-amber-950"
      >
        <h2 className="mb-1 text-lg font-bold">免責聲明</h2>
        <p>{DISCLAIMER}</p>
      </section>
    </>
  );
}

export default function SettingsPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-teal-900">設定</h1>
      <ProfilesSection />
      <ReminderSection />
      <AboutSection />
    </>
  );
}
