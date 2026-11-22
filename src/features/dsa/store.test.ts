import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DSA_KEY, parseDSA } from './store';

const draft = { title: 'Missing Number', leetcodeUrl: 'https://leetcode.com/problems/missing-number/', tags: ['Array'], revisionIntervals: [2, 7, 10] };

describe('DSA storage', () => {
  const saved: Record<string, unknown> = {};
  beforeEach(() => {
    delete saved[DSA_KEY];
    vi.stubGlobal('chrome', { storage: { local: {
      get: async (key: string) => ({ [key]: saved[key] }),
      set: async (values: Record<string, unknown>) => { Object.assign(saved, values); },
    } } });
  });
  it('stores under its own key and prevents duplicate URL variants even concurrently', async () => {
    const store = await import('./store');
    const results = await Promise.allSettled([store.saveProblem(draft), store.saveProblem({ ...draft, leetcodeUrl: draft.leetcodeUrl + 'description/' })]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await store.readDSA()).problems).toHaveLength(1);
    expect(Object.keys(saved)).toEqual([DSA_KEY]);
  });
  it('merges longer compatible revision history and rejects conflicts', async () => {
    const store = await import('./store');
    const original = await store.saveProblem(draft);
    const incoming = { version: 1, settings: { notificationsEnabled: false }, problems: [{ ...original, id: 'different' }] };
    await store.replaceDSA(incoming, 'merge');
    expect((await store.readDSA()).problems).toHaveLength(1);
    expect((await store.readDSA()).problems[0]?.id).toBe(original.id);
    const incompatible = { ...original, id: 'other', currentRevisionIndex: 1, nextReviewDate: '2026-11-19',
      revisionHistory: [{ completedAt: '2026-11-12T12:00:00.000Z', dueDate: '2026-11-12', intervalDays: 2 }] };
    const compatible = { ...incoming, problems: [incompatible] };
    await store.replaceDSA(compatible, 'merge');
    expect((await store.readDSA()).problems[0]?.revisionHistory).toHaveLength(1);
    await expect(store.replaceDSA({ ...compatible, problems: [{ ...incompatible,
      revisionHistory: [{ ...incompatible.revisionHistory[0]!, completedAt: '2026-11-13T12:00:00.000Z' }] }] }, 'merge')).rejects.toThrow('Conflicting');
    expect((await store.readDSA()).problems[0]?.revisionHistory).toHaveLength(1);
  });
  it('completes once, persists the record, and undoes the exact revision', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 10, 12));
    try {
      const store = await import('./store');
      const original = await store.saveProblem(draft);
      vi.setSystemTime(new Date(2026, 10, 12, 12));
      const done = await store.finishProblem(original.id);
      expect(done.nextReviewDate).toBe('2026-11-19');
      await expect(store.finishProblem(original.id)).rejects.toThrow('not due');
      expect((await store.readDSA()).problems[0]?.revisionHistory).toHaveLength(1);
      expect(await store.undoProblem(original.id, done.revisionHistory[0]!.completedAt)).toEqual(original);
      expect((await store.readDSA()).problems[0]).toEqual(original);
    } finally { vi.useRealTimers(); }
  });
  it('rejects unsupported schemas instead of silently deleting data', () => {
    expect(() => parseDSA({ version: 999, problems: [] })).toThrow('Unsupported');
  });
});
