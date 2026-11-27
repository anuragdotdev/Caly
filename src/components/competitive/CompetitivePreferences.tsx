import { useEffect, useRef, useState } from 'react';
import { OPTIONS } from '../../features/competitive/filter';
import type { Category, Preferences, Platform } from '../../features/competitive/types';
import type { CompetitiveData } from '../../features/competitive/store';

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
  return <div className="border-t border-line-soft pt-3 text-[12px] text-text-2">
    <p className="mb-2 text-[10px] uppercase tracking-[0.12em] text-text-3">Contest preferences</p>
    {(['codeforces', 'codechef'] as const).map((platform) => <fieldset key={platform} className="mb-3">
      <legend className="mb-1 font-semibold text-text">{platform === 'codeforces' ? 'Codeforces' : 'CodeChef'}</legend>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <label><input type="checkbox" checked={profile[platform].all} onChange={() => toggle(platform)} /> All Contests</label>
        {OPTIONS[platform].map((option) => <label key={option.id} className={profile[platform].all ? 'opacity-50' : ''}>
          <input type="checkbox" disabled={profile[platform].all} checked={profile[platform].categories.includes(option.id)} onChange={() => toggle(platform, option.id)} /> {option.label}
        </label>)}
      </div>
    </fieldset>)}
    <label className="block"><input type="checkbox" checked={profile.automaticSync} onChange={() => setProfile((current) => ({ ...current, automaticSync: !current.automaticSync }))} /> Sync automatically every 24 hours</label>
    <div className="mt-2 flex gap-3">
      <button type="button" disabled={busy} className="text-text disabled:opacity-50" onClick={() => void run(() => onSave(profile))}>Save contest preferences</button>
      <button type="button" disabled={busy} className="text-text disabled:opacity-50" onClick={() => void run(() => unsaved ? onSave(profile) : onRefresh())}>Refresh now</button>
    </div>
    {unsaved && <p className="mt-1 text-text-3">Unsaved selections will be applied when you refresh.</p>}
    {!profile.codeforces.all && !profile.codechef.all && !profile.codeforces.categories.length && !profile.codechef.categories.length &&
      <p className="mt-1 text-text-3">Select at least one category to add contests to the calendar.</p>}
    <p className="mt-2">Last successful sync: {data.sync.lastSuccess ? new Date(data.sync.lastSuccess).toLocaleString() : 'Never'}</p>
    {(['codeforces', 'codechef'] as const).map((platform) => <p key={platform}>{platform}: {data.sync.platforms[platform].error ?? 'OK'} · {data.sync.platforms[platform].unclassified} unclassified</p>)}
    {data.contests.records.filter((record) => record.contest.classification === 'unknown' && record.contest.startTime > Date.now()).map((record) =>
      <p key={record.contest.id} className="text-text-3">Not imported (category unknown): {record.contest.name}</p>)}
    {data.contests.records.filter((record) => record.disposition === 'removed').length > 0 && <div className="mt-2">
      <p>Removed contests (re-import explicitly):</p>
      {data.contests.records.filter((record) => record.disposition === 'removed').map((record) => <button key={record.contest.id} type="button" disabled={busy} className="mr-2 text-accent" onClick={() => void run(() => onReimport(record.contest.id))}>{record.contest.name}</button>)}
    </div>}
    {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
  </div>;
}
