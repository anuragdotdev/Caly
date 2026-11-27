import * as store from '../features/dsa/store';
import type { DSAData, ProblemDraft } from '../features/dsa/types';
import { readCompetitive, updatePreferences, dismissContest, reimportContest, removeImported, clearCompetitive, mutateCompetitive, parseCompetitive } from '../features/competitive/store';
import { syncContests, DAY } from '../features/competitive/sync';
import { matches } from '../features/competitive/filter';
import type { Preferences } from '../features/competitive/types';

const ALARM = 'caly:competitive:daily';
async function ensureAlarm(): Promise<void> {
  const alarm = await chrome.alarms.get(ALARM);
  if (!alarm || alarm.periodInMinutes !== DAY / 60000) await chrome.alarms.create(ALARM, { periodInMinutes: DAY / 60000 });
}
void ensureAlarm().catch(console.error);
chrome.runtime.onStartup.addListener(() => { void ensureAlarm().then(() => syncContests()).catch(console.error); });
chrome.runtime.onInstalled.addListener(() => { void ensureAlarm().catch(console.error); });
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === ALARM) void syncContests().catch(console.error); });

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (!message || typeof message !== 'object' || (message as { type?: string }).type !== 'caly:competitive') return;
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(''))) return;
  const { action, payload } = message as { action: string; payload?: unknown };
  const run = async () => {
    await ensureAlarm();
    switch (action) {
      case 'read': return readCompetitive();
      case 'sync': await syncContests(true); return readCompetitive();
      case 'stale': await syncContests(); return readCompetitive();
      case 'preferences': {
        const before = await readCompetitive();
        await updatePreferences(payload as Preferences);
        await mutateCompetitive((data) => ({ data: { ...data, contests: { version: 1, records: data.contests.records.map((record) => ({ ...record,
          disposition: record.disposition === 'removed' ? 'removed' : matches(record.contest, data.profile) ? 'imported' : 'excluded' })) } }, result: undefined }));
        const next = await readCompetitive();
        const changed = JSON.stringify(before.profile.codeforces) !== JSON.stringify(next.profile.codeforces) ||
          JSON.stringify(before.profile.codechef) !== JSON.stringify(next.profile.codechef);
        if (changed && (next.profile.codeforces.all || next.profile.codechef.all || next.profile.codeforces.categories.length || next.profile.codechef.categories.length)) await syncContests(true);
        return readCompetitive();
      }
      case 'remove': await dismissContest(payload as string); return readCompetitive();
      case 'reimport': {
        await reimportContest(payload as string);
        await mutateCompetitive((data) => ({ data: { ...data, contests: { version: 1, records: data.contests.records.map((record) => record.contest.id === payload && matches(record.contest, data.profile)
          ? { ...record, disposition: 'imported' } : record) } }, result: undefined }));
        return readCompetitive();
      }
      case 'resetCalendar': await removeImported(); return readCompetitive();
      case 'resetAll': await clearCompetitive(); return readCompetitive();
      case 'import': {
        const incoming = payload as Record<string, unknown>;
        const valid = parseCompetitive(incoming);
        await mutateCompetitive(() => ({ data: valid, result: undefined }));
        return readCompetitive();
      }
      default: throw new Error('Unsupported competitive action');
    }
  };
  void run().then((value) => sendResponse({ ok: true, value }), (error: unknown) =>
    sendResponse({ ok: false, error: error instanceof Error ? error.message : 'Operation failed' }));
  return true;
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (!message || typeof message !== 'object' || (message as { type?: string }).type !== 'caly:dsa') return;
  const { action, payload } = message as { action: string; payload?: unknown };
  if (sender.id !== chrome.runtime.id) return;
  // Web pages can only save from a supported problem URL. All other actions
  // require a trusted extension page.
  const fromLeetcode = !!sender.url && /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+(?:\/|$)/i.test(sender.url);
  const trusted = !sender.url || sender.url.startsWith(chrome.runtime.getURL(''));
  if (!trusted && !(fromLeetcode && (action === 'read' || action === 'save' || action === 'open'))) return;
  const run = async () => {
    switch (action) {
      case 'read': return store.readDSA();
      case 'open': {
        const id = payload as string;
        if (typeof id !== 'string' || !(await store.readDSA()).problems.some((p) => p.id === id)) throw new Error('Problem not found');
        await chrome.tabs.create({ url: `${chrome.runtime.getURL('index.html')}?dsa=${encodeURIComponent(id)}` });
        return undefined;
      }
      case 'save': {
        const draft = payload as ProblemDraft;
        if (fromLeetcode && (!draft.leetcodeUrl || new URL(draft.leetcodeUrl).pathname.split('/')[2] !== new URL(sender.url!).pathname.split('/')[2])) {
          throw new Error('Save the current LeetCode problem only');
        }
        return store.saveProblem(draft);
      }
      case 'finish': return store.finishProblem(payload as string);
      case 'undo': {
        const { id, completedAt } = payload as { id: string; completedAt: string };
        return store.undoProblem(id, completedAt);
      }
      case 'delete': return store.deleteProblem(payload as string);
      case 'replace': {
        const { data, mode } = payload as { data: DSAData; mode: 'merge' | 'replace' };
        return store.replaceDSA(data, mode);
      }
      case 'reset': return store.resetDSA();
      default: throw new Error('Unsupported action');
    }
  };
  void run().then((value) => sendResponse({ ok: true, value }), (error: unknown) =>
    sendResponse({ ok: false, error: error instanceof Error ? error.message : 'Operation failed' }));
  return true;
});
