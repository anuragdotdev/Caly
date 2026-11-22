import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { inputClass, selectClass } from '../../components/ui/Field';
import { formatLongDate } from '../../utils/dates';
import { getDueProblems, getUpcomingProblems, reviewDate } from './engine';
import { deleteDSA } from './api';
import type { DSAProblem } from './types';

type Tab = 'Due' | 'Upcoming' | 'Library' | 'Completed';

interface Props {
  open: boolean;
  problems: DSAProblem[];
  today: string;
  requestedId?: string | null;
  onClose: () => void;
  onEdit: (problem: DSAProblem) => void;
  onChange: () => void;
}

export function ProblemLibrary({ open, problems, today, requestedId, onClose, onEdit, onChange }: Props) {
  const [tab, setTab] = useState<Tab>(() => new URLSearchParams(window.location.search).has('dsa') ? 'Library' : 'Due');
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [topic, setTopic] = useState('');
  const [sort, setSort] = useState('review');
  const [selected, setSelected] = useState<DSAProblem | null>(() => {
    const id = new URLSearchParams(window.location.search).get('dsa');
    return id ? { id } as DSAProblem : null;
  });
  const [deleting, setDeleting] = useState<DSAProblem | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!requestedId || !open) return;
    const match = problems.find((problem) => problem.id === requestedId);
    if (match) { setTab('Library'); setSelected(match); }
  }, [requestedId, open, problems]);

  const topics = useMemo(() => [...new Set(problems.flatMap((problem) => problem.tags))].sort(), [problems]);
  const visible = useMemo(() => {
    const source = tab === 'Due' ? getDueProblems(problems, today)
      : tab === 'Upcoming' ? getUpcomingProblems(problems, today)
        : tab === 'Completed' ? problems.filter((problem) => problem.status === 'completed') : problems;
    return source.filter((problem) => problem.title.toLowerCase().includes(query.toLowerCase())
      && (!difficulty || problem.difficulty === difficulty)
      && (!topic || problem.tags.includes(topic)))
      .sort((a, b) => sort === 'saved' ? b.savedAt.localeCompare(a.savedAt)
        : (a.nextReviewDate ?? '9999').localeCompare(b.nextReviewDate ?? '9999'));
  }, [problems, today, tab, query, difficulty, topic, sort]);
  const current = selected && problems.find((problem) => problem.id === selected.id);

  const remove = async (problem: DSAProblem) => {
    try {
      await deleteDSA(problem.id);
      setDeleting(null);
      setSelected(null);
      setError('');
      onChange();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete problem');
      setDeleting(null);
    }
  };

  return (
    <>
      <Modal open={open} title="DSA Library" size="wide" onClose={onClose}>
        <div role="tablist" aria-label="Problem views" className="flex flex-wrap gap-x-4 gap-y-2 border-b border-line-soft pb-3">
          {(['Due', 'Upcoming', 'Library', 'Completed'] as Tab[]).map((name) => (
            <button type="button" role="tab" aria-selected={tab === name} key={name}
              onClick={() => { setTab(name); setSelected(null); }}
              className={`text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors ${tab === name ? 'text-text' : 'text-text-3 hover:text-text-2'}`}>
              {name}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <input aria-label="Search problems" className={inputClass} value={query} placeholder="Search problems"
            onChange={(event) => setQuery(event.target.value)} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <select aria-label="Filter difficulty" className={selectClass} value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              <option value="">All difficulties</option>
              {['Easy', 'Medium', 'Hard'].map((value) => <option key={value}>{value}</option>)}
            </select>
            <select aria-label="Filter topic" className={selectClass} value={topic} onChange={(event) => setTopic(event.target.value)}>
              <option value="">All topics</option>
              {topics.map((value) => <option key={value}>{value}</option>)}
            </select>
            <select aria-label="Sort problems" className={`${selectClass} col-span-2 sm:col-span-1`} value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="review">Review date</option>
              <option value="saved">Recently saved</option>
            </select>
          </div>
        </div>

        <div className="grid min-w-0 gap-5 border-t border-line-soft pt-4 sm:grid-cols-2 sm:gap-6">
          <div className="min-w-0">
            <p className="mb-2 text-[10px] uppercase tracking-[0.1em] text-text-3">{visible.length} {visible.length === 1 ? 'problem' : 'problems'}</p>
            <ul className="max-h-[35vh] divide-y divide-line-soft overflow-y-auto sm:max-h-[48vh]">
              {visible.map((problem) => (
                <li key={problem.id}>
                  <button type="button" aria-pressed={current?.id === problem.id} onClick={() => setSelected(problem)}
                    className={`w-full rounded-md px-2 py-2.5 text-left transition-colors hover:bg-surface-2 ${current?.id === problem.id ? 'bg-surface-2' : ''}`}>
                    <span className="block break-words text-[13px] leading-snug text-text">{problem.title}</span>
                    <span className="mt-1 block break-words text-[10px] leading-relaxed text-text-3">
                      {problem.difficulty ?? 'Unrated'} · {problem.status === 'completed' ? 'Completed' : `Review ${formatLongDate(problem.nextReviewDate!)}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {visible.length === 0 && <p className="py-5 text-[12px] text-text-3">No problems found</p>}
          </div>

          <div className="min-w-0 border-t border-line-soft pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            {!current ? <p className="py-6 text-[12px] text-text-3">Select a problem to see its revision schedule.</p> : (
              <div className="space-y-4 text-[12px] text-text-2">
                <div>
                  <h3 className="break-words text-[15px] font-semibold leading-snug text-text">{current.title}</h3>
                  <p className="mt-1 break-words text-[11px] leading-relaxed text-text-3">
                    {[current.difficulty ?? 'Unrated', ...current.tags].join(' · ')}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 border-y border-line-soft py-3 text-[11px]">
                  <div><p className="text-text-3">Saved</p><p className="mt-1 text-text">{formatLongDate(current.solvedAt)}</p></div>
                  <div><p className="text-text-3">Next review</p><p className="mt-1 text-text">{current.nextReviewDate ? formatLongDate(current.nextReviewDate) : 'Completed'}</p></div>
                </div>
                <div>
                  <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-3">
                    Revision progress · {current.currentRevisionIndex}/{current.revisionIntervals.length}
                  </h4>
                  <ol className="mt-2 space-y-2">
                    {current.revisionIntervals.map((days, index) => {
                      const record = current.revisionHistory[index];
                      let scheduled = current.nextReviewDate ?? current.solvedAt;
                      for (let i = current.currentRevisionIndex + 1; i <= index; i++) {
                        scheduled = reviewDate(scheduled, current.revisionIntervals[i]!);
                      }
                      return <li key={index} className="flex items-start gap-2 text-[11px] leading-relaxed">
                        <span className={record ? 'text-done' : 'text-text-3'} aria-hidden="true">{record ? '✓' : '○'}</span>
                        <span>{record ? formatLongDate(record.dueDate) : formatLongDate(scheduled)} <span className="text-text-3">· +{days} days</span></span>
                      </li>;
                    })}
                  </ol>
                </div>
                {current.revisionHistory.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-3">Revision history</h4>
                    <ul className="mt-2 space-y-1 text-[11px] text-text-2">
                      {current.revisionHistory.map((entry) => <li key={entry.completedAt}>{new Date(entry.completedAt).toLocaleString()}</li>)}
                    </ul>
                  </div>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-line-soft pt-3 text-[11px]">
                  {current.leetcodeUrl && <a href={current.leetcodeUrl} target="_blank" rel="noopener noreferrer" className="text-text hover:underline">Open LeetCode</a>}
                  <button type="button" onClick={() => { onEdit(current); onClose(); }} className="text-text hover:underline">Edit</button>
                  <button type="button" onClick={() => setDeleting(current)} className="text-danger hover:underline">Delete</button>
                </div>
              </div>
            )}
          </div>
        </div>
        {error && <p role="alert" className="text-[12px] text-danger">{error}</p>}
      </Modal>

      {deleting && (
        <Modal open title="Delete DSA problem?" onClose={() => setDeleting(null)} footer={<>
          <button type="button" onClick={() => setDeleting(null)} className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-text-2">Cancel</button>
          <button type="button" onClick={() => void remove(deleting)} className="rounded-lg bg-danger px-3 py-1.5 text-[12px] font-semibold text-bg">Delete permanently</button>
        </>}>
          <p className="text-[13px] text-text-2">Delete “{deleting.title}” and its entire revision history? This cannot be undone.</p>
        </Modal>
      )}
    </>
  );
}
