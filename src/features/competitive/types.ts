export type Platform = 'codeforces' | 'codechef';
export type Category = 'div1' | 'div2' | 'div3' | 'div4' | 'educational' | 'global'
  | 'starters' | 'long' | 'cookoff' | 'lunchtime';
export type Selection = { all: boolean; categories: Category[] };
export interface Preferences {
  version: 1;
  codeforces: Selection;
  codechef: Selection;
  automaticSync: boolean;
}
export interface Contest {
  id: string;
  platform: Platform;
  name: string;
  startTime: number; // Unix milliseconds
  duration: number; // minutes
  url: string;
  status: 'upcoming' | 'cancelled' | 'finished';
  categories: Category[];
  classification: 'known' | 'unknown';
}
export interface ContestRecord {
  contest: Contest;
  disposition: 'imported' | 'excluded' | 'removed';
}
export interface ContestStore { version: 1; records: ContestRecord[] }
export interface PlatformSync { lastSuccess?: number; error?: string; unclassified: number }
export interface SyncMetadata {
  version: 1;
  lastAttempt?: number;
  lastSuccess?: number;
  platforms: Record<Platform, PlatformSync>;
}
