import { useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Field, inputClass, selectClass } from '../../components/ui/Field';
import { DEFAULT_INTERVALS, validateIntervals } from './engine';
import type { DSAProblem, ProblemDraft } from './types';

interface Props {
  open: boolean;
  problem?: DSAProblem | null;
  onClose: () => void;
  onSave: (draft: ProblemDraft) => Promise<void>;
  onDuplicate?: (id: string) => void;
}

export function SaveProblemModal({ open, problem, onClose, onSave, onDuplicate }: Props) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [difficulty, setDifficulty] = useState<DSAProblem['difficulty'] | ''>('');
  const [tags, setTags] = useState('');
  const [intervals, setIntervals] = useState('2, 7, 10');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTitle(problem?.title ?? ''); setUrl(problem?.leetcodeUrl ?? '');
    setDifficulty(problem?.difficulty ?? ''); setTags(problem?.tags.join(', ') ?? '');
    setIntervals((problem?.revisionIntervals ?? DEFAULT_INTERVALS).join(', ')); setError('');
  }, [open, problem]);
  const submit = async () => {
    const values = intervals.split(',').map((part) => Number(part.trim()));
    if (!title.trim()) return setError('Problem name is required');
    if (!validateIntervals(values) || intervals.split(',').some((part) => !/^\d+$/.test(part.trim()))) {
      return setError('Enter increasing positive intervals, e.g. 2, 7, 10');
    }
    setBusy(true);
    try {
      await onSave({ id: problem?.id, title, leetcodeUrl: url || undefined,
        difficulty: difficulty || undefined, tags: [...new Set(tags.split(',').map((tag) => tag.trim()).filter(Boolean))],
        revisionIntervals: values });
      onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save problem'); }
    finally { setBusy(false); }
  };
  return <Modal open={open} title={problem ? 'Edit problem' : 'Save problem'} onClose={onClose}
    footer={<><button type="button" onClick={onClose} className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-text-2">Cancel</button>
      <button type="button" disabled={busy} onClick={() => void submit()} className="rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-bg disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button></>}>
    <Field label="Problem name" htmlFor="dsa-title"><input id="dsa-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
    <Field label="LeetCode URL (optional)" htmlFor="dsa-url"><input id="dsa-url" type="url" className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://leetcode.com/problems/.../" /></Field>
    <Field label="Difficulty" htmlFor="dsa-difficulty"><select id="dsa-difficulty" className={selectClass} value={difficulty} onChange={(e) => setDifficulty(e.target.value as DSAProblem['difficulty'] | '')}><option value="">Not specified</option>{['Easy', 'Medium', 'Hard'].map((level) => <option key={level}>{level}</option>)}</select></Field>
    <Field label="Topic tags (comma-separated)" htmlFor="dsa-tags"><input id="dsa-tags" className={inputClass} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Array, Two Pointer" /></Field>
    <Field label="Revision intervals (days)" htmlFor="dsa-intervals"><input id="dsa-intervals" className={inputClass} value={intervals} onChange={(e) => setIntervals(e.target.value)} placeholder="2, 7, 10" /></Field>
    {error && <p role="alert" className="text-[12px] text-danger">{error}</p>}
    {error.startsWith('Already saved to Caly') && onDuplicate && <button type="button" onClick={() => onDuplicate(error.match(/\(([^)]+)\)/)?.[1] ?? '')} className="text-left text-[12px] text-text-2 underline">Open existing problem in library</button>}
  </Modal>;
}
