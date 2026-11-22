import * as store from './store';
import type { DSAData, DSAProblem, ProblemDraft } from './types';

type Action = 'read' | 'save' | 'finish' | 'undo' | 'delete' | 'replace' | 'reset';

export async function dsaRequest<T>(action: Action, payload?: unknown): Promise<T> {
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    const response = await chrome.runtime.sendMessage({ type: 'caly:dsa', action, payload }) as
      { ok: boolean; value?: T; error?: string };
    if (!response?.ok) throw new Error(response?.error ?? 'DSA operation failed');
    return response.value as T;
  }
  // Web preview; the worker is the sole mutation writer in the extension.
  switch (action) {
    case 'read': return await store.readDSA() as T;
    case 'save': return await store.saveProblem(payload as ProblemDraft) as T;
    case 'finish': return await store.finishProblem(payload as string) as T;
    case 'undo': {
      const { id, completedAt } = payload as { id: string; completedAt: string };
      return await store.undoProblem(id, completedAt) as T;
    }
    case 'delete': return await store.deleteProblem(payload as string) as T;
    case 'replace': {
      const { data, mode } = payload as { data: DSAData; mode: 'merge' | 'replace' };
      return await store.replaceDSA(data, mode) as T;
    }
    case 'reset': return await store.resetDSA() as T;
  }
}

export const getDSA = () => dsaRequest<DSAData>('read');
export const saveDSA = (draft: ProblemDraft) => dsaRequest<DSAProblem>('save', draft);
export const finishDSA = (id: string) => dsaRequest<DSAProblem>('finish', id);
export const undoDSA = (id: string, completedAt: string) => dsaRequest<DSAProblem>('undo', { id, completedAt });
export const deleteDSA = (id: string) => dsaRequest<void>('delete', id);
export const importDSA = (data: DSAData, mode: 'merge' | 'replace') => dsaRequest<void>('replace', { data, mode });
export const resetDSA = () => dsaRequest<void>('reset');
