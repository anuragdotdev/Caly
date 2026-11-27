import { useCallback, useEffect, useMemo, useState } from 'react';
import { Header } from '../components/Header/Header';
import { YearlyCalendar, type VisibleMonth } from '../components/Calendar/YearlyCalendar';
import { UpcomingEvents } from '../components/UpcomingEvents/UpcomingEvents';
import { TodoList, type TodoFilter } from '../components/Todo/TodoList';
import { EventModal, type EventDraft } from '../components/EventModal/EventModal';
import { TaskModal, type TaskDraft } from '../components/Todo/TaskModal';
import { SettingsModal } from '../components/Settings/SettingsModal';
import { DatePopover } from '../components/DatePopover/DatePopover';
import { Celebration } from '../components/Celebration/Celebration';
import { DeleteConfirmation } from '../components/ui/DeleteConfirmation';
import { useAppData } from '../hooks/useAppData';
import { useDailyTaskReset } from '../hooks/useDailyTaskReset';
import { useToday } from '../hooks/useToday';
import { useDSAProblems } from '../hooks/useDSAProblems';
import { importDSA, resetDSA, saveDSA } from '../features/dsa/api';
import { emptyDSA } from '../features/dsa/store';
import * as appStorage from '../services/storage';
import type { Backup } from '../utils/transfer';
import { DSARevisionDashboard } from '../features/dsa/DSARevisionDashboard';
import { SaveProblemModal } from '../features/dsa/SaveProblemModal';
import { ProblemLibrary } from '../features/dsa/ProblemLibrary';
import type { DSAProblem, ProblemDraft } from '../features/dsa/types';
import { getUpcomingEvents } from '../services/calendar';
import { reorderTasks } from '../services/tasks';
import type { EventItem, TodoItem } from '../types';
import { createId } from '../utils/id';
import { toDateString } from '../utils/dates';
import { competitiveAction, readRemote } from '../features/competitive/api';
import { emptyCompetitive, KEYS, type CompetitiveData } from '../features/competitive/store';
import { contestEvent, visibleContests } from '../features/competitive/calendarView';
import type { Contest, Preferences } from '../features/competitive/types';
import { ContestDetailsModal } from '../components/competitive/ContestDetailsModal';

/** How many months are visible at once. */
const VISIBLE_MONTHS = 3;

type PendingDelete =
  | { kind: 'event'; item: EventItem }
  | { kind: 'task'; item: TodoItem };

/** The month the window opens on: the one containing today. */
function initialVisibleMonth(today: string): VisibleMonth {
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
}

/** Shifts a month window by a number of months, rolling over years. */
function shiftMonth(start: VisibleMonth, delta: number): VisibleMonth {
  const index = start.year * 12 + (start.month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function NewTab() {
  const {
    data,
    loading,
    setEvents,
    setTasks,
    updateSettings,
    resetAll,
    reload,
    clearCompletedTasks,
  } = useAppData();
  const today = useToday();
  const dsa = useDSAProblems();
  const [dsaSaveOpen, setDsaSaveOpen] = useState(false);
  const [dsaLibraryOpen, setDsaLibraryOpen] = useState(() => new URLSearchParams(window.location.search).has('dsa'));
  const [libraryProblemId, setLibraryProblemId] = useState(() => new URLSearchParams(window.location.search).get('dsa'));
  const [editingProblem, setEditingProblem] = useState<DSAProblem | null>(null);

  const [visibleMonth, setVisibleMonth] = useState<VisibleMonth>(() =>
    initialVisibleMonth(today),
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<HTMLElement | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [competitive, setCompetitive] = useState<CompetitiveData>(emptyCompetitive);
  const [selectedContest, setSelectedContest] = useState<Contest | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => { void readRemote().then((next) => { if (active) setCompetitive(next); }).catch(console.error); };
    refresh();
    void competitiveAction<CompetitiveData>('stale').then((next) => { if (active) setCompetitive(next); }).catch(console.error);
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && Object.values(KEYS).some((key) => key in changes)) refresh();
    };
    if (typeof chrome !== 'undefined') chrome.storage?.onChanged.addListener(listener);
    return () => { active = false; if (typeof chrome !== 'undefined') chrome.storage?.onChanged.removeListener(listener); };
  }, []);
  const action = useCallback(async (name: 'sync' | 'preferences' | 'remove' | 'reimport' | 'resetCalendar' | 'resetAll' | 'import', payload?: unknown) => {
    const next = await competitiveAction<CompetitiveData>(name, payload);
    setCompetitive(next);
  }, []);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [eventDefaultDate, setEventDefaultDate] = useState<string | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TodoItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const [todoFilter, setTodoFilter] = useState<TodoFilter>('today');

  // Theme is applied to the document root so the CSS variables cascade.
  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
  }, [data.settings.theme]);

  // Completed tasks are cleared once the clock passes 03:00 local time.
  useDailyTaskReset(clearCompletedTasks);

  const visibleMonths = useMemo(
    () =>
      Array.from({ length: VISIBLE_MONTHS }, (_, i) => shiftMonth(visibleMonth, i)),
    [visibleMonth],
  );

  const contestRecords = useMemo(() => visibleContests(competitive.contests.records), [competitive.contests.records]);
  const contestLookup = useMemo(() => Object.fromEntries(contestRecords.map((record) => [record.contest.id, record.contest])) as Record<string, Contest>, [contestRecords]);
  const calendarEvents = useMemo(() => [...data.events, ...contestRecords.map(contestEvent)], [data.events, contestRecords]);
  const eventDates = useMemo(() => new Set(calendarEvents.map((event) => event.date)), [calendarEvents]);
  const contestDates = useMemo(() => new Set(contestRecords.map((record) => toDateString(new Date(record.contest.startTime)))), [contestRecords]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventItem[]>();
    for (const event of calendarEvents) {
      const list = map.get(event.date);
      if (list) list.push(event);
      else map.set(event.date, [event]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    return map;
  }, [calendarEvents]);

  // Preserve the existing five-event limit for personal events while ensuring
  // imported contests cannot be crowded out by those five entries.
  const upcomingEvents = useMemo(() => [...getUpcomingEvents(data.events, today), ...contestRecords.map(contestEvent)]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)), [data.events, contestRecords, today]);

  const visibleTasks = useMemo(() => {
    if (todoFilter === 'pending') {
      return data.tasks.filter((task) => !task.completed);
    }
    // Today view: overdue + due today + tasks without a due date.
    // Preserve manual order within each group, with completed tasks last
    // until the 03:00 reset clears them.
    return data.tasks
      .filter((task) => task.dueDate === undefined || task.dueDate <= today)
      .sort((a, b) => Number(a.completed) - Number(b.completed));
  }, [data.tasks, todoFilter, today]);

  const handleSelectDate = useCallback((date: Date, anchor: HTMLElement) => {
    setSelectedDate(toDateString(date));
    setPopoverAnchor(anchor);
    setPopoverOpen(true);
  }, []);

  /** Keyboard navigation only moves the selection; the popover stays closed. */
  const handleFocusDate = useCallback((date: Date) => {
    setSelectedDate(toDateString(date));
  }, []);

  /** The "Today" action returns to the current month and selects today. */
  const handleToday = useCallback(() => {
    setVisibleMonth(initialVisibleMonth(today));
    setSelectedDate(today);
    setPopoverOpen(false);
  }, [today]);

  const handleShiftMonths = useCallback((delta: number) => {
    setVisibleMonth((current) => shiftMonth(current, delta));
  }, []);

  const openNewEvent = useCallback(
    (date?: string) => {
      setEditingEvent(null);
      setEventDefaultDate(date ?? today);
      setEventModalOpen(true);
      setPopoverOpen(false);
    },
    [today],
  );

  const openEditEvent = useCallback((event: EventItem) => {
    const contest = contestLookup[event.id];
    if (contest) { setSelectedContest(contest); setPopoverOpen(false); return; }
    setEditingEvent(event);
    setEventDefaultDate(event.date);
    setEventModalOpen(true);
    setPopoverOpen(false);
  }, [contestLookup]);

  const handleSaveEvent = useCallback(
    async (draft: EventDraft) => {
      const now = new Date().toISOString();
      const existing = draft.id ? data.events.find((e) => e.id === draft.id) : undefined;
      const event: EventItem = {
        id: draft.id ?? createId(),
        title: draft.title,
        date: draft.date,
        description: draft.description || undefined,
        type: draft.type,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await setEvents((events) => {
        const index = events.findIndex((e) => e.id === event.id);
        if (index >= 0) {
          const next = [...events];
          next[index] = event;
          return next;
        }
        return [...events, event];
      });
      setEventModalOpen(false);
      setEditingEvent(null);
      setSelectedDate(event.date);
    },
    [data.events, setEvents],
  );

  const openNewTask = useCallback(() => {
    setEditingTask(null);
    setTaskModalOpen(true);
  }, []);

  const openEditTask = useCallback((task: TodoItem) => {
    setEditingTask(task);
    setTaskModalOpen(true);
  }, []);

  const handleSaveTask = useCallback(
    async (draft: TaskDraft) => {
      const now = new Date().toISOString();
      const existing = draft.id ? data.tasks.find((t) => t.id === draft.id) : undefined;
      const task: TodoItem = {
        id: draft.id ?? createId(),
        title: draft.title,
        completed: existing?.completed ?? false,
        priority: draft.priority,
        dueDate: draft.dueDate,
        createdAt: existing?.createdAt ?? now,
        completedAt: existing?.completedAt,
        updatedAt: now,
      };
      await setTasks((tasks) => {
        const index = tasks.findIndex((t) => t.id === task.id);
        if (index >= 0) {
          const next = [...tasks];
          next[index] = task;
          return next;
        }
        return [task, ...tasks];
      });
      setTaskModalOpen(false);
      setEditingTask(null);
    },
    [data.tasks, setTasks],
  );

  const handleToggleTask = useCallback(
    async (task: TodoItem) => {
      const now = new Date().toISOString();
      const next: TodoItem = {
        ...task,
        completed: !task.completed,
        completedAt: !task.completed ? now : undefined,
        updatedAt: now,
      };
      await setTasks((tasks) => tasks.map((t) => (t.id === task.id ? next : t)));
    },
    [setTasks],
  );

  const handleReorderTask = useCallback(
    (sourceId: string, targetId: string, placement: 'before' | 'after') => {
      void setTasks((tasks) => reorderTasks(tasks, sourceId, targetId, placement));
    },
    [setTasks],
  );

  const confirmDelete = useCallback(async () => {
    if (!pendingDelete) return;
    setPendingDelete(null);
    if (pendingDelete.kind === 'event') {
      setPopoverOpen(false);
      await setEvents((events) => events.filter((event) => event.id !== pendingDelete.item.id));
    } else {
      await setTasks((tasks) => tasks.filter((task) => task.id !== pendingDelete.item.id));
    }
  }, [pendingDelete, setEvents, setTasks]);

  const handleReset = useCallback(async (scope: 'calendar' | 'dsa' | 'all') => {
    if (scope === 'all') { await resetAll(); await resetDSA(); }
    else if (scope === 'dsa') await resetDSA();
    else { await appStorage.updateData((current) => ({ ...current, events: [], tasks: [] })); await reload(); }
    if (scope === 'all') await action('resetAll');
    else if (scope === 'calendar') await action('resetCalendar');
    await dsa.refresh();
    setSelectedDate(null);
    setPopoverOpen(false);
  }, [resetAll, reload, dsa, action]);

  const handleImport = async (backup: Backup, mode: 'merge' | 'replace' | 'full') => {
    if (mode === 'full' && !backup.hasDSA) await importDSA(emptyDSA(), 'replace');
    else if (backup.dsa) await importDSA(backup.dsa, mode === 'merge' ? 'merge' : 'replace');
    await appStorage.replaceAll(backup.data);
    if (backup.competitive) await action('import', { [KEYS.profile]: backup.competitive.profile,
      [KEYS.contests]: backup.competitive.contests, [KEYS.sync]: backup.competitive.sync });
    else if (mode === 'full') await action('resetAll');
    await reload();
    await dsa.refresh();
  };

  return (
    <div className="min-h-full bg-bg text-text">
      <Header settings={data.settings} today={today} onOpenSettings={() => setSettingsOpen(true)} />

      <main className="mx-auto w-full max-w-[1120px] px-6 pb-16 pt-8 lg:px-10">
        <div className="flex flex-col gap-10">
          <div className="relative min-w-0">
            {loading ? (
              <p className="py-16 text-center text-[12px] text-text-3">Loading…</p>
            ) : (
              <YearlyCalendar
                months={visibleMonths}
                weekStartsOn={data.settings.weekStartsOn}
                today={today}
                deadline={data.settings.countdownTarget}
                selectedDate={selectedDate}
                eventDates={eventDates}
                contestDates={contestDates}
                eventsByDate={eventsByDate}
                contests={contestLookup}
                popoverOpen={popoverOpen}
                onShiftMonths={handleShiftMonths}
                onSelectDate={handleSelectDate}
                onFocusDate={handleFocusDate}
                onToday={handleToday}
              />
            )}

            {popoverOpen && selectedDate ? (
              <DatePopover
                open={popoverOpen}
                date={selectedDate}
                events={eventsByDate.get(selectedDate) ?? []}
                contests={contestLookup}
                anchor={popoverAnchor}
                onClose={() => {
                  if (!pendingDelete) setPopoverOpen(false);
                }}
                onAdd={(date) => openNewEvent(date)}
                onEdit={openEditEvent}
                onDelete={(event) => setPendingDelete({ kind: 'event', item: event })}
              />
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-x-8 gap-y-10 border-t border-line-soft pt-8 md:grid-cols-2 lg:grid-cols-3">
            <UpcomingEvents
              events={upcomingEvents}
              contests={contestLookup}
              onAdd={() => openNewEvent()}
              onSelect={openEditEvent}
              onDelete={(event) => setPendingDelete({ kind: 'event', item: event })}
            />

            <TodoList
              tasks={visibleTasks}
              allTasks={data.tasks}
              today={today}
              filter={todoFilter}
              onFilterChange={setTodoFilter}
              onAdd={openNewTask}
              onToggle={(task) => void handleToggleTask(task)}
              onEdit={openEditTask}
              onDelete={(task) => setPendingDelete({ kind: 'task', item: task })}
              onReorder={handleReorderTask}
            />
            <DSARevisionDashboard problems={dsa.data.problems} today={today}
              onSave={() => { setEditingProblem(null); setDsaSaveOpen(true); }}
              onLibrary={() => setDsaLibraryOpen(true)} onChange={() => void dsa.refresh()} />
          </div>
        </div>
      </main>

      <EventModal
        open={eventModalOpen}
        event={editingEvent}
        defaultDate={eventDefaultDate}
        today={today}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        onSave={(draft) => void handleSaveEvent(draft)}
      />

      <TaskModal
        open={taskModalOpen}
        task={editingTask}
        today={today}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={(draft) => void handleSaveTask(draft)}
      />

      <SaveProblemModal open={dsaSaveOpen} problem={editingProblem} onClose={() => setDsaSaveOpen(false)}
        onDuplicate={(id) => { setLibraryProblemId(id); setDsaSaveOpen(false); setDsaLibraryOpen(true); }}
        onSave={async (draft: ProblemDraft) => { await saveDSA(draft); await dsa.refresh(); }} />
      <ProblemLibrary open={dsaLibraryOpen} problems={dsa.data.problems} today={today} requestedId={libraryProblemId}
        onClose={() => setDsaLibraryOpen(false)} onChange={() => void dsa.refresh()}
        onEdit={(problem) => { setEditingProblem(problem); setDsaSaveOpen(true); }} />
      {dsa.error && <p role="alert" className="fixed bottom-4 left-4 text-[12px] text-danger">{dsa.error}</p>}

      <SettingsModal
        open={settingsOpen}
        settings={data.settings}
        data={data}
        onClose={() => setSettingsOpen(false)}
        onSave={(patch) => void updateSettings(patch)}
        onImport={handleImport}
        onReset={handleReset}
        competitive={competitive}
        onCompetitiveSave={(profile: Preferences) => action('preferences', profile)}
        onCompetitiveRefresh={() => action('sync')}
        onCompetitiveReimport={(id: string) => action('reimport', id)}
      />

      <ContestDetailsModal contest={selectedContest} onClose={() => setSelectedContest(null)} onRemove={(id) => {
        void action('remove', id).then(() => setSelectedContest(null));
      }} />

      {pendingDelete ? (
        <DeleteConfirmation
          kind={pendingDelete.kind}
          itemTitle={pendingDelete.item.title}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}

      <Celebration settings={data.settings} today={today} />
    </div>
  );
}
