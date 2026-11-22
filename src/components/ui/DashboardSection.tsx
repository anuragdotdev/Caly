import { Plus } from 'lucide-react';

interface HeaderProps {
  id: string;
  title: string;
  detail?: React.ReactNode;
  trailing?: React.ReactNode;
}

export function DashboardSectionHeader({ id, title, detail, trailing }: HeaderProps) {
  return (
    <div className="mb-2 flex h-6 min-w-0 items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <h2 id={id} className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-2">
          {title}
        </h2>
        {detail}
      </div>
      {trailing}
    </div>
  );
}

export function DashboardEmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[88px] items-center justify-center rounded-lg border border-dashed border-line px-3 py-4 text-center">
      <p className="text-[12px] text-text-3">{message}</p>
    </div>
  );
}

interface ActionsProps {
  label: string;
  onAdd: () => void;
  secondary?: { label: string; onClick: () => void };
}

export function DashboardSectionActions({ label, onAdd, secondary }: ActionsProps) {
  return (
    <div className="mt-1 flex min-h-9 items-center justify-between gap-2">
      <button type="button" onClick={onAdd}
        className="flex min-w-0 items-center gap-1.5 rounded-md px-1 py-2 text-[11px] uppercase tracking-[0.1em] text-text-2 transition-colors hover:bg-surface-2 hover:text-text">
        <Plus size={12} strokeWidth={1.5} aria-hidden="true" />
        {label}
      </button>
      {secondary && (
        <button type="button" onClick={secondary.onClick}
          className="shrink-0 rounded-md px-1 py-2 text-[11px] uppercase tracking-[0.1em] text-text-3 transition-colors hover:text-text">
          {secondary.label}
        </button>
      )}
    </div>
  );
}
