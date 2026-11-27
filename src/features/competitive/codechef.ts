import { classify } from './classification';
import type { Contest } from './types';

export function parseCodechef(raw: unknown, now = Date.now()): Contest[] {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid CodeChef response');
  const data = raw as { status?: unknown; future_contests?: unknown; message?: unknown };
  if (data.status !== 'success' || !Array.isArray(data.future_contests)) throw new Error(typeof data.message === 'string' ? data.message : 'Invalid CodeChef response');
  return data.future_contests.flatMap((entry: unknown): Contest[] => {
    if (!entry || typeof entry !== 'object') return [];
    const c = entry as Record<string, unknown>;
    if (typeof c.contest_code !== 'string' || !/^[a-z0-9_-]+$/i.test(c.contest_code) ||
      typeof c.contest_name !== 'string' || !c.contest_name.trim() ||
      typeof c.contest_start_date_iso !== 'string' || !/[+-]\d{2}:\d{2}$/.test(c.contest_start_date_iso)) return [];
    const startTime = Date.parse(c.contest_start_date_iso);
    const end = typeof c.contest_end_date_iso === 'string' ? Date.parse(c.contest_end_date_iso) : NaN;
    const duration = Number(c.contest_duration);
    const minutes = Number.isFinite(end) && end > startTime ? (end - startTime) / 60000 : duration;
    if (!Number.isFinite(startTime) || startTime <= now || !Number.isFinite(minutes) || minutes <= 0) return [];
    return [{ id: `codechef:${c.contest_code}`, platform: 'codechef', name: c.contest_name.trim(),
      startTime, duration: minutes, url: `https://www.codechef.com/${c.contest_code}`,
      status: 'upcoming', ...classify('codechef', c.contest_name, c.contest_code) }];
  });
}

export async function fetchCodechef(): Promise<Contest[]> {
  const response = await fetch('https://www.codechef.com/api/list/contests/all');
  if (!response.ok) throw new Error(`CodeChef HTTP ${response.status}`);
  return parseCodechef(await response.json());
}
