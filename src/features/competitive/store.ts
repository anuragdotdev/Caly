import type { ContestStore, Preferences, SyncMetadata, Platform } from './types';

export const KEYS = { profile: 'competitiveProfile', contests: 'competitiveContests', sync: 'competitiveSyncMetadata' } as const;
export const emptyPreferences = (): Preferences => ({ version: 1, codeforces: { all: false, categories: [] }, codechef: { all: false, categories: [] }, automaticSync: true });
export const emptyContests = (): ContestStore => ({ version: 1, records: [] });
export const emptyMetadata = (): SyncMetadata => ({ version: 1, platforms: { codeforces: { unclassified: 0 }, codechef: { unclassified: 0 } } });
export interface CompetitiveData { profile: Preferences; contests: ContestStore; sync: SyncMetadata }
export const emptyCompetitive = (): CompetitiveData => ({ profile: emptyPreferences(), contests: emptyContests(), sync: emptyMetadata() });

const allowed = { codeforces: new Set(['div1', 'div2', 'div3', 'div4', 'educational', 'global']),
  codechef: new Set(['starters', 'long', 'cookoff', 'lunchtime']) };

export function parseCompetitive(raw: Record<string, unknown>): CompetitiveData {
  const defaults = emptyCompetitive();
  const profile = raw[KEYS.profile];
  const contests = raw[KEYS.contests];
  const sync = raw[KEYS.sync];
  if (profile !== undefined) {
    if (!profile || typeof profile !== 'object' || (profile as Preferences).version !== 1) throw new Error('Unsupported competitive profile');
    const p = profile as Preferences;
    for (const platform of ['codeforces', 'codechef'] as const) {
      const selection = p[platform];
      if (!selection || typeof selection.all !== 'boolean' || !Array.isArray(selection.categories) ||
        !selection.categories.every((category) => allowed[platform].has(category))) throw new Error('Invalid competitive preferences');
    }
    if (typeof p.automaticSync !== 'boolean') throw new Error('Invalid automatic sync setting');
    defaults.profile = p;
  }
  if (contests !== undefined) {
    if (!contests || typeof contests !== 'object' || (contests as ContestStore).version !== 1 ||
      !Array.isArray((contests as ContestStore).records)) throw new Error('Unsupported competitive contests');
    const c = contests as ContestStore;
    const ids = new Set<string>();
    for (const record of c.records) {
      const item = record?.contest;
      if (!item || !['imported', 'excluded', 'removed'].includes(record.disposition) ||
        !['codeforces', 'codechef'].includes(item.platform) || typeof item.id !== 'string' ||
        !item.id.startsWith(`${item.platform}:`) || ids.has(item.id) || typeof item.name !== 'string' ||
        !Number.isFinite(item.startTime) || !Number.isFinite(item.duration) || item.duration <= 0 ||
        typeof item.url !== 'string' || !item.url.startsWith(`https://${item.platform === 'codechef' ? 'www.codechef.com/' : 'codeforces.com/'}`) ||
        !['upcoming', 'cancelled', 'finished'].includes(item.status) || !Array.isArray(item.categories) ||
        !item.categories.every((category) => allowed[item.platform].has(category)) ||
        !['known', 'unknown'].includes(item.classification)) throw new Error('Invalid competitive contest');
      ids.add(item.id);
    }
    defaults.contests = c;
  }
  if (sync !== undefined) {
    if (!sync || typeof sync !== 'object' || (sync as SyncMetadata).version !== 1 ||
      !((sync as SyncMetadata).platforms?.codeforces) || !((sync as SyncMetadata).platforms?.codechef)) throw new Error('Unsupported competitive sync metadata');
    defaults.sync = sync as SyncMetadata;
  }
  return defaults;
}

let fallback = emptyCompetitive();
export async function readCompetitive(): Promise<CompetitiveData> {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return fallback;
  return parseCompetitive(await chrome.storage.local.get(Object.values(KEYS)));
}

let queue: Promise<unknown> = Promise.resolve();
export function mutateCompetitive<T>(change: (data: CompetitiveData) => { data: CompetitiveData; result: T }): Promise<T> {
  const job = queue.then(async () => {
    const { data, result } = change(await readCompetitive());
    if (typeof chrome === 'undefined' || !chrome.storage?.local) fallback = data;
    else await chrome.storage.local.set({ [KEYS.profile]: data.profile, [KEYS.contests]: data.contests, [KEYS.sync]: data.sync });
    return result;
  });
  queue = job.then(() => undefined, () => undefined);
  return job;
}

export const clearCompetitive = () => mutateCompetitive(() => ({ data: emptyCompetitive(), result: undefined }));
export const removeImported = () => mutateCompetitive((data) => ({ data: { ...data, contests: { version: 1,
  records: data.contests.records.map((record) => record.disposition === 'imported' ? { ...record, disposition: 'removed' } : record) } }, result: undefined }));
export const dismissContest = (id: string) => mutateCompetitive((data) => ({ data: { ...data, contests: { version: 1,
  records: data.contests.records.map((record) => record.contest.id === id ? { ...record, disposition: 'removed' } : record) } }, result: undefined }));
export const reimportContest = (id: string) => mutateCompetitive((data) => ({ data: { ...data, contests: { version: 1,
  records: data.contests.records.map((record) => record.contest.id === id ? { ...record, disposition: 'excluded' } : record) } }, result: undefined }));
export const updatePreferences = (profile: Preferences) => mutateCompetitive((data) => {
  const validated = parseCompetitive({ [KEYS.profile]: profile }).profile;
  return { data: { ...data, profile: validated }, result: undefined };
});
export function platformError(data: CompetitiveData, platform: Platform, error: string): CompetitiveData {
  return { ...data, sync: { ...data.sync, platforms: { ...data.sync.platforms,
    [platform]: { ...data.sync.platforms[platform], error } } } };
}
