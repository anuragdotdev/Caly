import { addDays, parseLocalDate, toDateString, todayString } from '../../utils/dates';
import type { DSAProblem } from './types';

export const DEFAULT_INTERVALS = [2, 7, 10];

export function validateIntervals(values: number[]): boolean {
  return values.length > 0 && values.every((value, index) =>
    Number.isSafeInteger(value) && value > 0 && (index === 0 || value > values[index - 1]!));
}

export function reviewDate(date: string, days: number): string {
  const parsed = parseLocalDate(date);
  if (!parsed) throw new Error('Invalid review date');
  return toDateString(addDays(parsed, days));
}

export function isDue(problem: DSAProblem, today = todayString()): boolean {
  return problem.status === 'active' && !!problem.nextReviewDate && problem.nextReviewDate <= today;
}

export function getDueProblems(problems: DSAProblem[], today = todayString()): DSAProblem[] {
  return problems.filter((problem) => isDue(problem, today))
    .sort((a, b) => (a.nextReviewDate ?? '').localeCompare(b.nextReviewDate ?? ''));
}

export function getOverdueProblems(problems: DSAProblem[], today = todayString()): DSAProblem[] {
  return getDueProblems(problems, today).filter((problem) => problem.nextReviewDate! < today);
}

export function getUpcomingProblems(problems: DSAProblem[], today = todayString()): DSAProblem[] {
  return problems.filter((problem) => problem.status === 'active' && !!problem.nextReviewDate && problem.nextReviewDate > today)
    .sort((a, b) => a.nextReviewDate!.localeCompare(b.nextReviewDate!));
}

export function completeRevision(problem: DSAProblem, now = new Date()): DSAProblem {
  const today = todayString(now);
  if (!isDue(problem, today)) throw new Error('This problem is not due');
  const index = problem.currentRevisionIndex;
  const nextIndex = index + 1;
  return {
    ...problem,
    revisionHistory: [...problem.revisionHistory, {
      completedAt: now.toISOString(),
      dueDate: problem.nextReviewDate!,
      intervalDays: problem.revisionIntervals[index]!,
    }],
    currentRevisionIndex: nextIndex,
    nextReviewDate: nextIndex < problem.revisionIntervals.length
      ? reviewDate(today, problem.revisionIntervals[nextIndex]!) : undefined,
    status: nextIndex < problem.revisionIntervals.length ? 'active' : 'completed',
  };
}

export function undoRevision(problem: DSAProblem, completedAt: string): DSAProblem {
  const last = problem.revisionHistory.at(-1);
  if (!last || last.completedAt !== completedAt) throw new Error('Revision can no longer be undone');
  return {
    ...problem,
    revisionHistory: problem.revisionHistory.slice(0, -1),
    currentRevisionIndex: problem.currentRevisionIndex - 1,
    nextReviewDate: last.dueDate,
    status: 'active',
  };
}
