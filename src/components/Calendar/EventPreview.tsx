import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { EventItem } from '../../types';
import { eventTypeLabel } from '../../types';
import type { Contest } from '../../features/competitive/types';
import { formatDateWithWeekday } from '../../utils/dates';

interface EventPreviewProps {
  anchor: HTMLElement;
  date: string;
  events: EventItem[];
  contests: Record<string, Contest>;
}

const GAP = 8;
const PADDING = 8;

/** Read-only details for a calendar day; clicking the day still opens its editor popover. */
export function EventPreview({ anchor, date, events, contests }: EventPreviewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  const reposition = useCallback(() => {
    if (!ref.current) return;
    const cell = anchor.getBoundingClientRect();
    const box = ref.current.getBoundingClientRect();
    const top = cell.bottom + GAP + box.height <= window.innerHeight - PADDING
      ? cell.bottom + GAP
      : Math.max(PADDING, cell.top - GAP - box.height);
    const left = Math.min(
      Math.max(PADDING, cell.left + cell.width / 2 - box.width / 2),
      Math.max(PADDING, window.innerWidth - box.width - PADDING),
    );
    setPosition({ top, left });
  }, [anchor]);

  useLayoutEffect(() => { reposition(); }, [reposition, events, date]);
  useEffect(() => {
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [reposition]);

  return createPortal(
    <div
      ref={ref}
      id="calendar-event-preview"
      role="tooltip"
      style={{ position: 'fixed', top: position?.top ?? 0, left: position?.left ?? 0,
        visibility: position ? 'visible' : 'hidden' }}
      className="pointer-events-none z-50 max-h-[calc(100vh-16px)] w-[min(280px,calc(100vw-16px))] overflow-y-auto rounded-xl border border-line bg-surface p-3 shadow-[0_8px_30px_rgba(0,0,0,0.55)]"
    >
      <p className="mb-2 text-[11px] uppercase tracking-[0.1em] text-text-2">
        {formatDateWithWeekday(date)}
      </p>
      <ul className="divide-y divide-line-soft">
        {events.map((event) => {
          const contest = contests[event.id];
          return (
            <li key={event.id} className="py-2 first:pt-0 last:pb-0">
              <p className="break-words text-[12.5px] font-medium text-text">{event.title}</p>
              <p className="text-[10px] uppercase tracking-[0.08em] text-text-3">
                {contest
                  ? `${contest.platform === 'codechef' ? 'CodeChef' : 'Codeforces'} · ${new Date(contest.startTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${contest.duration} min`
                  : eventTypeLabel(event.type)}
              </p>
              {event.description && <p className="mt-1 whitespace-pre-wrap break-words text-[11px] text-text-2">{event.description}</p>}
            </li>
          );
        })}
      </ul>
    </div>,
    document.body,
  );
}
