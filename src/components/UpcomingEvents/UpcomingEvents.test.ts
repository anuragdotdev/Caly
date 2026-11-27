import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { EventItem } from '../../types';
import { UpcomingEvents } from './UpcomingEvents';

const events: EventItem[] = Array.from({ length: 7 }, (_, index) => ({
  id: `event-${index}`, title: `Event ${index}`, date: '2026-12-01', type: 'other',
  createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
}));

function render(count: number): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(createElement(UpcomingEvents, {
    events: events.slice(0, count), onAdd: () => {}, onSelect: () => {}, onDelete: () => {},
  }));
  return container;
}

describe('UpcomingEvents overflow', () => {
  it('keeps six entries unscrolled', () => {
    const list = render(6).querySelector('ul');
    expect(list?.className).not.toContain('overflow-y-auto');
    expect(list?.getAttribute('tabindex')).toBeNull();
  });

  it('scrolls over six entries while keeping actions outside the list', () => {
    const section = render(7).querySelector('section')!;
    const list = section.querySelector('ul')!;
    expect(list.className).toContain('overflow-y-auto');
    expect(list.getAttribute('tabindex')).toBe('0');
    expect(list.querySelectorAll('li')).toHaveLength(7);
    const addButton = [...section.querySelectorAll('button')].find((button) => button.textContent?.includes('Add event'));
    expect(addButton).toBeDefined();
    expect(addButton?.closest('ul')).toBeNull();
  });
});
