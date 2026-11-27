import type { CompetitiveData } from './store';
import type { Preferences } from './types';

type Action = 'read' | 'sync' | 'stale' | 'preferences' | 'remove' | 'reimport' | 'resetCalendar' | 'resetAll' | 'import';
export function competitiveAction<T = void>(action: Action, payload?: unknown): Promise<T> {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return Promise.reject(new Error('Competitive sync requires the Chrome extension'));
  return chrome.runtime.sendMessage({ type: 'caly:competitive', action, payload }).then((response: { ok: boolean; value?: T; error?: string }) => {
    if (!response?.ok) throw new Error(response?.error ?? 'Competitive action failed');
    return response.value as T;
  });
}
export const readRemote = () => competitiveAction<CompetitiveData>('read');
export const savePreferences = (profile: Preferences) => competitiveAction('preferences', profile);
