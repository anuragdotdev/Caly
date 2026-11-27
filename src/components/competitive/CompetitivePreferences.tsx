import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { OPTIONS } from '../../features/competitive/filter';
import type { Category, Preferences, Platform } from '../../features/competitive/types';
import type { CompetitiveData } from '../../features/competitive/store';

const checkboxClass = 'size-3.5 shrink-0 accent-accent';
const optionClass = 'flex items-center gap-2 text-[12px] text-text-2';
const secondaryButtonClass = 'rounded-lg border border-line px-3 py-2 text-[12px] font-medium text-text-2 transition-colors hover:bg-surface-2 hover:text-text disabled:cursor-not-allowed disabled:opacity-50';

export function CompetitivePreferences({ data, onSave, onRefresh, onReimport }: {
  data: CompetitiveData; onSave: (profile: Preferences) => Promise<void>;
  onRefresh: () => Promise<void>; onReimport: (id: string) => Promise<void>;
}) {
  const [profile, setProfile] = useState(data.profile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previousSaved = useRef(data.profile);
  useEffect(() => {
    const previous = previousSaved.current;
    setProfile((current) => JSON.stringify(current) === JSON.stringify(previous) ? data.profile : current);
    previousSaved.current = data.profile;
  }, [data.profile]);
  // Storage updates can arrive while the modal is open; preserve draft edits.
  const unsaved = JSON.stringify(profile) !== JSON.stringify(data.profile);
  const toggle = (platform: Platform, category?: Category) => setProfile((current) => {
    const selection = current[platform];
    return { ...current, [platform]: category ? { ...selection, categories: selection.categories.includes(category)
      ? selection.categories.filter((value) => value !== category) : [...selection.categories, category] }
      : { ...selection, all: !selection.all } };
  });
  const run = async (operation: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await operation(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Operation failed'); }
    finally { setBusy(false); }
  };
  const unknown = data.contests.records.filter((record) => record.contest.classification === 'unknown' && record.contest.startTime > Date.now());
  const removed = data.contests.records.filter((record) => record.disposition === 'removed');

  return <section aria-labelledby="contest-preferences-heading" className="border-t border-line-soft pt-4">
    <div className="mb-3">
      <h3 id="contest-preferences-heading" className="text-[13px] font-semibold text-text">Contest Preferences</h3>
      <p className="mt-0.5 text-[11px] text-text-2">Choose which contests appear on your calendar.</p>
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      {(['codeforces', 'codechef'] as const).map((platform) => <fieldset key={platform} className="min-w-0 rounded-lg border border-line bg-surface-2/40 px-3 py-2.5">
        <legend className="sr-only">{platform === 'codeforces' ? 'Codeforces' : 'CodeChef'}</legend>
        <p aria-hidden="true" className="mb-2 text-[12px] font-semibold text-text">{platform === 'codeforces' ? 'Codeforces' : 'CodeChef'}</p>
        <label className={`${optionClass} border-b border-line-soft pb-2 font-medium text-text`}>
          <input className={checkboxClass} type="checkbox" checked={profile[platform].all} onChange={() => toggle(platform)} /> All Contests
        </label>
        <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-2">
          {OPTIONS[platform].map((option) => <label key={option.id} className={`${optionClass} ${profile[platform].all ? 'opacity-50' : ''}`}>
            <input className={checkboxClass} type="checkbox" disabled={profile[platform].all} checked={profile[platform].categories.includes(option.id)} onChange={() => toggle(platform, option.id)} /> {option.label}
          </label>)}
        </div>
      </fieldset>)}
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <label className={optionClass}><input className={checkboxClass} type="checkbox" checked={profile.automaticSync} onChange={() => setProfile((current) => ({ ...current, automaticSync: !current.automaticSync }))} /> Sync automatically every 24 hours</label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} className={secondaryButtonClass} onClick={() => void run(() => onSave(profile))}>Save contest preferences</button>
        <button type="button" disabled={busy} className={secondaryButtonClass} onClick={() => void run(() => unsaved ? onSave(profile) : onRefresh())}>Refresh now</button>
      </div>
    </div>
    {unsaved && <p className="mt-2 text-[11px] text-text-2">Unsaved selections will be applied when you refresh.</p>}
    {!profile.codeforces.all && !profile.codechef.all && !profile.codeforces.categories.length && !profile.codechef.categories.length &&
      <p className="mt-2 text-[11px] text-text-2">Select at least one category to add contests to the calendar.</p>}
    {error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>}
    <details className="group mt-3 rounded-lg border border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[12px] font-medium text-text-2 hover:text-text [&::-webkit-details-marker]:hidden">
        Sync Details <ChevronDown size={14} aria-hidden="true" className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-line-soft px-3 py-3 text-[12px] text-text-2">
        <p>Last successful sync: {data.sync.lastSuccess ? new Date(data.sync.lastSuccess).toLocaleString() : 'Never'}</p>
        {(['codeforces', 'codechef'] as const).map((platform) => <p key={platform}>{platform}: {data.sync.platforms[platform].error ?? 'OK'} · {data.sync.platforms[platform].unclassified} unclassified</p>)}
        {unknown.map((record) => <p key={record.contest.id}>Not imported (category unknown): {record.contest.name}</p>)}
        {removed.length > 0 && <div>
          <p className="mb-1">Removed contests (re-import explicitly):</p>
          <div className="flex flex-wrap gap-2">
            {removed.map((record) => <button key={record.contest.id} type="button" disabled={busy} className="text-left text-accent underline-offset-2 hover:underline disabled:opacity-50" onClick={() => void run(() => onReimport(record.contest.id))}>{record.contest.name}</button>)}
          </div>
        </div>}
      </div>
    </details>
  </section>;
}
