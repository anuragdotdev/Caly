import { fetchCodeforces } from './codeforces';
import { fetchCodechef } from './codechef';
import { matches } from './filter';
import { mutateCompetitive, platformError, readCompetitive, type CompetitiveData } from './store';
import type { Contest, ContestRecord, Platform } from './types';

export const DAY = 24 * 60 * 60 * 1000;
export function reconcile(data: CompetitiveData, platform: Platform, incoming: Contest[], now: number): CompetitiveData {
  const byId = new Map(data.contests.records.map((record) => [record.contest.id, record]));
  for (const contest of incoming) {
    const old = byId.get(contest.id);
    const disposition: ContestRecord['disposition'] = old?.disposition === 'removed' ? 'removed'
      : matches(contest, data.profile) ? 'imported' : 'excluded';
    byId.set(contest.id, { contest, disposition });
  }
  // An absent contest is not proof of cancellation. Preserve its record but
  // suppress it once its scheduled start has passed.
  return { ...data, contests: { version: 1, records: [...byId.values()] }, sync: { ...data.sync,
    platforms: { ...data.sync.platforms, [platform]: { lastSuccess: now,
      unclassified: incoming.filter((contest) => contest.classification === 'unknown').length } } } };
}

let running: Promise<void> | null = null;
export function syncContests(force = false): Promise<void> {
  if (running) return running;
  running = (async () => {
    const state = await readCompetitive();
    if (!force && (!state.profile.automaticSync || (state.sync.lastSuccess && Date.now() - state.sync.lastSuccess < DAY))) return;
    if (!force && !state.profile.codeforces.all && !state.profile.codechef.all && !state.profile.codeforces.categories.length && !state.profile.codechef.categories.length) return;
    const now = Date.now();
    await mutateCompetitive((data) => ({ data: { ...data, sync: { ...data.sync, lastAttempt: now } }, result: undefined }));
    const results = await Promise.allSettled([fetchCodeforces(), fetchCodechef()]);
    await mutateCompetitive((data) => {
      if (data.sync.lastAttempt !== now) return { data, result: undefined };
      let next = data;
      let succeeded = 0;
      for (const [index, platform] of (['codeforces', 'codechef'] as const).entries()) {
        const result = results[index]!;
        if (result.status === 'fulfilled') {
          next = reconcile(next, platform, result.value, now);
          succeeded++;
        } else next = platformError(next, platform, result.reason instanceof Error ? result.reason.message : 'Network error');
      }
      if (succeeded === 2) next = { ...next, sync: { ...next.sync, lastSuccess: now } };
      return { data: next, result: undefined };
    });
  })().finally(() => { running = null; });
  return running;
}
