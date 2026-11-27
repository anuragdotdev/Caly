import { Trash2 } from 'lucide-react';
import { DashboardEmptyState, DashboardSectionActions, DashboardSectionHeader } from '../ui/DashboardSection';
import type { EventItem } from '../../types';
import { eventTypeLabel } from '../../types';
import { monthAbbreviation } from '../../utils/dates';
import type { Contest } from '../../features/competitive/types';

interface UpcomingEventsProps {
  events: EventItem[];
  contests?: Record<string, Contest>;
  onAdd: () => void;
  onSelect: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}

export function UpcomingEvents({ events, contests = {}, onAdd, onSelect, onDelete }: UpcomingEventsProps) {
  return (
    <section id="upcoming-events" aria-labelledby="upcoming-heading" className="min-w-0">
      <DashboardSectionHeader id="upcoming-heading" title="Upcoming" />

      {events.length === 0 ? (
        <DashboardEmptyState message="No upcoming events" />
      ) : (
        <ul
          aria-label="Upcoming events"
          tabIndex={events.length > 6 ? 0 : undefined}
          className={`flex flex-col divide-y divide-line-soft ${events.length > 6 ? 'max-h-[360px] overflow-y-auto overscroll-contain' : ''}`}
        >
          {events.map((event) => {
            const month = Number(event.date.slice(5, 7));
            const day = Number(event.date.slice(8, 10));
            return (
              <li key={event.id} className="group flex items-center">
                <button
                  type="button"
                  onClick={() => onSelect(event)}
                  className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left transition-colors hover:bg-surface-2/60"
                >
                  <span className="flex w-[34px] shrink-0 flex-col items-center">
                    <span className="text-[20px] font-semibold leading-none text-text">
                      {String(day).padStart(2, '0')}
                    </span>
                    <span className="mt-1 text-[9px] uppercase tracking-[0.1em] text-text-3">
                      {monthAbbreviation(month)}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-text">{event.title}</span>
                    <span className="block text-[10px] uppercase tracking-[0.08em] text-text-3">
                      {contests[event.id] ? `${contests[event.id]?.platform} · ${new Date(contests[event.id]!.startTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${contests[event.id]?.duration} min` : eventTypeLabel(event.type)}
                    </span>
                  </span>
                </button>
                {!contests[event.id] && <button
                  type="button"
                  onClick={() => onDelete(event)}
                  aria-label={`Delete ${event.title}`}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-3 opacity-0 transition-colors hover:bg-surface-2 hover:text-danger focus:opacity-100 group-hover:opacity-100"
                >
                  <Trash2 size={12} strokeWidth={1.5} aria-hidden="true" />
                </button>}
              </li>
            );
          })}
        </ul>
      )}
      <DashboardSectionActions label="Add event" onAdd={onAdd} />
    </section>
  );
}
