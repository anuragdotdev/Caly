import * as store from '../features/dsa/store';
import type { DSAData, ProblemDraft } from '../features/dsa/types';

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
