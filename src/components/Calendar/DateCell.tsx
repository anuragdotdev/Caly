import { memo } from 'react';
import type { DayPhase } from '../../services/calendar';
import { toDateString } from '../../utils/dates';

interface DateCellProps {
  date: Date;
  phase: DayPhase;
  isSelected: boolean;
  isFocusable: boolean;
  hasEvent: boolean;
  hasContest?: boolean;
  previewActive: boolean;
  onPreview: (date: string, anchor: HTMLElement) => void;
  onDismissPreview: (date: string) => void;
  onSelect: (date: Date, anchor: HTMLElement) => void;
  onKeyDown: (date: Date, event: React.KeyboardEvent<HTMLButtonElement>) => void;
}

export const DateCell = memo(function DateCell({
  date,
  phase,
  isSelected,
  isFocusable,
  hasEvent,
  hasContest = false,
  previewActive,
  onPreview,
  onDismissPreview,
  onSelect,
  onKeyDown,
}: DateCellProps) {
  const dateStr = toDateString(date);
  const day = date.getDate();

  const base =
    'relative flex h-6 w-6 items-center justify-center rounded-[3px] text-[12px] leading-none transition-colors hover:bg-surface-2';

  const struck = 'line-through decoration-text-3/70';

  // Priority: today (solid neutral) > event (restrained amber) > past (muted,
  // struck through) > beyond the deadline (muted) > ordinary.
  let tone: string;
  if (phase === 'today') {
    tone = 'bg-accent font-semibold text-bg';
  } else if (hasEvent) {
    if (phase === 'past') {
      tone = `bg-amber/15 font-medium text-text-3 ${struck}`;
    } else if (phase === 'beyond') {
      tone = 'bg-amber/15 font-medium text-text-3';
    } else {
      tone = 'bg-amber/15 font-medium text-amber';
    }
  } else if (phase === 'past') {
    tone = `text-text-3 ${struck}`;
  } else if (phase === 'beyond') {
    tone = 'text-text-3';
  } else {
    tone = 'text-text';
  }

  const label = date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <button
      type="button"
      data-date={dateStr}
      aria-label={hasContest ? `${label}, has contests` : hasEvent ? `${label}, has events` : label}
      aria-current={phase === 'today' ? 'date' : undefined}
      aria-describedby={previewActive ? 'calendar-event-preview' : undefined}
      tabIndex={isFocusable ? 0 : -1}
      onMouseEnter={(event) => { if (hasEvent) onPreview(dateStr, event.currentTarget); }}
      onMouseLeave={() => onDismissPreview(dateStr)}
      onFocus={(event) => { if (hasEvent) onPreview(dateStr, event.currentTarget); }}
      onBlur={() => onDismissPreview(dateStr)}
      onClick={(event) => onSelect(date, event.currentTarget)}
      onKeyDown={(event) => onKeyDown(date, event)}
      className={[
        base,
        tone,
        isSelected && phase !== 'today' ? 'outline-1 outline-offset-[-1px] outline-text-3' : '',
        isSelected && phase === 'today' ? 'outline-1 outline-offset-[-1px] outline-text-2' : '',
      ].join(' ')}
    >
      {day}
      {hasContest && <span aria-hidden="true" className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-accent" />}
    </button>
  );
});
