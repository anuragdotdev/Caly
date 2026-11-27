import type { EventItem } from '../../types';
import { toDateString } from '../../utils/dates';
import type { ContestRecord } from './types';

export function visibleContests(records: ContestRecord[], now = Date.now()): ContestRecord[] {
  return records.filter(({ contest, disposition }) => disposition === 'imported' && contest.status === 'upcoming' && contest.startTime > now);
}
export function contestEvent(record: ContestRecord): EventItem {
  const { contest } = record;
  return { id: contest.id, title: contest.name, date: toDateString(new Date(contest.startTime)), type: 'other',
    createdAt: new Date(contest.startTime).toISOString(), updatedAt: new Date(contest.startTime).toISOString() };
}
