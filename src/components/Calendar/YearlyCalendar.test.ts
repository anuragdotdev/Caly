import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type { EventItem } from '../../types';
import type { Contest } from '../../features/competitive/types';
import { YearlyCalendar } from './YearlyCalendar';

const date = '2026-11-27';
const events: EventItem[] = [
  { id: 'one', title: 'Project review', description: 'Bring slides', date, type: 'project',
    createdAt: date, updatedAt: date },
  { id: 'contest', title: 'Weekly round', date, type: 'other', createdAt: date, updatedAt: date },
];
const contest: Contest = { id: 'contest', name: 'Weekly round', platform: 'codeforces',
  startTime: new Date('2026-11-27T15:00:00').getTime(), duration: 120,
  status: 'upcoming', categories: ['div2'], classification: 'known', url: 'https://example.com' };

let cleanup: (() => void) | undefined;
afterEach(() => { cleanup?.(); cleanup = undefined; });

function renderCalendar(popoverOpen = false) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const props = { months: [{ year: 2026, month: 11 }], weekStartsOn: 'monday' as const,
    today: date, deadline: date, selectedDate: null, eventDates: new Set([date]),
    contestDates: new Set([date]), eventsByDate: new Map([[date, events]]),
    contests: { contest }, popoverOpen,
    onShiftMonths: () => {}, onSelectDate: () => {}, onFocusDate: () => {}, onToday: () => {} };
  act(() => { root.render(createElement(YearlyCalendar, props)); });
  cleanup = () => { act(() => root.unmount()); container.remove(); };
  return { container, cell: container.querySelector<HTMLButtonElement>(`button[data-date="${date}"]`)!,
    rerender: (open: boolean) => act(() => root.render(createElement(YearlyCalendar, { ...props, popoverOpen: open }))) };
}

describe('calendar event preview', () => {
  it('shows all event and contest details on hover and hides them on leave', () => {
    const { cell } = renderCalendar();
    act(() => cell.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    const preview = document.getElementById('calendar-event-preview')!;
    expect(preview.getAttribute('role')).toBe('tooltip');
    expect(preview.textContent).toContain('Project review');
    expect(preview.textContent).toContain('Project');
    expect(preview.textContent).toContain('Bring slides');
    expect(preview.textContent).toContain('Weekly round');
    expect(preview.textContent).toContain('Codeforces');
    expect(preview.textContent).toContain('120 min');
    act(() => cell.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
    expect(document.getElementById('calendar-event-preview')).toBeNull();
  });

  it('shows details on keyboard focus, but not while the click popover is open', () => {
    const { cell, rerender } = renderCalendar();
    act(() => cell.focus());
    expect(cell.getAttribute('aria-describedby')).toBe('calendar-event-preview');
    expect(document.getElementById('calendar-event-preview')).not.toBeNull();
    rerender(true);
    expect(document.getElementById('calendar-event-preview')).toBeNull();
  });

  it('does not show a preview for an empty date', () => {
    const { container } = renderCalendar();
    const empty = container.querySelector<HTMLButtonElement>('button[data-date="2026-11-28"]')!;
    act(() => empty.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(document.getElementById('calendar-event-preview')).toBeNull();
  });
});
