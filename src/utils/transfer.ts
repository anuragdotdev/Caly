import type { AppData } from '../types';
import type { DSAData } from '../features/dsa/types';
import { parseDSA } from '../features/dsa/store';
import { migrate } from '../services/migrate';

/** Download the full application state as a JSON file. */
export function exportData(data: AppData, dsa: DSAData): void {
  const payload = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(),
    events: data.events, tasks: data.tasks, settings: data.settings,
    dsaProblems: dsa.problems, dsaSettings: dsa.settings, dsaVersion: dsa.version }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `deadline-backup-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export type Backup = { data: AppData; dsa?: DSAData; hasDSA: boolean };
export type ImportResult = { ok: true; data: AppData; backup: Backup } | { ok: false; error: string };

/** Read and validate a JSON backup file. */
export async function importDataFromFile(file: File): Promise<ImportResult> {
  try {
    const text = await file.text();
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'File does not contain a valid DEADLINE. backup' };
    }
    const raw = parsed as Record<string, unknown>;
    if (!Array.isArray(raw.events) && !Array.isArray(raw.tasks) && !raw.settings) {
      return { ok: false, error: 'File does not contain a valid DEADLINE. backup' };
    }
    if (raw.version !== 1) return { ok: false, error: 'Unsupported backup version' };
    if (raw.exportedAt !== undefined && (typeof raw.exportedAt !== 'string' || !Number.isFinite(Date.parse(raw.exportedAt)))) {
      return { ok: false, error: 'Invalid backup timestamp' };
    }
    const hasDSA = Object.hasOwn(raw, 'dsaProblems');
    if (hasDSA && !Array.isArray(raw.dsaProblems)) return { ok: false, error: 'Invalid DSA backup' };
    const dsa = hasDSA ? parseDSA({ version: raw.dsaVersion ?? 1, problems: raw.dsaProblems, settings: raw.dsaSettings ?? {} }) : undefined;
    const data = migrate(parsed);
    return { ok: true, data, backup: { data, dsa, hasDSA } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Could not read the selected file' };
  }
}
