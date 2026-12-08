// Backup and restore of everything on the phone, as a .txt file (Android's share sheet
// accepts text/plain, not .json).

import { db } from './db/schema';
import { dayKey } from './dates';

const FORMAT = 'norrsken-backup';
const SCHEMA = 1;
const TABLES = ['meta', 'levels', 'cards', 'reviews', 'attempts', 'timeItems', 'dailyStats', 'speechLog', 'userVariants'] as const;
type TableName = (typeof TABLES)[number];

export interface Backup {
  format: typeof FORMAT;
  schema: number;
  appVersion: string;
  exportedAt: number;
  tables: Record<TableName, unknown[]>;
}

export async function exportData(): Promise<string> {
  const tables = {} as Record<TableName, unknown[]>;
  await db.transaction('r', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) tables[t] = await db.table(t).toArray();
  });
  const backup: Backup = { format: FORMAT, schema: SCHEMA, appVersion: __BUILD_ID__, exportedAt: Date.now(), tables };
  return JSON.stringify(backup);
}

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Share the backup (Drive, Gmail…) or download it. Returns false if the user cancelled. */
export async function shareBackup(): Promise<boolean> {
  const text = await exportData();
  const name = `norrsken-backup-${dayKey()}.txt`;
  const file = new File([text], name, { type: 'text/plain' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Norrsken backup' });
      return true;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return false;
    }
  }
  download(text, name);
  return true;
}

export function parseBackup(text: string): Backup {
  let data: Backup;
  try {
    data = JSON.parse(text) as Backup;
  } catch {
    throw new Error("This file isn't a Norrsken backup.");
  }
  if (data?.format !== FORMAT || typeof data.tables !== 'object') throw new Error("This file isn't a Norrsken backup.");
  if (data.schema > SCHEMA) throw new Error('This backup comes from a newer version of the app. Update first.');
  for (const t of TABLES) if (!Array.isArray(data.tables[t] ?? [])) throw new Error(`The backup is damaged (${t}).`);
  return data;
}

export function backupSummary(b: Backup): { cards: number; reviews: number; days: number; exportedAt: number } {
  return {
    cards: b.tables.cards?.length ?? 0,
    reviews: b.tables.reviews?.length ?? 0,
    days: b.tables.dailyStats?.length ?? 0,
    exportedAt: b.exportedAt,
  };
}

/** Replace all data with the backup. The current data is downloaded first as a safety copy. */
export async function restoreBackup(b: Backup): Promise<void> {
  download(await exportData(), `norrsken-before-restore-${dayKey()}.txt`);
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      const rows = b.tables[t] ?? [];
      if (rows.length) await db.table(t).bulkPut(rows);
    }
  });
}
