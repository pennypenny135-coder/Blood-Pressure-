import { useRef, useState } from 'react';
import { format } from 'date-fns';
import { MAX_IMPORT_BYTES, buildExportCsv, downloadText, importCsv, type ImportResult } from '../lib/csv';
import { useProfiles } from '../hooks/useProfiles';
import { Button, FieldLabel, inputClass } from './ui';

const BY_NAME = '__by_name__';
const ALL = '__all__';

export default function CsvPanel() {
  const { profiles, active } = useProfiles();
  const [exportScope, setExportScope] = useState<string>('');
  const [importTarget, setImportTarget] = useState<string>('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!active) return null;
  const scope = exportScope || active.id;
  const target = importTarget || active.id;

  const doExport = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const ids = scope === ALL ? profiles.map((p) => p.id) : [scope];
      const { csv, count } = await buildExportCsv(ids);
      const name = scope === ALL ? '全部檔案' : (profiles.find((p) => p.id === scope)?.name ?? 'export');
      downloadText(`血壓日誌-${name}-${format(new Date(), 'yyyyMMdd')}.csv`, csv);
      setMessage(`已匯出 ${count} 筆記錄。`);
    } catch {
      setMessage('匯出失敗，請再試一次。');
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    if (!file) return;
    setResult(null);
    setMessage(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage('檔案太大（上限 5MB）。');
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const res = await importCsv(
        text,
        target === BY_NAME
          ? { mode: 'byName', fallbackProfileId: active.id }
          : { mode: 'profile', profileId: target }
      );
      setResult(res);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch {
      setMessage('匯入失敗：檔案無法讀取。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2 text-lg font-bold text-slate-900">匯出 CSV</h3>
        <FieldLabel htmlFor="csv-export-scope">匯出邊個檔案</FieldLabel>
        <select
          id="csv-export-scope"
          className={inputClass}
          value={scope}
          onChange={(e) => setExportScope(e.target.value)}
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          {profiles.length > 1 && <option value={ALL}>全部檔案</option>}
        </select>
        <Button className="mt-3" full onClick={() => void doExport()} disabled={busy}>
          下載 CSV
        </Button>
      </div>

      <div>
        <h3 className="mb-2 text-lg font-bold text-slate-900">匯入 CSV</h3>
        <FieldLabel htmlFor="csv-import-target">匯入去邊個檔案</FieldLabel>
        <select
          id="csv-import-target"
          className={inputClass}
          value={target}
          onChange={(e) => setImportTarget(e.target.value)}
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          <option value={BY_NAME}>跟 CSV 內嘅檔案名稱（冇就自動新增檔案）</option>
        </select>
        <div className="mt-3">
          <FieldLabel htmlFor="csv-file">揀 CSV 檔案</FieldLabel>
          <input
            id="csv-file"
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setResult(null);
              setMessage(null);
            }}
            className="block w-full rounded-xl border-2 border-slate-300 bg-white p-2 text-base file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-teal-700 file:px-4 file:font-semibold file:text-white"
          />
        </div>
        <Button className="mt-3" full variant="secondary" onClick={() => void doImport()} disabled={!file || busy}>
          {busy ? '處理緊…' : '開始匯入'}
        </Button>
        <p className="mt-2 text-sm text-slate-600">相同日期時間嘅記錄會自動略過，唔會重複。</p>
      </div>

      {message && (
        <p role="status" className="rounded-xl bg-teal-50 p-3 text-base font-semibold text-teal-900">
          {message}
        </p>
      )}
      {result && (
        <div role="status" className="rounded-xl border-2 border-teal-600 bg-teal-50 p-3 text-base text-teal-950">
          <p className="font-bold">
            匯入完成：新增 {result.added} 筆，略過重複 {result.skipped} 筆
            {result.invalid > 0 ? `，無效 ${result.invalid} 行` : ''}。
          </p>
          {result.createdProfiles.length > 0 && <p>新增咗檔案：{result.createdProfiles.join('、')}</p>}
          {result.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-red-800">
              {result.errors.slice(0, 5).map((err) => (
                <li key={err}>{err}</li>
              ))}
              {result.errors.length > 5 && <li>…仲有 {result.errors.length - 5} 項</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
