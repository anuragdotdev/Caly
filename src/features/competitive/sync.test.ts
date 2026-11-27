import { describe, expect, it } from 'vitest';
import { emptyCompetitive } from './store';
import { reconcile } from './sync';
import { parseCodeforces } from './codeforces';
import { codeforcesFixture } from './fixtures';

const contest = parseCodeforces(codeforcesFixture, 0)[0]!;
describe('contest reconciliation', () => {
  it('deduplicates, updates rescheduled contests, and retains removals', () => {
    const base = emptyCompetitive();
    base.profile.codeforces.categories = ['div1'];
    const initial = reconcile(base, 'codeforces', [contest, contest], 1);
    expect(initial.contests.records).toHaveLength(1);
    expect(initial.contests.records[0]?.disposition).toBe('imported');
    const removed = { ...initial, contests: { version: 1 as const, records: [{ ...initial.contests.records[0]!, disposition: 'removed' as const }] } };
    const moved = reconcile(removed, 'codeforces', [{ ...contest, startTime: contest.startTime + 3600000 }], 2);
    expect(moved.contests.records[0]).toMatchObject({ disposition: 'removed', contest: { startTime: contest.startTime + 3600000 } });
  });
  it('does not mistake an empty feed for cancellation', () => {
    const state = reconcile(emptyCompetitive(), 'codeforces', [contest], 1);
    expect(reconcile(state, 'codeforces', [], 2).contests.records[0]?.contest.status).toBe('upcoming');
  });
  it('does not import cancelled contests', () => {
    const state = emptyCompetitive(); state.profile.codeforces.all = true;
    expect(reconcile(state, 'codeforces', [{ ...contest, status: 'cancelled' }], 1).contests.records[0]?.disposition).toBe('excluded');
  });
});
