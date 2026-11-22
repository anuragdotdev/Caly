import { describe, expect, it } from 'vitest';
import { completeRevision, getDueProblems, getOverdueProblems, getUpcomingProblems, reviewDate, undoRevision, validateIntervals } from './engine';
import { normalizeLeetcodeUrl } from './url';
import type { DSAProblem } from './types';

const problem = (): DSAProblem => ({ id: 'p', title: 'Missing Number', slug: 'missing-number',
  leetcodeUrl: 'https://leetcode.com/problems/missing-number/', tags: ['Array'],
  savedAt: '2026-11-10T12:00:00.000Z', solvedAt: '2026-11-10', revisionIntervals: [2, 7, 10],
  currentRevisionIndex: 0, nextReviewDate: '2026-11-12', revisionHistory: [], status: 'active' });

describe('DSA revision engine', () => {
  it('advances dates and preserves history through completion', () => {
    const first = completeRevision(problem(), new Date(2026, 10, 12, 12));
    expect(first.nextReviewDate).toBe('2026-11-19');
    expect(first.revisionHistory[0]?.dueDate).toBe('2026-11-12');
    const second = completeRevision(first, new Date(2026, 10, 19, 12));
    expect(second.nextReviewDate).toBe('2026-11-29');
    const third = completeRevision(second, new Date(2026, 10, 29, 12));
    expect(third.status).toBe('completed');
    expect(third.nextReviewDate).toBeUndefined();
    expect(third.revisionHistory).toHaveLength(3);
    expect(() => completeRevision(third, new Date(2026, 10, 29))).toThrow();
    expect(undoRevision(third, third.revisionHistory[2]!.completedAt)).toEqual(second);
  });

  it('classifies overdue and upcoming, and schedules late completions from actual date', () => {
    expect(getDueProblems([problem()], '2026-11-12')).toHaveLength(1);
    expect(getOverdueProblems([problem()], '2026-11-14')).toHaveLength(1);
    expect(getUpcomingProblems([problem()], '2026-11-11')).toHaveLength(1);
    expect(completeRevision(problem(), new Date(2026, 10, 14, 12)).nextReviewDate).toBe('2026-11-21');
  });

  it('handles year boundaries and DST as calendar days', () => {
    expect(reviewDate('2026-12-31', 2)).toBe('2027-01-02');
    expect(reviewDate('2026-03-07', 2)).toBe('2026-03-09');
  });

  it('validates custom intervals and normalizes URL variants', () => {
    expect(validateIntervals([2, 7, 10])).toBe(true);
    expect(validateIntervals([2, 2])).toBe(false);
    expect(validateIntervals([])).toBe(false);
    expect(normalizeLeetcodeUrl('https://leetcode.com/problems/missing-number/description/?envType=foo')).toEqual(normalizeLeetcodeUrl('https://leetcode.com/problems/missing-number/'));
    expect(normalizeLeetcodeUrl('https://evil.example/problems/missing-number/')).toBeNull();
  });
});
