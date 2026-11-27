import { describe, expect, it } from 'vitest';
import { parseCodeforces } from './codeforces';
import { parseCodechef } from './codechef';
import { codeforcesFixture, codechefFixture } from './fixtures';

describe('contest adapters and classification', () => {
  it('recognizes multiple Codeforces divisions without treating scoring type as division', () => {
    const contests = parseCodeforces(codeforcesFixture, 0);
    expect(contests[0]?.categories).toEqual(['div1', 'div2']);
    expect(contests[1]?.categories).toEqual(['educational']);
    expect(contests[2]?.classification).toBe('unknown');
  });
  it('uses CodeChef code and name and parses the explicit timezone', () => {
    const contests = parseCodechef(codechefFixture, 0);
    expect(contests[0]).toMatchObject({ id: 'codechef:START300', categories: ['starters'], duration: 120 });
    expect(contests[0]?.startTime).toBe(Date.parse('2030-01-01T14:30:00Z'));
    expect(contests[1]?.classification).toBe('unknown');
  });
  it('refuses invalid envelopes instead of treating outages as no contests', () => {
    expect(() => parseCodeforces({ status: 'FAILED', comment: 'rate limit' })).toThrow('rate limit');
    expect(() => parseCodechef({ status: 'success' })).toThrow();
  });
});
