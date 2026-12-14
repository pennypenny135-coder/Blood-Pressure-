import { useState, type FormEvent } from 'react';
import { Button, FieldError, FieldLabel, inputClass } from '../components/ui';
import { HeartPulseIcon } from '../components/icons';
import { useProfiles } from '../hooks/useProfiles';
import { requestNotificationPermission } from '../lib/notification';
import { updateSettings, useSettings } from '../lib/settings';
import { DISCLAIMER } from '../pages/SettingsPage';
import { cn } from '../utils/cn';

const CARDS = [
  {
    icon: '✍️',
    title: '記',
    heading: '幾秒就記低一筆',
    text: '輸入上壓、下壓同脈搏，即時顯示正常、偏高定係高血壓類別，用顏色一眼睇到。',
  },
  {
    icon: '📈',
    title: '睇圖',
    heading: '趨勢一目了然',
    text: '7 日、30 日、90 日嘅走勢圖，朝早同夜晚分開睇，仲有 140／90 參考線。',
  },
  {
    icon: '📄',
    title: '出報告',
    heading: '覆診帶住張表去',
    text: '自動整理成每日早晚嘅表格同平均值，一撳就可以列印或者儲存做 PDF 俾醫生睇。',
  },
];

const QUICK_NAMES = ['我', '阿媽', '阿爸'];

export default function OnboardingFlow() {
  const settings = useSettings();
  const { add } = useProfiles();
  const [step, setStep] = useState(settings.introSeen ? 3 : 0);
  const [name, setName] = useState('我');
  const [remind, setRemind] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n === '') {
      setError('請輸入檔案名稱');
      return;
    }
    if (n.length > 20) {
      setError('名稱最多 20 字');
      return;
    }
    setBusy(true);
    try {
      updateSettings((s) => ({ ...s, introSeen: true, reminder: { ...s.reminder, enabled: remind } }));
      await add(n);
      if (remind) void requestNotificationPermission();
    } catch {
      setError('建立檔案失敗，請再試一次。');
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center bg-teal-50 px-5 py-8">
      <div className="mb-6 flex items-center justify-center gap-3 text-teal-800">
        <HeartPulseIcon width={44} height={44} />
        <h1 className="text-3xl font-extrabold">血壓日誌</h1>
      </div>

      {step < 3 ? (
        <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-sm">
          <div className="text-center">
            <div className="text-6xl" aria-hidden="true">
              {CARDS[step].icon}
            </div>
            <p className="mt-2 text-sm font-bold uppercase tracking-wide text-teal-700">
              {step + 1} / 3 ・{CARDS[step].title}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{CARDS[step].heading}</h2>
            <p className="mt-3 text-lg text-slate-700">{CARDS[step].text}</p>
          </div>
          <div className="mt-5 flex justify-center gap-2" aria-hidden="true">
            {CARDS.map((_, i) => (
              <span key={i} className={cn('h-2.5 rounded-full transition-all', i === step ? 'w-8 bg-teal-700' : 'w-2.5 bg-teal-200')} />
            ))}
          </div>
          <div className="mt-6 grid gap-3">
            <Button className="min-h-14 text-lg" onClick={() => setStep(step + 1)}>
              {step < 2 ? '下一步' : '開始設定'}
            </Button>
            {step > 0 ? (
              <Button variant="ghost" onClick={() => setStep(step - 1)}>
                上一步
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setStep(3)}>
                跳過介紹
              </Button>
            )}
          </div>
          <p className="mt-4 text-center text-sm text-slate-600">🔒 數據只存喺你部機，唔使登記，唔會上傳。</p>
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)} noValidate className="rounded-3xl border border-teal-100 bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-extrabold text-slate-900">設定第一個檔案</h2>
          <p className="mt-1 text-base text-slate-600">呢個係邊個嘅血壓？之後可以喺設定新增更多檔案，幫屋企人一齊記。</p>

          <div className="mt-4">
            <FieldLabel htmlFor="ob-name">檔案名稱</FieldLabel>
            <input
              id="ob-name"
              className={cn(inputClass, error && 'border-red-600')}
              value={name}
              maxLength={20}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              aria-invalid={error ? true : undefined}
              autoFocus
            />
            <FieldError>{error}</FieldError>
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_NAMES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setName(q);
                    setError(null);
                  }}
                  className="min-h-12 rounded-full border-2 border-teal-600 px-5 text-base font-semibold text-teal-800 hover:bg-teal-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <label className="mt-5 flex min-h-12 cursor-pointer items-start gap-3 text-base text-slate-800">
            <input
              type="checkbox"
              className="mt-0.5 h-7 w-7 shrink-0 accent-teal-700"
              checked={remind}
              onChange={(e) => setRemind(e.target.checked)}
            />
            <span>
              <strong>開啟每日提醒</strong>（朝早 08:00、夜晚 21:00）
              <br />
              <span className="text-sm text-slate-600">會要求通知權限；唔允許嘅話，會用 App 內橫幅提醒。</span>
            </span>
          </label>

          <Button type="submit" full className="mt-6 min-h-14 text-lg" disabled={busy}>
            {busy ? '建立緊…' : '完成，開始記錄'}
          </Button>
          {!settings.introSeen && (
            <Button variant="ghost" full className="mt-2" onClick={() => setStep(0)} disabled={busy}>
              返去睇介紹
            </Button>
          )}
          <p className="mt-4 text-sm text-slate-600">{DISCLAIMER}</p>
        </form>
      )}
    </div>
  );
}
