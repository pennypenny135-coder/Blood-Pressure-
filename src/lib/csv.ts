// CSV 匯出／匯入。header: date,profile,systolic,diastolic,pulse,period,arm,posture,note
import { db, createProfile, uid, type Arm, type Period, type Posture, type Profile, type Reading } from './db';
import { validateReading } from './validate';

export const CSV_HEADER = ['date', 'profile', 'systolic', 'diastolic', 'pulse', 'period', 'arm', 'posture', 'note'] as const;

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

function escapeCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toCsv(rows: { reading: Reading; profileName: string }[]): string {
  const sorted = [...rows].sort((a, b) => a.reading.datetime.localeCompare(b.reading.datetime));
  const lines = [CSV_HEADER.join(',')];
  for (const { reading: r, profileName } of sorted) {
    lines.push(
      [
        r.datetime,
        profileName,
        String(r.systolic),
        String(r.diastolic),
        r.pulse === null ? '' : String(r.pulse),
        r.period,
        r.arm,
        r.posture,
        r.note ?? '',
      ]
        .map(escapeCell)
        .join(',')
    );
  }
  // BOM 令 Excel 正確顯示中文
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/** RFC 4180 解析（支援引號、逗號、換行） */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

export interface ParsedRow {
  line: number;
  datetime: string;
  profileName: string;
  systolic: number;
  diastolic: number;
  pulse: number | null;
  period: Period;
  arm: Arm;
  posture: Posture;
  note: string | null;
}

export interface ParseResult {
  rows: ParsedRow[];
  errors: string[];
}

function inferPeriod(d: Date): Period {
  return d.getHours() < 12 ? 'morning' : 'evening';
}

function parseNum(s: string): number | null {
  const t = s.trim();
  if (t === '') return null;
  return Number(t);
}

export function parseReadingsCsv(text: string, now: Date = new Date()): ParseResult {
  const table = parseCsv(text);
  const errors: string[] = [];
  if (table.length === 0) return { rows: [], errors: ['檔案係空嘅'] };

  const header = table[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  const required = ['date', 'systolic', 'diastolic'];
  const missing = required.filter((c) => idx(c) === -1);
  if (missing.length > 0) {
    return { rows: [], errors: [`CSV 缺少必要欄位：${missing.join('、')}。格式應該係 ${CSV_HEADER.join(',')}`] };
  }

  const get = (cells: string[], name: string) => {
    const i = idx(name);
    return i === -1 ? '' : (cells[i] ?? '');
  };

  const rows: ParsedRow[] = [];
  for (let i = 1; i < table.length; i++) {
    const cells = table[i];
    const line = i + 1;
    const date = new Date(get(cells, 'date').trim());
    if (Number.isNaN(date.getTime())) {
      errors.push(`第 ${line} 行：日期格式無效`);
      continue;
    }
    const systolic = parseNum(get(cells, 'systolic'));
    const diastolic = parseNum(get(cells, 'diastolic'));
    const pulse = parseNum(get(cells, 'pulse'));
    const note = get(cells, 'note').trim();
    const problems = validateReading({ datetime: date, systolic, diastolic, pulse, note }, now, 5 * 60 * 1000);
    const firstProblem = Object.values(problems)[0];
    if (firstProblem) {
      errors.push(`第 ${line} 行：${firstProblem}`);
      continue;
    }

    const periodRaw = get(cells, 'period').trim().toLowerCase();
    const armRaw = get(cells, 'arm').trim().toLowerCase();
    const postureRaw = get(cells, 'posture').trim().toLowerCase();
    if (periodRaw && periodRaw !== 'morning' && periodRaw !== 'evening') {
      errors.push(`第 ${line} 行：period 只可以係 morning 或 evening`);
      continue;
    }
    if (armRaw && armRaw !== 'left' && armRaw !== 'right') {
      errors.push(`第 ${line} 行：arm 只可以係 left 或 right`);
      continue;
    }
    if (postureRaw && postureRaw !== 'sitting' && postureRaw !== 'lying') {
      errors.push(`第 ${line} 行：posture 只可以係 sitting 或 lying`);
      continue;
    }

    rows.push({
      line,
      datetime: date.toISOString(),
      profileName: get(cells, 'profile').trim(),
      systolic: systolic as number,
      diastolic: diastolic as number,
      pulse,
      period: (periodRaw as Period) || inferPeriod(date),
      arm: (armRaw as Arm) || 'left',
      posture: (postureRaw as Posture) || 'sitting',
      note: note === '' ? null : note,
    });
  }
  return { rows, errors };
}

export type ImportTarget = { mode: 'profile'; profileId: string } | { mode: 'byName'; fallbackProfileId: string };

export interface ImportResult {
  added: number;
  skipped: number;
  invalid: number;
  errors: string[];
  createdProfiles: string[];
}

export async function importCsv(text: string, target: ImportTarget): Promise<ImportResult> {
  const parsed = parseReadingsCsv(text);
  const result: ImportResult = {
    added: 0,
    skipped: 0,
    invalid: parsed.errors.length,
    errors: parsed.errors,
    createdProfiles: [],
  };
  if (parsed.rows.length === 0) return result;

  const profiles = await db.profiles.toArray();
  const byName = new Map<string, Profile>(profiles.map((p) => [p.name.trim(), p]));

  const resolveProfileId = async (row: ParsedRow): Promise<string> => {
    if (target.mode === 'profile') return target.profileId;
    if (row.profileName === '') return target.fallbackProfileId;
    const found = byName.get(row.profileName);
    if (found) return found.id;
    const created = await createProfile(row.profileName);
    byName.set(created.name, created);
    result.createdProfiles.push(created.name);
    return created.id;
  };

  const existing = new Set<string>();
  const loaded = new Set<string>();
  const toAdd: Reading[] = [];
  const nowIso = new Date().toISOString();

  for (const row of parsed.rows) {
    const profileId = await resolveProfileId(row);
    if (!loaded.has(profileId)) {
      const list = await db.readings.where('profileId').equals(profileId).toArray();
      for (const r of list) existing.add(`${profileId}|${r.datetime}`);
      loaded.add(profileId);
    }
    const key = `${profileId}|${row.datetime}`;
    if (existing.has(key)) {
      result.skipped += 1;
      continue;
    }
    existing.add(key);
    toAdd.push({
      id: uid(),
      profileId,
      datetime: row.datetime,
      systolic: row.systolic,
      diastolic: row.diastolic,
      pulse: row.pulse,
      period: row.period,
      arm: row.arm,
      posture: row.posture,
      note: row.note,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  if (toAdd.length > 0) await db.readings.bulkAdd(toAdd);
  result.added = toAdd.length;
  return result;
}

export async function buildExportCsv(profileIds: string[]): Promise<{ csv: string; count: number }> {
  const profiles = await db.profiles.toArray();
  const nameById = new Map(profiles.map((p) => [p.id, p.name]));
  const rows: { reading: Reading; profileName: string }[] = [];
  for (const id of profileIds) {
    const list = await db.readings.where('profileId').equals(id).toArray();
    for (const reading of list) rows.push({ reading, profileName: nameById.get(id) ?? '' });
  }
  return { csv: toCsv(rows), count: rows.length };
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
