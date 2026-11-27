import { describe, expect, it } from 'vitest';
import { emptyCompetitive, KEYS, parseCompetitive } from './store';
import { visibleContests, contestEvent } from './calendarView';
import { parseCodechef } from './codechef';
import { codechefFixture } from './fixtures';
import { toDateString } from '../../utils/dates';

describe('competitive storage and calendar projection', () => {
  it('defaults missing keys without changing old application data', () => {
    expect(parseCompetitive({ 'deadline:data': { events: ['untouched'] } })).toEqual(emptyCompetitive());
  });
  it('round-trips versioned competitive backup and refuses invalid preferences', () => {
    const data = emptyCompetitive();
    const raw = { [KEYS.profile]: data.profile, [KEYS.contests]: data.contests, [KEYS.sync]: data.sync };
    expect(parseCompetitive(raw)).toEqual(data);
    expect(() => parseCompetitive({ [KEYS.profile]: { ...data.profile, codechef: { all: false, categories: ['invented'] } } })).toThrow();
  });
  it('projects only future imported contests into local calendar dates', () => {
    const contest = parseCodechef(codechefFixture, 0)[0]!;
    const records = [{ contest, disposition: 'imported' as const }, { contest: { ...contest, id: 'codechef:other' }, disposition: 'removed' as const }];
    expect(visibleContests(records, 0)).toHaveLength(1);
    expect(contestEvent(records[0]!).date).toBe(toDateString(new Date(contest.startTime)));
    expect(visibleContests(records, contest.startTime + 1)).toHaveLength(0);
  });
});
