import { describe, expect, it } from 'vitest';
import { importDataFromFile } from './transfer';
import { emptyCompetitive, KEYS } from '../features/competitive/store';

function fileWith(content: string, name = 'backup.json'): File {
  return new File([content], name, { type: 'application/json' });
}

describe('importDataFromFile', () => {
  it('imports a valid backup', async () => {
    const backup = {
      version: 1,
      settings: {
        countdownTarget: '2027-05-01',
        countdownLabel: 'graduation',
        weekStartsOn: 'sunday',
        theme: 'light',
      },
      events: [
        {
          id: 'e1',
          title: 'Exam',
          date: '2026-12-04',
          type: 'examination',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      tasks: [],
    };

    const result = await importDataFromFile(fileWith(JSON.stringify(backup)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.settings.countdownLabel).toBe('graduation');
    expect(result.data.events).toHaveLength(1);
  });

  it('rejects invalid JSON without throwing', async () => {
    const result = await importDataFromFile(fileWith('{not json'));
    expect(result.ok).toBe(false);
  });

  it('rejects JSON that is not a DEADLINE. backup', async () => {
    const result = await importDataFromFile(fileWith(JSON.stringify({ hello: 'world' })));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('DEADLINE');
  });

  it('repairs a partially malformed backup instead of failing', async () => {
    const backup = {
      version: 1,
      settings: { countdownLabel: '', theme: 'neon' },
      events: [{ title: 'Good', date: '2026-01-05' }, { title: '' }],
      tasks: [{ title: 'Task' }],
    };
    const result = await importDataFromFile(fileWith(JSON.stringify(backup)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.events).toHaveLength(1);
    expect(result.data.settings.theme).toBe('dark');
    expect(result.data.settings.countdownLabel).toBe('year end');
  });

  it('retains the absence of DSA data in older backups', async () => {
    const result = await importDataFromFile(fileWith(JSON.stringify({ version: 1, events: [], tasks: [], settings: {} })));
    expect(result.ok).toBe(true);
    if (result.ok) { expect(result.backup.hasDSA).toBe(false); expect(result.backup.dsa).toBeUndefined(); }
  });

  it('imports a versioned backup with full DSA revision history', async () => {
    const problem = { id: 'p', title: 'Two Sum', slug: 'two-sum', leetcodeUrl: 'https://leetcode.com/problems/two-sum/',
      tags: ['Array'], savedAt: '2026-11-10T12:00:00.000Z', solvedAt: '2026-11-10', revisionIntervals: [2, 7],
      currentRevisionIndex: 1, nextReviewDate: '2026-11-19', status: 'active',
      revisionHistory: [{ dueDate: '2026-11-12', completedAt: '2026-11-12T12:00:00.000Z', intervalDays: 2 }] };
    const result = await importDataFromFile(fileWith(JSON.stringify({ version: 1, exportedAt: new Date().toISOString(),
      events: [], tasks: [], settings: {}, dsaVersion: 1, dsaProblems: [problem], dsaSettings: { notificationsEnabled: false } })));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.backup.dsa?.problems[0]?.revisionHistory).toEqual(problem.revisionHistory);
  });

  it('refuses unsupported DSA backups instead of clearing saved problems', async () => {
    const result = await importDataFromFile(fileWith(JSON.stringify({ version: 1, events: [], tasks: [],
      dsaVersion: 99, dsaProblems: [] })));
    expect(result.ok).toBe(false);
  });
  it('accepts optional competitive data in a version-1 backup', async () => {
    const state = emptyCompetitive();
    state.profile.codeforces.categories = ['div3'];
    const result = await importDataFromFile(fileWith(JSON.stringify({ version: 1, events: [], tasks: [], settings: {},
      [KEYS.profile]: state.profile, [KEYS.contests]: state.contests, [KEYS.sync]: state.sync })));
    expect(result.ok && result.backup.competitive?.profile.codeforces.categories).toEqual(['div3']);
  });
});
