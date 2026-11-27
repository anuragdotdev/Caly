import type { Category, Contest, Preferences } from './types';

export const OPTIONS: Record<Contest['platform'], { id: Category; label: string }[]> = {
  codeforces: [
    { id: 'div1', label: 'Div. 1' }, { id: 'div2', label: 'Div. 2' },
    { id: 'div3', label: 'Div. 3' }, { id: 'div4', label: 'Div. 4' },
    { id: 'educational', label: 'Educational Rounds' }, { id: 'global', label: 'Global Rounds' },
  ],
  codechef: [
    { id: 'starters', label: 'Starters' }, { id: 'long', label: 'Long Challenge' },
    { id: 'cookoff', label: 'Cook-Off' }, { id: 'lunchtime', label: 'LunchTime' },
  ],
};

export function matches(contest: Contest, preferences: Preferences): boolean {
  if (contest.status !== 'upcoming' || contest.classification !== 'known') return false;
  const selection = preferences[contest.platform];
  return selection.all || contest.categories.some((category) => selection.categories.includes(category));
}
