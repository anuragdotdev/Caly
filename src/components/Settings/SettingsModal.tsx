import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Trash2 } from 'lucide-react';
import type { AppData, Settings, Theme, WeekStart } from '../../types';
import { Modal } from '../ui/Modal';
import { Field, inputClass } from '../ui/Field';
import { exportData, importDataFromFile, type Backup } from '../../utils/transfer';
import { getDSA } from '../../features/dsa/api';
import { CompetitivePreferences } from '../competitive/CompetitivePreferences';
import type { CompetitiveData } from '../../features/competitive/store';
import type { Preferences } from '../../features/competitive/types';

interface SettingsModalProps {
  open: boolean;
  settings: Settings;
  data: AppData;
  onClose: () => void;
  onSave: (patch: Partial<Settings>) => void;
  onImport: (backup: Backup, mode: 'merge' | 'replace' | 'full') => Promise<void>;
  onReset: (scope: 'calendar' | 'dsa' | 'all') => Promise<void>;
  competitive: CompetitiveData;
  onCompetitiveSave: (profile: Preferences) => Promise<void>;
  onCompetitiveRefresh: () => Promise<void>;
  onCompetitiveReimport: (id: string) => Promise<void>;
}

const secondaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-[12px] font-medium text-text-2 transition-colors hover:bg-surface-2 hover:text-text';
const dangerButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg border border-danger/40 px-3 py-2 text-[12px] font-medium text-danger transition-colors hover:border-danger/70 hover:bg-danger/10';
const primaryButtonClass = 'rounded-lg bg-accent px-4 py-2 text-[12px] font-semibold text-bg transition-opacity hover:opacity-90';

function SegmentedControl<T extends string>({ id, label, value, options, onChange }: {
  id: string;
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  return <div id={id} role="radiogroup" aria-label={label} className="flex rounded-lg border border-line bg-surface-2 p-0.5">
    {options.map((option) => <button
      key={option}
      type="button"
      role="radio"
      aria-checked={value === option}
      onClick={() => onChange(option)}
      className={`min-h-8 flex-1 rounded-md px-3 text-[12px] font-medium capitalize transition-colors ${value === option ? 'bg-surface text-text shadow-sm' : 'text-text-2 hover:text-text'}`}
    >{option}</button>)}
  </div>;
}

export function SettingsModal({
  open,
  settings,
  data,
  onClose,
  onSave,
  onImport,
  onReset,
  competitive,
  onCompetitiveSave,
  onCompetitiveRefresh,
  onCompetitiveReimport,
}: SettingsModalProps) {
  const [label, setLabel] = useState(settings.countdownLabel);
  const [target, setTarget] = useState(settings.countdownTarget);
  const [weekStartsOn, setWeekStartsOn] = useState<WeekStart>(settings.weekStartsOn);
  const [theme, setTheme] = useState<Theme>(settings.theme);
  const [confirmReset, setConfirmReset] = useState<'calendar' | 'dsa' | 'all' | null>(null);
  const [pendingImport, setPendingImport] = useState<Backup | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace' | 'full'>('merge');
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setLabel(settings.countdownLabel);
    setTarget(settings.countdownTarget);
    setWeekStartsOn(settings.weekStartsOn);
    setTheme(settings.theme);
    setConfirmReset(null);
    setPendingImport(null);
    setMessage(null);
  }, [open, settings]);

  const save = () => {
    onSave({
      countdownLabel: label.trim() || 'year end',
      countdownTarget: target,
      weekStartsOn,
      theme,
    });
    onClose();
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const result = await importDataFromFile(file);
    if (!result.ok) {
      setMessage(result.error ?? 'Import failed');
      return;
    }
    setPendingImport(result.backup);
    setImportMode('merge');
  };

  const applyImport = async () => {
    if (!pendingImport) return;
    try { await onImport(pendingImport, importMode); setPendingImport(null); setMessage('Data imported'); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Import failed'); }
  };

  const handleExport = async () => {
    try { exportData(data, await getDSA(), competitive); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Export failed'); }
  };

  return (
    <>
    <Modal
      open={open}
      title="Settings"
      onClose={onClose}
      size="settings"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className={secondaryButtonClass}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            className={primaryButtonClass}
          >
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
      <section aria-labelledby="general-settings-heading">
        <h3 id="general-settings-heading" className="mb-3 text-[13px] font-semibold text-text">General</h3>
        <div className="grid gap-3 [&>div>label]:text-[11px] [&>div>label]:text-text-2 sm:grid-cols-2">
          <Field label="Countdown label" htmlFor="settings-label">
            <input id="settings-label" className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="year end" autoComplete="off" />
          </Field>
          <Field label="Countdown target date" htmlFor="settings-target">
            <input id="settings-target" type="date" className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field label="Week starts on" htmlFor="settings-week-start">
            <SegmentedControl id="settings-week-start" label="Week starts on" value={weekStartsOn} options={['monday', 'sunday'] as const} onChange={setWeekStartsOn} />
          </Field>
          <Field label="Theme" htmlFor="settings-theme">
            <SegmentedControl id="settings-theme" label="Theme" value={theme} options={['dark', 'light'] as const} onChange={setTheme} />
          </Field>
        </div>
      </section>

      <CompetitivePreferences data={competitive} onSave={onCompetitiveSave} onRefresh={onCompetitiveRefresh} onReimport={onCompetitiveReimport} />

      <section aria-labelledby="settings-data-heading" className="border-t border-line-soft pt-4">
        <h3 id="settings-data-heading" className="mb-3 text-[13px] font-semibold text-text">Data</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExport()}
            className={secondaryButtonClass}
          >
            <Download size={12} strokeWidth={1.5} aria-hidden="true" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={secondaryButtonClass}
          >
            <Upload size={12} strokeWidth={1.5} aria-hidden="true" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Import data from JSON file"
            onChange={(event) => {
              void handleImport(event.target.files?.[0]);
              event.target.value = '';
            }}
          />

        </div>
        {pendingImport && <div className="mt-3 rounded-lg border border-line bg-surface-2/40 p-3 text-[12px] text-text-2">
          <p className="font-semibold text-text">Confirm import</p>
          <p className="mt-1">Import will replace calendar, Todo and settings. {pendingImport.competitive ? 'Competitive preferences and contests will be restored from this backup.' : 'Existing competitive data will be kept unless you choose full replacement.'} {pendingImport.hasDSA ? `Backup contains ${pendingImport.dsa?.problems.length ?? 0} DSA problems.` : 'Backup has no DSA data; existing DSA problems will be preserved unless you choose full replacement.'}</p>
          <div className="my-3 flex flex-col gap-2">
            <label className="flex items-center gap-2"><input name="settings-import-mode" className="accent-accent" type="radio" checked={importMode === 'merge'} onChange={() => setImportMode('merge')} /> Merge DSA problems (recommended)</label>
            {pendingImport.hasDSA && <label className="flex items-center gap-2"><input name="settings-import-mode" className="accent-accent" type="radio" checked={importMode === 'replace'} onChange={() => setImportMode('replace')} /> Replace DSA problems with backup</label>}
            <label className="flex items-center gap-2"><input name="settings-import-mode" className="accent-accent" type="radio" checked={importMode === 'full'} onChange={() => setImportMode('full')} /> Full replacement (delete DSA data missing from backup)</label>
          </div>
          <div className="flex gap-2"><button type="button" onClick={() => void applyImport()} className={primaryButtonClass}>Confirm import</button><button type="button" onClick={() => setPendingImport(null)} className={secondaryButtonClass}>Cancel</button></div>
        </div>}
        {message ? <p role="status" className="mt-2 text-[11px] text-text-2">{message}</p> : null}
      </section>

      <section aria-labelledby="settings-danger-heading" className="rounded-lg border border-danger/30 bg-danger/5 p-3">
        <h3 id="settings-danger-heading" className="text-[13px] font-semibold text-danger">Danger Zone</h3>
        <p className="mt-0.5 mb-3 text-[11px] text-text-2">Reset actions permanently delete data.</p>
        <div className="flex flex-wrap gap-2">
          {(['calendar', 'dsa', 'all'] as const).map((scope) => <button key={scope} type="button" onClick={() => setConfirmReset(scope)} className={dangerButtonClass}><Trash2 size={12} strokeWidth={1.5} aria-hidden="true" />{scope === 'calendar' ? 'Reset calendar & Todo' : scope === 'dsa' ? 'Reset DSA Revision' : 'Reset all Caly data'}</button>)}
        </div>
      </section>
      </div>
    </Modal>
    <Modal
      open={open && confirmReset !== null}
      title="Confirm reset"
      onClose={() => setConfirmReset(null)}
      footer={<>
        <button type="button" onClick={() => setConfirmReset(null)} className={secondaryButtonClass}>Cancel</button>
        <button type="button" className="rounded-lg bg-danger px-4 py-2 text-[12px] font-semibold text-bg transition-opacity hover:opacity-90" onClick={() => {
          if (!confirmReset) return;
          void onReset(confirmReset).then(() => { setConfirmReset(null); onClose(); }, (error: unknown) => { setMessage(String(error)); setConfirmReset(null); });
        }}>Confirm deletion</button>
      </>}
    >
      <p className="text-[13px] leading-relaxed text-text-2">{confirmReset === 'calendar' ? 'Delete all events and Todo tasks and remove imported contests? Contest preferences and DSA problems will remain.' : confirmReset === 'dsa' ? 'Delete all DSA problems, schedules and revision history? Calendar and Todo will remain.' : 'Delete events, Todo tasks, settings, competitive preferences and contests, and all DSA revision data?'} This cannot be undone.</p>
    </Modal>
    </>
  );
}
