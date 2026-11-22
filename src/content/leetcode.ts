import { DEFAULT_INTERVALS } from '../features/dsa/engine';
import { normalizeLeetcodeUrl } from '../features/dsa/url';
import type { DSAProblem, ProblemDraft } from '../features/dsa/types';

let host: HTMLElement | null = null;
let button: HTMLButtonElement | null = null;
let currentSlug = '';
let savedId = '';
let generation = 0;
let saving = false;

async function request<T>(action: string, payload?: unknown): Promise<T> {
  const result = await chrome.runtime.sendMessage({ type: 'caly:dsa', action, payload }) as
    { ok: boolean; value?: T; error?: string };
  if (!result?.ok) throw new Error(result?.error ?? 'Could not connect to Caly');
  return result.value as T;
}

function cleanTitle(text: string): string {
  return text.replace(/^\s*\d+\.\s*/, '').replace(/\s*[-|]\s*LeetCode.*$/i, '').trim();
}

function matchesTitle(text: string, slug: string): boolean {
  const normalized = cleanTitle(text).toLowerCase().replace(/[^a-z0-9]/g, '');
  return !!normalized && normalized === slug.replace(/-/g, '');
}

/** Prefer the current problem's link, not a stale SPA meta tag or an unrelated heading. */
function titleElement(slug: string): HTMLElement | null {
  const links = document.querySelectorAll<HTMLAnchorElement>('a[href*="/problems/"]');
  for (const link of links) {
    const parsed = normalizeLeetcodeUrl(link.href);
    if (parsed?.slug === slug && matchesTitle(link.textContent ?? '', slug)) return link;
  }
  const headings = document.querySelectorAll<HTMLElement>('h1, h2, [class*="text-title-large"]');
  for (const heading of headings) {
    if (matchesTitle(heading.textContent ?? '', slug)) return heading;
  }
  return null;
}

function findTitle(slug: string): string {
  const visible = titleElement(slug);
  if (visible) return cleanTitle(visible.textContent ?? '');
  const meta = document.querySelector('meta[property="og:title"]')?.getAttribute('content') ?? '';
  if (matchesTitle(meta, slug)) return cleanTitle(meta);
  if (matchesTitle(document.title, slug)) return cleanTitle(document.title);
  return slug.split('-').map((part) => part[0]?.toUpperCase() + part.slice(1)).join(' ');
}

function problemArea(slug: string): Element {
  const title = titleElement(slug);
  return title?.closest('[data-track-load="description_content"], [data-cy="question-detail-main-tabs"], [class*="question-content"], [class*="description"]')
    ?? document.querySelector('[data-track-load="description_content"], [class*="question-content"]')
    ?? title?.parentElement?.parentElement ?? document.body;
}

function findDifficulty(slug: string): DSAProblem['difficulty'] {
  const area = problemArea(slug);
  const selectors = '[data-difficulty], [class*="text-difficulty"], [class*="difficulty"]';
  const candidates = [...area.querySelectorAll(selectors), ...document.querySelectorAll(selectors)];
  for (const node of candidates) {
    const value = node.getAttribute('data-difficulty') ?? node.textContent?.trim();
    if (value === 'Easy' || value === 'Medium' || value === 'Hard') return value;
  }
  return undefined;
}

function findTags(slug: string): string[] {
  const area = problemArea(slug);
  const tags = [...area.querySelectorAll<HTMLAnchorElement>('a[href*="/tag/"]')]
    .filter((link) => {
      try { return new URL(link.href).hostname === 'leetcode.com' && /^\/tag\/[^/]+\/?$/.test(new URL(link.href).pathname); }
      catch { return false; }
    })
    .map((link) => link.textContent?.trim() ?? '')
    .filter((tag) => tag.length > 0 && tag.length < 60);
  return [...new Set(tags)];
}

function setState(label: string, disabled = false): void {
  if (!button) return;
  button.textContent = label;
  button.disabled = disabled;
  button.setAttribute('aria-label', label);
  button.dataset.state = label === 'Saved to Caly ✓' ? 'done' : label === 'Already Saved' ? 'saved' : 'default';
}

function placeButton(slug: string): void {
  if (!host) return;
  const title = titleElement(slug);
  // A title link/heading is the least intrusive attachment point. If LeetCode
  // has not rendered it yet, keep a visible floating button until it appears.
  if (title?.parentElement) {
    host.removeAttribute('data-floating');
    if (host.previousElementSibling !== title || host.parentElement !== title.parentElement) {
      title.insertAdjacentElement('afterend', host);
    }
  } else {
    host.setAttribute('data-floating', '');
    if (host.parentElement !== document.body) document.body.append(host);
  }
}

async function saveCurrentProblem(slug: string, stamp: number): Promise<void> {
  if (savedId) { await request('open', savedId); return; }
  if (saving) return;
  saving = true;
  setState('Saving…', true);
  const parsed = normalizeLeetcodeUrl(location.href);
  if (!parsed || parsed.slug !== slug) { saving = false; return; }
  const draft: ProblemDraft = {
    title: findTitle(slug),
    leetcodeUrl: parsed.url,
    difficulty: findDifficulty(slug),
    tags: findTags(slug),
    revisionIntervals: [...DEFAULT_INTERVALS],
  };
  try {
    const saved = await request<DSAProblem>('save', draft);
    if (stamp !== generation) return;
    savedId = saved.id;
    setState('Saved to Caly ✓');
    if (button) button.title = 'Open in Caly library';
  } catch (reason) {
    if (stamp !== generation) return;
    const message = reason instanceof Error ? reason.message : 'Save failed';
    const duplicate = /^Already saved to Caly \(([^)]+)\)$/.exec(message);
    if (duplicate) {
      savedId = duplicate[1]!;
      setState('Already Saved');
      if (button) button.title = 'Open in Caly library';
    } else {
      setState('Retry');
      if (button) button.title = message;
    }
  } finally {
    if (stamp === generation) saving = false;
  }
}

function show(): void {
  const parsed = normalizeLeetcodeUrl(location.href);
  if (!parsed) {
    host?.remove(); host = null; button = null; currentSlug = ''; savedId = ''; saving = false;
    generation++;
    return;
  }
  if (host?.isConnected && currentSlug === parsed.slug) { placeButton(parsed.slug); return; }
  host?.remove(); currentSlug = parsed.slug; savedId = ''; saving = false;
  const stamp = ++generation;
  host = document.createElement('span');
  host.id = 'caly-save-problem';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `:host{display:inline-flex;align-items:center;vertical-align:middle;margin-inline:6px}:host([data-floating]){position:fixed;right:16px;top:72px;z-index:2147483646;margin:0;box-shadow:0 3px 16px #0005}button{font:500 11px -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;letter-spacing:.02em;cursor:pointer;white-space:nowrap;border:1px solid #454545;background:#111;color:#eee;border-radius:6px;padding:7px 10px;transition:border-color .15s,background-color .15s,color .15s}button:hover{background:#1b1b1b;border-color:#888;color:#fff}button:focus-visible{outline:1px solid #fff;outline-offset:2px}button:disabled{opacity:.7;cursor:wait}button[data-state=done]{color:#7fa87f}button[data-state=saved]{color:#aaa}`;
  button = document.createElement('button');
  button.type = 'button';
  setState('Save to Caly');
  shadow.append(style, button);
  placeButton(parsed.slug);
  button.addEventListener('click', () => { void saveCurrentProblem(parsed.slug, stamp); });
  void request<{ problems: DSAProblem[] }>('read').then((data) => {
    if (generation !== stamp || saving || savedId) return;
    const existing = data.problems.find((problem) => problem.slug === parsed.slug);
    if (existing) {
      savedId = existing.id;
      setState('Already Saved');
      if (button) button.title = 'Open in Caly library';
    }
  }).catch(() => { /* Save remains available if the status check fails. */ });
}

let scheduled = false;
const observer = new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { scheduled = false; show(); });
});
observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
window.addEventListener('popstate', show);
window.addEventListener('pageshow', show);
show();

/** Useful when mounting the script in a DOM test. */
export function stopLeetcodeIntegration(): void {
  observer.disconnect();
  window.removeEventListener('popstate', show);
  window.removeEventListener('pageshow', show);
  host?.remove(); host = null; button = null;
}
