import type { Category, Contest, Platform } from './types';

/** The feeds do not expose a division/category enum. Only recognized, bounded
 *  title formats or CodeChef's known contest-code families are classified. */
export function classify(platform: Platform, name: string, code?: string): Pick<Contest, 'categories' | 'classification'> {
  const categories: Category[] = [];
  if (platform === 'codeforces') {
    if (/\beducational codeforces round\b/i.test(name)) categories.push('educational');
    else if (/\bcodeforces global round\b/i.test(name)) categories.push('global');
    else if (/\bcodeforces round\b/i.test(name)) {
      for (const match of name.matchAll(/\bDiv\.?\s*([1-4])\b/gi)) {
        const category = `div${match[1]}` as Category;
        if (!categories.includes(category)) categories.push(category);
      }
    }
  } else {
    if (/^START\d+$/i.test(code ?? '') && /\bstarters\b/i.test(name)) categories.push('starters');
    else if (/^COOK\d+$/i.test(code ?? '') && /\bcook[- ]?off\b/i.test(name)) categories.push('cookoff');
    else if (/^LTIME\d+$/i.test(code ?? '') && /\blunch\s*time\b/i.test(name)) categories.push('lunchtime');
    else if (/^(?:[A-Z]+)\d{2}$/i.test(code ?? '') && /\b(?:long challenge|challenge)\b/i.test(name)) categories.push('long');
  }
  return { categories, classification: categories.length ? 'known' : 'unknown' };
}
