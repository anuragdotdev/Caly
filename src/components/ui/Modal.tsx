import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  labelledBy?: string;
  size?: 'default' | 'wide' | 'settings';
}

export function Modal({ open, title, onClose, children, footer, size = 'default' }: ModalProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;

    const onKeyDown = (event: KeyboardEvent) => {
      // Only the topmost dialog should handle keyboard input when dialogs are stacked.
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs[dialogs.length - 1] !== contentRef.current) return;
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusables = contentRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    const focusTarget =
      contentRef.current?.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, select, button',
      ) ?? contentRef.current;
    focusTarget?.focus();

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      previousFocus.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 animate-fade-in-centered"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={contentRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`animate-pop-in w-full rounded-xl border border-line bg-surface ${size === 'settings' ? 'flex max-h-[calc(100vh-2rem)] max-w-[640px] flex-col overflow-hidden' : size === 'wide' ? 'max-h-[calc(100vh-2rem)] max-w-[760px] overflow-y-auto p-5 sm:p-6' : 'max-w-[420px] p-5'}`}
      >
        <div className={`flex items-start justify-between gap-4 ${size === 'settings' ? 'shrink-0 border-b border-line-soft px-5 py-4' : 'mb-4'}`}>
          <h2 className="text-[15px] font-semibold tracking-[0.01em] text-text">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-1 -mt-1 flex h-6 w-6 items-center justify-center rounded-md text-text-3 transition-colors hover:bg-surface-2 hover:text-text"
          >
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className={size === 'settings' ? 'min-h-0 overflow-y-auto px-5 py-4' : 'flex flex-col gap-3'}>{children}</div>

        {footer ? <div className={size === 'settings' ? 'flex shrink-0 justify-end gap-2 border-t border-line bg-surface px-5 py-3' : 'mt-5 flex justify-end gap-2'}>{footer}</div> : null}
      </div>
    </div>
  );
}
