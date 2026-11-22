import { createId } from '../../utils/id';
import { isDateString, todayString } from '../../utils/dates';
import { completeRevision, DEFAULT_INTERVALS, reviewDate, undoRevision, validateIntervals } from './engine';
import { normalizeLeetcodeUrl } from './url';
import type { DSAData, DSAProblem, ProblemDraft } from './types';

export const DSA_KEY = 'dsaProblems';
export const DSA_VERSION = 1;
export const emptyDSA = (): DSAData => ({ version: DSA_VERSION, problems: [], settings: { notificationsEnabled: false } });

// Never turn unknown future schemas or damaged records into an empty library.
export function parseDSA(raw: unknown): DSAData {
  if (raw === undefined) return emptyDSA();
  if (!raw || typeof raw !== 'object') throw new Error('Invalid DSA storage; no data was changed');
  const data = raw as Record<string, unknown>;
  if (data.version !== DSA_VERSION || !Array.isArray(data.problems)) throw new Error('Unsupported DSA storage version');
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  for (const problem of data.problems) {
    if (!problem || typeof problem !== 'object') throw new Error('Invalid DSA problem');
    const p = problem as DSAProblem;
    if (typeof p.id !== 'string' || !p.id || typeof p.title !== 'string' || !p.title ||
      !Array.isArray(p.tags) || !p.tags.every((tag) => typeof tag === 'string') ||
      !isDateString(p.solvedAt) || !Number.isFinite(Date.parse(p.savedAt)) ||
      (p.slug !== undefined && (typeof p.slug !== 'string' || normalizeLeetcodeUrl(`https://leetcode.com/problems/${p.slug}/`)?.slug !== p.slug)) ||
      (p.leetcodeUrl !== undefined && !normalizeLeetcodeUrl(p.leetcodeUrl)) ||
      (p.leetcodeUrl !== undefined && normalizeLeetcodeUrl(p.leetcodeUrl)?.slug !== p.slug) ||
      (p.difficulty !== undefined && !['Easy', 'Medium', 'Hard'].includes(p.difficulty)) ||
      !Array.isArray(p.revisionHistory) ||
      !validateIntervals(p.revisionIntervals) || !Number.isInteger(p.currentRevisionIndex) ||
      p.currentRevisionIndex < 0 || p.currentRevisionIndex > p.revisionIntervals.length ||
      p.revisionHistory.length !== p.currentRevisionIndex ||
      p.revisionHistory.some((record, index) => !record || !Number.isFinite(Date.parse(record.completedAt)) || !isDateString(record.dueDate) || !Number.isSafeInteger(record.intervalDays) || record.intervalDays !== p.revisionIntervals[index]) ||
      (p.status !== 'active' && p.status !== 'completed') ||
      (p.status === 'active' && (!isDateString(p.nextReviewDate) || p.currentRevisionIndex === p.revisionIntervals.length)) ||
      (p.status === 'completed' && (p.nextReviewDate !== undefined || p.currentRevisionIndex !== p.revisionIntervals.length))) throw new Error('Invalid DSA problem');
    if (seenIds.has(p.id) || (p.slug && seenSlugs.has(p.slug))) throw new Error('Duplicate DSA problem in storage');
    seenIds.add(p.id);
    if (p.slug) seenSlugs.add(p.slug);
  }
  return { version: DSA_VERSION, problems: data.problems as DSAProblem[],
    settings: { notificationsEnabled: (data.settings as DSAData['settings'] | undefined)?.notificationsEnabled === true } };
}

let queue: Promise<unknown> = Promise.resolve();
const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
  const result = queue.then(work, work);
  queue = result.then(() => undefined, () => undefined);
  return result;
};

let fallback = emptyDSA();
export async function readDSA(): Promise<DSAData> {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return fallback;
  const result = await chrome.storage.local.get(DSA_KEY);
  return parseDSA(result[DSA_KEY]);
}

async function writeDSA(data: DSAData): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) { fallback = data; return; }
  await chrome.storage.local.set({ [DSA_KEY]: data });
}

export function mutateDSA<T>(updater: (data: DSAData) => { data: DSAData; result: T }): Promise<T> {
  return enqueue(async () => {
    const { data, result } = updater(await readDSA());
    await writeDSA(data);
    return result;
  });
}

export function saveProblem(draft: ProblemDraft): Promise<DSAProblem> {
  return mutateDSA((data) => {
    const title = draft.title.trim();
    if (!title) throw new Error('Problem name is required');
    if (!validateIntervals(draft.revisionIntervals)) throw new Error('Intervals must be increasing positive integers');
    const normalized = draft.leetcodeUrl?.trim() ? normalizeLeetcodeUrl(draft.leetcodeUrl) : null;
    if (draft.leetcodeUrl?.trim() && !normalized) throw new Error('Enter a valid LeetCode problem URL');
    const duplicate = normalized && data.problems.find((p) => p.slug === normalized.slug && p.id !== draft.id);
    if (duplicate) throw new Error(`Already saved to Caly (${duplicate.id})`);
    const existing = data.problems.find((p) => p.id === draft.id);
    if (draft.id && !existing) throw new Error('Problem not found');
    if (existing && (draft.revisionIntervals.length < existing.currentRevisionIndex ||
      existing.revisionHistory.some((record, index) => draft.revisionIntervals[index] !== record.intervalDays))) {
      throw new Error('Completed revision intervals cannot be changed');
    }
    const now = new Date();
    const problem: DSAProblem = existing ? {
      ...existing, title, slug: normalized?.slug, leetcodeUrl: normalized?.url,
      difficulty: draft.difficulty, tags: draft.tags,
      // Changing future intervals must not rewrite completed history.
      revisionIntervals: draft.revisionIntervals,
      nextReviewDate: existing.currentRevisionIndex < draft.revisionIntervals.length
        ? reviewDate(existing.currentRevisionIndex === 0 ? existing.solvedAt
          : todayString(new Date(existing.revisionHistory.at(-1)!.completedAt)), draft.revisionIntervals[existing.currentRevisionIndex]!)
        : undefined,
      status: existing.currentRevisionIndex < draft.revisionIntervals.length ? 'active' : 'completed',
    } : {
      id: createId(), title, slug: normalized?.slug, leetcodeUrl: normalized?.url,
      difficulty: draft.difficulty, tags: draft.tags,
      savedAt: now.toISOString(), solvedAt: todayString(now),
      revisionIntervals: draft.revisionIntervals, currentRevisionIndex: 0,
      nextReviewDate: reviewDate(todayString(now), draft.revisionIntervals[0]!),
      revisionHistory: [], status: 'active',
    };
    return { data: { ...data, problems: existing
      ? data.problems.map((p) => p.id === existing.id ? problem : p) : [...data.problems, problem] }, result: problem };
  });
}

export function finishProblem(id: string): Promise<DSAProblem> {
  return mutateDSA((data) => {
    const current = data.problems.find((p) => p.id === id);
    if (!current) throw new Error('Problem not found');
    const result = completeRevision(current);
    return { data: { ...data, problems: data.problems.map((p) => p.id === id ? result : p) }, result };
  });
}

export function undoProblem(id: string, completedAt: string): Promise<DSAProblem> {
  return mutateDSA((data) => {
    const current = data.problems.find((p) => p.id === id);
    if (!current) throw new Error('Problem not found');
    const result = undoRevision(current, completedAt);
    return { data: { ...data, problems: data.problems.map((p) => p.id === id ? result : p) }, result };
  });
}

export function deleteProblem(id: string): Promise<void> {
  return mutateDSA((data) => ({ data: { ...data, problems: data.problems.filter((p) => p.id !== id) }, result: undefined }));
}

export function replaceDSA(incoming: DSAData, mode: 'merge' | 'replace'): Promise<void> {
  const checked = parseDSA(incoming);
  return mutateDSA((data) => {
    if (mode === 'replace') return { data: checked, result: undefined };
    const problems = [...data.problems];
    for (const problem of checked.problems) {
      const index = problems.findIndex((p) => (problem.slug && p.slug === problem.slug) || p.id === problem.id);
      if (index < 0) { problems.push(problem); continue; }
      const current = problems[index]!;
      const overlap = Math.min(problem.revisionHistory.length, current.revisionHistory.length);
      if (problem.revisionHistory.slice(0, overlap).some((record, i) => {
        const previous = current.revisionHistory[i]!;
        return record.completedAt !== previous.completedAt || record.dueDate !== previous.dueDate || record.intervalDays !== previous.intervalDays;
      })) {
        throw new Error(`Conflicting revision histories for ${current.title}; choose replace or resolve manually`);
      }
      if (problem.revisionHistory.length > current.revisionHistory.length) problems[index] = { ...problem, id: current.id };
    }
    return { data: { ...data, problems }, result: undefined };
  });
}

export function resetDSA(): Promise<void> {
  return mutateDSA(() => ({ data: emptyDSA(), result: undefined }));
}

export { DEFAULT_INTERVALS };
