import { useState } from 'react';
import { finishDSA, undoDSA } from './api';
import { getDueProblems } from './engine';
import type { DSAProblem } from './types';
import { formatLongDate } from '../../utils/dates';
import { DashboardEmptyState, DashboardSectionActions, DashboardSectionHeader } from '../../components/ui/DashboardSection';

interface Props {
  problems: DSAProblem[];
  today: string;
  onSave: () => void;
  onLibrary: () => void;
  onChange: () => void;
}

export function DSARevisionDashboard({ problems, today, onSave, onLibrary, onChange }: Props) {
  const [feedback, setFeedback] = useState<{ id: string; completedAt: string; message: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const due = getDueProblems(problems, today);

  const complete = async (id: string) => {
    setBusy(id);
    setError('');
    try {
      const result = await finishDSA(id);
      setFeedback({
        id,
        completedAt: result.revisionHistory.at(-1)!.completedAt,
        message: result.nextReviewDate
          ? `Next revision ${formatLongDate(result.nextReviewDate)}`
          : 'All revisions complete',
      });
      onChange();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not complete revision');
    } finally {
      setBusy(null);
    }
  };

  const undo = async () => {
    if (!feedback) return;
    try {
      await undoDSA(feedback.id, feedback.completedAt);
      setFeedback(null);
      onChange();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not undo revision');
    }
  };

  return (
    <section aria-labelledby="dsa-heading" className="min-w-0">
      <DashboardSectionHeader id="dsa-heading" title="DSA Revision" trailing={(
        <span className={`shrink-0 text-[10px] tracking-[0.08em] ${due.length ? 'text-amber' : 'text-text-3'}`}>
          {due.length} due
        </span>
      )} />

      {due.length === 0 ? (
        <DashboardEmptyState message="No revisions due" />
      ) : (
          <ul className="divide-y divide-line-soft">
            {due.map((problem) => (
              <li key={problem.id} className="flex min-w-0 items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[13px] leading-snug text-text">{problem.title}</p>
                  <p className="mt-1 break-words text-[10px] leading-relaxed text-text-3">
                    {[problem.difficulty, ...problem.tags].filter(Boolean).join(' · ') || 'No details'}
                  </p>
                  <p className={`mt-0.5 text-[10px] ${problem.nextReviewDate! < today ? 'text-amber' : 'text-text-3'}`}>
                    {problem.nextReviewDate! < today ? `Overdue · ${formatLongDate(problem.nextReviewDate!)}` : 'Due today'}
                  </p>
                </div>
                <button type="button" disabled={busy === problem.id} onClick={() => void complete(problem.id)}
                  aria-label={`Complete revision for ${problem.title}`}
                  className="shrink-0 rounded-md border border-line px-2.5 py-1.5 text-[11px] text-text-2 transition-colors hover:border-text-2 hover:bg-surface-2 hover:text-text disabled:opacity-50">
                  {busy === problem.id ? 'Saving…' : 'Done'}
                </button>
              </li>
            ))}
          </ul>
      )}

      {feedback && (
        <p role="status" className="mt-3 text-[11px] leading-relaxed text-done">
          Revision completed ✓ <span className="text-text-3">· {feedback.message}</span>
          <button type="button" onClick={() => void undo()} className="ml-2 text-text-2 underline underline-offset-2 hover:text-text">Undo</button>
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-[11px] text-danger">{error}</p>}

      <DashboardSectionActions label="Save problem" onAdd={onSave}
        secondary={{ label: 'View library', onClick: onLibrary }} />
    </section>
  );
}
