import { classify } from './classification';
import type { Contest } from './types';

export function parseCodeforces(raw: unknown, now = Date.now()): Contest[] {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid Codeforces response');
  const data = raw as { status?: unknown; result?: unknown; comment?: unknown };
  if (data.status !== 'OK' || !Array.isArray(data.result)) throw new Error(typeof data.comment === 'string' ? data.comment : 'Invalid Codeforces response');
  return data.result.flatMap((entry: unknown): Contest[] => {
    if (!entry || typeof entry !== 'object') return [];
    const c = entry as Record<string, unknown>;
    if (!Number.isSafeInteger(c.id) || typeof c.name !== 'string' || !c.name.trim() ||
      typeof c.startTimeSeconds !== 'number' || !Number.isFinite(c.startTimeSeconds) ||
      typeof c.durationSeconds !== 'number' || c.durationSeconds <= 0 || !Number.isFinite(c.durationSeconds)) return [];
    const startTime = c.startTimeSeconds * 1000;
    if (c.phase !== 'BEFORE' || startTime <= now) return [];
    return [{ id: `codeforces:${c.id}`, platform: 'codeforces', name: c.name.trim(), startTime,
      duration: c.durationSeconds / 60, url: `https://codeforces.com/contest/${c.id}`,
      status: 'upcoming', ...classify('codeforces', c.name) }];
  });
}

export async function fetchCodeforces(): Promise<Contest[]> {
  const response = await fetch('https://codeforces.com/api/contest.list?gym=false');
  if (!response.ok) throw new Error(`Codeforces HTTP ${response.status}`);
  return parseCodeforces(await response.json());
}
