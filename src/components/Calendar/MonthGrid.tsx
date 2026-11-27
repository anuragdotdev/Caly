import { memo, useMemo } from 'react';
import type { WeekStart } from '../../types';
import { dayPhase } from '../../services/calendar';
import { monthMatrix, monthAbbreviation, toDateString, weekdayInitials } from '../../utils/dates';
import { DateCell } from './DateCell';

/** Day deltas for arrow-key navigation within the grid. */
const ARROW_DELTAS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/** Split an array into fixed-size chunks. */
function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

interface MonthGridProps {
  year: number;
  /** 1-based month. */
  month: number;
  /** The year shown in the calendar heading; a year suffix is added when it differs. */
  primaryYear: number;
  weekStartsOn: WeekStart;
  today: string;
  /** The countdown target date; days up to and including it are highlighted. */
  deadline: string;
  selectedDate: string | null;
  eventDates: Set<string>;
  contestDates?: Set<string>;
  previewDate?: string;
  onPreview: (date: string, anchor: HTMLElement) => void;
  onDismissPreview: (date: string) => void;
  onSelectDate: (date: Date, anchor: HTMLElement) => void;
  onNavigate: (date: Date, dayDelta: number) => void;
}

export const MonthGrid = memo(function MonthGrid({
  year,
  month,
  primaryYear,
  weekStartsOn,
  today,
  deadline,
  selectedDate,
  eventDates,
  contestDates,
  previewDate,
  onPreview,
  onDismissPreview,
  onSelectDate,
  onNavigate,
}: MonthGridProps) {
  const weekdays = useMemo(() => weekdayInitials(weekStartsOn), [weekStartsOn]);
  const cells = useMemo(
    () => monthMatrix(year, month, weekStartsOn),
    [year, month, weekStartsOn],
  );

  const focusDate = selectedDate ?? today;

  return (
    <section aria-label={`${monthAbbreviation(month)} ${year}`} className="min-w-0">
      <h3 className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-text-2">
        {monthAbbreviation(month)}
        {year !== primaryYear ? (
          <span className="ml-1.5 text-[10px] font-normal tracking-[0.08em] text-text-3">
            {year}
          </span>
        ) : null}
      </h3>

      <div role="grid" aria-label={`${monthAbbreviation(month)} ${year}`}>
        <div role="row" className="grid grid-cols-7">
          {weekdays.map((label, index) => (
            <div
              key={`${label}-${index}`}
              role="columnheader"
              aria-label={label}
              className="flex h-[14px] items-center justify-center text-[10px] uppercase text-text-3"
            >
              {label}
            </div>
          ))}
        </div>

        {chunk(cells, 7).map((week, weekIndex) => (
          <div role="row" key={weekIndex} className="grid grid-cols-7">
            {week.map((date, cellIndex) => {
              if (!date) {
                // An empty cell: it reserves the same footprint as a date so
                // the rows and columns stay aligned.
                return (
                  <div
                    key={`empty-${weekIndex}-${cellIndex}`}
                    role="gridcell"
                    aria-hidden="true"
                    className="flex h-6 w-6 justify-center"
                  />
                );
              }

              const dateStr = toDateString(date);
              const phase = dayPhase(dateStr, today, deadline);
              const isSelected = dateStr === selectedDate;
              return (
                <div
                  role="gridcell"
                  key={dateStr}
                  aria-selected={isSelected}
                  className="flex justify-center"
                >
                  <DateCell
                    date={date}
                    phase={phase}
                    isSelected={isSelected}
                    isFocusable={dateStr === focusDate}
                    hasEvent={eventDates.has(dateStr)}
                    hasContest={contestDates?.has(dateStr) ?? false}
                    previewActive={previewDate === dateStr}
                    onPreview={onPreview}
                    onDismissPreview={onDismissPreview}
                    onSelect={onSelectDate}
                    onKeyDown={(d, event) => {
                      const delta = ARROW_DELTAS[event.key];
                      if (delta === undefined) return;
                      event.preventDefault();
                      onNavigate(d, delta);
                    }}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
});
