// IndexedDB（Dexie）：readings 一定存喺度；唔經 localStorage，亦唔會上傳
import Dexie, { type EntityTable } from 'dexie';

export type Period = 'morning' | 'evening';
export type Arm = 'left' | 'right';
export type Posture = 'sitting' | 'lying';

export interface Profile {
  id: string;
  name: string;
  createdAt: string;
}

export interface Reading {
  id: string;
  profileId: string;
  datetime: string;
  systolic: number;
  diastolic: number;
  pulse: number | null;
  period: Period;
  arm: Arm;
  posture: Posture;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReadingInput = Omit<Reading, 'id' | 'createdAt' | 'updatedAt'>;

class BPDatabase extends Dexie {
  profiles!: EntityTable<Profile, 'id'>;
  readings!: EntityTable<Reading, 'id'>;

  constructor() {
    super('bp-log');
    this.version(1).stores({
      profiles: 'id, createdAt',
      readings: 'id, profileId, datetime, [profileId+datetime]',
    });
  }
}

export const db = new BPDatabase();

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0'));
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`;
}

export async function createProfile(name: string): Promise<Profile> {
  const profile: Profile = { id: uid(), name: name.trim(), createdAt: new Date().toISOString() };
  await db.profiles.add(profile);
  return profile;
}

export async function renameProfile(id: string, name: string): Promise<void> {
  await db.profiles.update(id, { name: name.trim() });
}

export async function countReadings(profileId: string): Promise<number> {
  return db.readings.where('profileId').equals(profileId).count();
}

export async function deleteProfile(id: string): Promise<void> {
  await db.transaction('rw', db.profiles, db.readings, async () => {
    await db.readings.where('profileId').equals(id).delete();
    await db.profiles.delete(id);
  });
}

export async function addReading(input: ReadingInput): Promise<Reading> {
  const now = new Date().toISOString();
  const reading: Reading = { ...input, id: uid(), createdAt: now, updatedAt: now };
  await db.readings.add(reading);
  return reading;
}

export async function updateReading(id: string, input: ReadingInput): Promise<void> {
  await db.readings.update(id, { ...input, updatedAt: new Date().toISOString() });
}

export async function deleteReading(id: string): Promise<void> {
  await db.readings.delete(id);
}

export async function clearAllData(): Promise<void> {
  await db.transaction('rw', db.profiles, db.readings, async () => {
    await db.readings.clear();
    await db.profiles.clear();
  });
}
