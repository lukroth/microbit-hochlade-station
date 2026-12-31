/** Was zwischen Gerät, Server und Station hin- und hergeht. */

export type Files = Record<string, string>;

/** Zustand der Station, wie ihn die Geräte sehen. */
export type StationState =
  | 'offline' // PC nicht verbunden
  | 'leer' // kein micro:bit eingesteckt
  | 'mehrere' // mehr als ein micro:bit eingesteckt
  | 'bereit'
  | 'laedt'
  | 'fertig' // geladen, wartet auf das Ausstecken
  | 'fehler'; // Laden gescheitert, wartet auf neuen Versuch oder Ausstecken

/** Warum ein Auftrag nicht geladen wurde. */
export type FailReason =
  | 'offline'
  | 'leer'
  | 'mehrere'
  | 'beschaeftigt'
  | 'belegt'
  | 'zu-gross'
  | 'kein-code'
  | 'ungueltig'
  | 'laden';

export interface Job {
  t: 'job';
  job: string;
  name: string;
  files: Files;
}
export interface JobForStation extends Job {
  client: string;
}
export interface StatusFromStation {
  t: 'status';
  state: Exclude<StationState, 'offline'>;
  name: string;
  /** Wem der eingesteckte micro:bit gerade gehört. */
  owner: string | null;
}
export interface StatusForClient {
  t: 'status';
  state: StationState;
  name: string;
  /** Ob der eingesteckte micro:bit der eigene ist. */
  mine: boolean;
}
export interface Result {
  t: 'result';
  job: string;
  ok: boolean;
  reason?: FailReason;
}
export interface ResultFromStation extends Result {
  client: string;
}

export const MAX_MESSAGE_BYTES = 128 * 1024;
export const MAX_NAME = 30;
export const MAX_FILES = 20;
/** Schliesscode: Dieselbe Station wurde in einem anderen Fenster geöffnet. */
export const CLOSE_REPLACED = 4001;

export const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Ein Auftrag aus dem Netz, geprüft; `null`, wenn er nicht passt. */
export function parseJob(raw: unknown): Job | null {
  if (!isRecord(raw) || raw.t !== 'job') return null;
  const { job, name, files } = raw;
  if (typeof job !== 'string' || !/^[\w-]{1,64}$/.test(job)) return null;
  if (typeof name !== 'string' || cleanName(name) === '') return null;
  if (!isRecord(files)) return null;
  const entries = Object.entries(files);
  if (entries.length === 0 || entries.length > MAX_FILES) return null;
  if (!entries.every(([file, data]) => /^[^/\\\0]{1,100}$/.test(file) && typeof data === 'string')) return null;
  return { t: 'job', job, name: cleanName(name), files: files as Files };
}
