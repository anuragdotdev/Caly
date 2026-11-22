import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DSAProblem, ProblemDraft } from '../features/dsa/types';

let stop: (() => void) | undefined;
afterEach(() => {
  stop?.(); stop = undefined;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('LeetCode Save to Caly integration', () => {
  it('saves on the first click, extracts metadata, prevents duplicates and follows SPA navigation', async () => {
    const location = { href: 'https://leetcode.com/problems/two-sum/description/' };
    vi.stubGlobal('location', location);
    document.body.innerHTML = `<div data-track-load="description_content">
      <a id="problem-title" href="https://leetcode.com/problems/two-sum/">1. Two Sum</a>
      <div class="text-difficulty-easy">Easy</div>
      <a href="https://leetcode.com/tag/array/">Array</a>
      <a href="https://leetcode.com/tag/hash-table/">Hash Table</a>
    </div>`;
    const problems: DSAProblem[] = [];
    const drafts: ProblemDraft[] = [];
    let opened = 0;
    vi.stubGlobal('chrome', { runtime: { sendMessage: async ({ action, payload }: { action: string; payload?: unknown }) => {
      if (action === 'read') return { ok: true, value: { problems } };
      if (action === 'open') { opened++; return { ok: true }; }
      if (action === 'save') {
        const draft = payload as ProblemDraft;
        drafts.push(draft);
        const slug = new URL(draft.leetcodeUrl!).pathname.split('/')[2];
        const existing = problems.find((p) => p.slug === slug);
        if (existing) return { ok: false, error: `Already saved to Caly (${existing.id})` };
        const saved = { ...draft, id: `p${problems.length}`, slug } as DSAProblem;
        problems.push(saved);
        return { ok: true, value: saved };
      }
      throw new Error('Unknown action');
    } } });

    const module = await import('./leetcode');
    stop = module.stopLeetcodeIntegration;
    const getButton = () => document.querySelector('#caly-save-problem')?.shadowRoot?.querySelector('button') as HTMLButtonElement;
    expect(getButton().textContent).toBe('Save to Caly');
    expect(document.querySelector('#problem-title')?.nextElementSibling?.id).toBe('caly-save-problem');
    getButton().click();
    await vi.waitFor(() => expect(getButton().textContent).toBe('Saved to Caly ✓'));
    expect(drafts).toEqual([{ title: 'Two Sum', leetcodeUrl: 'https://leetcode.com/problems/two-sum/',
      difficulty: 'Easy', tags: ['Array', 'Hash Table'], revisionIntervals: [2, 7, 10] }]);
    expect(problems).toHaveLength(1);
    getButton().click();
    await vi.waitFor(() => expect(opened).toBe(1));

    // React-style SPA navigation changes the URL and replaces the description.
    location.href = 'https://leetcode.com/problems/missing-number/description/';
    document.body.innerHTML = '<div><a id="next-title" href="https://leetcode.com/problems/missing-number/">268. Missing Number</a><div class="text-difficulty-easy">Easy</div></div>';
    window.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(getButton().textContent).toBe('Save to Caly'));
    expect(document.querySelectorAll('#caly-save-problem')).toHaveLength(1);
    getButton().click();
    await vi.waitFor(() => expect(getButton().textContent).toBe('Saved to Caly ✓'));
    expect(drafts[1]?.title).toBe('Missing Number');
    expect(problems).toHaveLength(2);

    // Returning to a saved problem shows the existing state without creating another record.
    location.href = 'https://leetcode.com/problems/two-sum/';
    document.body.innerHTML = '<a href="https://leetcode.com/problems/two-sum/">1. Two Sum</a>';
    window.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(getButton().textContent).toBe('Already Saved'));
    expect(document.querySelectorAll('#caly-save-problem')).toHaveLength(1);
    expect(problems).toHaveLength(2);

    location.href = 'https://leetcode.com/contest/';
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(document.querySelector('#caly-save-problem')).toBeNull();
  });
});
