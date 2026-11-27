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
    <Modal
      open={open}
      title="Settings"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            className="rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-bg transition-opacity hover:opacity-90"
          >
            Save
          </button>
        </>
      }
    >
      <Field label="Countdown label" htmlFor="settings-label">
        <input
          id="settings-label"
          className={inputClass}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="year end"
          autoComplete="off"
        />
      </Field>

      <Field label="Countdown target date" htmlFor="settings-target">
        <input
          id="settings-target"
          type="date"
          className={inputClass}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        />
      </Field>

      <Field label="Week starts on" htmlFor="settings-week-start">
        <div id="settings-week-start" role="radiogroup" className="flex gap-1">
          {(['monday', 'sunday'] as WeekStart[]).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={weekStartsOn === option}
              onClick={() => setWeekStartsOn(option)}
              className={[
                'flex-1 rounded-lg border px-3 py-2 text-[12px] transition-colors',
                weekStartsOn === option
                  ? 'border-text-2 bg-surface-2 text-text'
                  : 'border-line text-text-3 hover:text-text-2',
              ].join(' ')}
            >
              {option === 'monday' ? 'Monday' : 'Sunday'}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Theme" htmlFor="settings-theme">
        <div id="settings-theme" role="radiogroup" className="flex gap-1">
          {(['dark', 'light'] as Theme[]).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={theme === option}
              onClick={() => setTheme(option)}
              className={[
                'flex-1 rounded-lg border px-3 py-2 text-[12px] capitalize transition-colors',
                theme === option
                  ? 'border-text-2 bg-surface-2 text-text'
                  : 'border-line text-text-3 hover:text-text-2',
              ].join(' ')}
            >
              {option}
            </button>
          ))}
        </div>
      </Field>

      <CompetitivePreferences data={competitive} onSave={onCompetitiveSave} onRefresh={onCompetitiveRefresh} onReimport={onCompetitiveReimport} />

      <div className="mt-1 border-t border-line-soft pt-3">
        <p className="mb-2 text-[10px] uppercase tracking-[0.12em] text-text-3">Data</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
             onClick={() => void handleExport()}
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
          >
            <Download size={12} strokeWidth={1.5} aria-hidden="true" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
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

           {(['calendar', 'dsa', 'all'] as const).map((scope) => <button key={scope} type="button" onClick={() => setConfirmReset(scope)} className="flex items-center gap-1.5 rounded-lg border border-danger/50 px-3 py-1.5 text-[12px] text-danger transition-colors hover:bg-danger/10"><Trash2 size={12} strokeWidth={1.5} aria-hidden="true" />{scope === 'calendar' ? 'Reset calendar & Todo' : scope === 'dsa' ? 'Reset DSA Revision' : 'Reset all Caly data'}</button>)}
         </div>
          {confirmReset && <div className="mt-3 border border-danger/50 p-3 text-[12px] text-text-2"><p>{confirmReset === 'calendar' ? 'Delete all events and Todo tasks and remove imported contests? Contest preferences and DSA problems will remain.' : confirmReset === 'dsa' ? 'Delete all DSA problems, schedules and revision history? Calendar and Todo will remain.' : 'Delete events, Todo tasks, settings, competitive preferences and contests, and all DSA revision data?'} This cannot be undone.</p><div className="mt-2 flex gap-3"><button type="button" className="text-danger" onClick={() => { void onReset(confirmReset).then(() => { setConfirmReset(null); onClose(); }, (error: unknown) => setMessage(String(error))); }}>Confirm deletion</button><button type="button" onClick={() => setConfirmReset(null)}>Cancel</button></div></div>}
          {pendingImport && <div className="mt-3 border border-line p-3 text-[12px] text-text-2"><p>Import will replace calendar, Todo and settings. {pendingImport.competitive ? 'Competitive preferences and contests will be restored from this backup.' : 'Existing competitive data will be kept unless you choose full replacement.'} {pendingImport.hasDSA ? `Backup contains ${pendingImport.dsa?.problems.length ?? 0} DSA problems.` : 'Backup has no DSA data; existing DSA problems will be preserved unless you choose full replacement.'}</p>
           <div className="my-2 flex flex-col gap-1"><label><input type="radio" checked={importMode === 'merge'} onChange={() => setImportMode('merge')} /> Merge DSA problems (recommended)</label>{pendingImport.hasDSA && <label><input type="radio" checked={importMode === 'replace'} onChange={() => setImportMode('replace')} /> Replace DSA problems with backup</label>}<label><input type="radio" checked={importMode === 'full'} onChange={() => setImportMode('full')} /> Full replacement (delete DSA data missing from backup)</label></div>
           <div className="flex gap-3"><button type="button" onClick={() => void applyImport()} className="text-text">Confirm import</button><button type="button" onClick={() => setPendingImport(null)}>Cancel</button></div></div>}
        {message ? <p className="mt-2 text-[11px] text-text-3">{message}</p> : null}
      </div>
    </Modal>
  );
}
