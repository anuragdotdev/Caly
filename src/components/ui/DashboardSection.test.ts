import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { UpcomingEvents } from '../UpcomingEvents/UpcomingEvents';
import { TodoList } from '../Todo/TodoList';
import { DSARevisionDashboard } from '../../features/dsa/DSARevisionDashboard';

describe('dashboard sections', () => {
  it('uses matching headers, empty states and primary actions', () => {
    const noop = () => undefined;
    const markup = [
      renderToStaticMarkup(createElement(UpcomingEvents, {
        events: [], onAdd: noop, onSelect: noop, onDelete: noop,
      })),
      renderToStaticMarkup(createElement(TodoList, {
        tasks: [], allTasks: [], today: '2026-11-22', filter: 'today',
        onFilterChange: noop, onAdd: noop, onToggle: noop, onEdit: noop,
        onDelete: noop, onReorder: noop,
      })),
      renderToStaticMarkup(createElement(DSARevisionDashboard, {
        problems: [], today: '2026-11-22', onSave: noop, onLibrary: noop, onChange: noop,
      })),
    ];
    for (const html of markup) {
      const section = document.createElement('div');
      section.innerHTML = html;
      expect(section.querySelector('h2')?.className).toContain('text-[11px]');
      expect(section.querySelector('h2')?.parentElement?.parentElement?.className).toContain('h-6');
      expect(section.querySelector('.border-dashed')?.className).toContain('min-h-[88px]');
      expect(section.querySelector('.border-dashed p')?.className).toContain('text-[12px]');
      expect(section.querySelector('section > div:last-child > button')?.className).toContain('text-[11px]');
      expect(section.querySelector('section > div:last-child > button svg')).not.toBeNull();
    }
    expect(markup[0]).toContain('Add event');
    expect(markup[1]).toContain('Add task');
    expect(markup[2]).toContain('Save problem');
  });
});
