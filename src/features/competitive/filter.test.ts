import { describe, expect, it } from 'vitest';
import { parseCodeforces } from './codeforces';
import { codeforcesFixture } from './fixtures';
import { matches } from './filter';
import type { Preferences } from './types';

const empty: Preferences = { version: 1, codeforces: { all: false, categories: [] },
  codechef: { all: false, categories: [] }, automaticSync: true };
const contests = parseCodeforces(codeforcesFixture, 0);

describe('preference matching', () => {
  it('does not import with empty selections', () => expect(contests.every((contest) => !matches(contest, empty))).toBe(true));
  it('matches any selected category of a multi-division round', () => {
    expect(matches(contests[0]!, { ...empty, codeforces: { all: false, categories: ['div2', 'div3'] } })).toBe(true);
    expect(matches(contests[1]!, { ...empty, codeforces: { all: false, categories: ['div2'] } })).toBe(false);
  });
  it('all overrides selections but never imports unknown classifications', () => {
    const preferences = { ...empty, codeforces: { all: true, categories: [] } };
    expect(matches(contests[0]!, preferences)).toBe(true);
    expect(matches(contests[2]!, preferences)).toBe(false);
  });
});
