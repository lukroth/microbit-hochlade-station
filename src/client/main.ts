import { cleanName, type FailReason, type Files, type Job, type Result, type StatusForClient } from '../../shared/protocol.ts';
import { formatStationId, newStationKey, normalizeStationId } from '../../shared/stationId.ts';
import { byId } from '../dom.ts';
import { connect } from '../socket.ts';
import { Ide } from './ide.ts';
import '../style.css';

const RESULT_TIMEOUT_MS = 120_000;
const STARTER: Files = {
  'main.py': `from microbit import *
from mbrobot import *

# Das Programm startet erst, wenn du Knopf A drückst.
while not button_a.was_pressed():
    sleep(50)

forward()
sleep(1000)
stop()
`,
};

const STATUS: Record<StatusForClient['state'], (s: StatusForClient) => string> = {
  offline: () => 'PC nicht verbunden',
  leer: () => 'micro:bit am PC einstecken',
  mehrere: () => 'Am PC stecken mehrere micro:bits',
  bereit: () => 'Bereit zum Laden',
  laedt: s => (s.mine ? 'Dein Programm wird geladen …' : `Lädt gerade für ${s.name}`),
  fertig: s => (s.mine ? 'Geladen – jetzt ausstecken' : `${s.name} muss noch ausstecken`),
  fehler: s => (s.mine ? 'Nochmals versuchen' : `${s.name} muss noch ausstecken`),
};

const FAILURES: Record<FailReason, string> = {
  offline: 'Der PC ist nicht verbunden. Läuft dort die Station?',
  leer: 'Stecke zuerst den micro:bit am PC ein.',
  mehrere: 'Am PC darf nur ein micro:bit stecken.',
  beschaeftigt: 'Der PC lädt gerade. Versuche es gleich nochmals.',
  belegt: 'Am PC steckt noch der micro:bit von jemand anderem.',
  'zu-gross': 'Das Programm ist zu gross für den micro:bit.',
  'kein-code': 'Das Programm ist noch leer.',
  ungueltig: 'Das Programm liess sich nicht senden. Ist es sehr gross oder hat es Ordner?',
  laden: 'Das Laden hat nicht geklappt. Stecke den micro:bit neu ein und versuche es nochmals.',
};

/** Kennung dieses Geräts, damit es seinen micro:bit wiedererkennt. */
const client = stored('client', () => newStationKey());

function stored(key: string, create: () => string): string {
  const value = localStorage.getItem(key) ?? create();
  localStorage.setItem(key, value);
  return value;
}

function savedFiles(): Files {
  try {
    const files = JSON.parse(localStorage.getItem('files') ?? '') as Files;
    if (typeof files['main.py'] === 'string') return files;
  } catch {
    // Noch nichts gespeichert.
  }
  return STARTER;
}

const nameField = byId<HTMLInputElement>('name');
const button = byId<HTMLButtonElement>('send');
const save = (files: Files) => localStorage.setItem('files', JSON.stringify(files));
let status: StatusForClient = { t: 'status', state: 'offline', name: '', mine: false };
let ready = false;
let sending: { job: string; timer: number } | null = null;

function render(): void {
  const chip = byId('status');
  chip.textContent = STATUS[status.state](status);
  const free = status.state === 'bereit' || (status.mine && (status.state === 'fertig' || status.state === 'fehler'));
  chip.dataset.state = free ? 'bereit' : status.state;
  button.disabled = sending !== null || !ready || !free || cleanName(nameField.value) === '';
  button.textContent = sending !== null ? 'Lädt …' : 'Laden';
}

let toastTimer: number | undefined;
function toast(text: string, ok: boolean): void {
  const element = byId('toast');
  element.textContent = text;
  element.dataset.ok = String(ok);
  element.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (element.hidden = true), 6000);
}

function finish(result: Pick<Result, 'ok' | 'reason'>): void {
  window.clearTimeout(sending?.timer);
  sending = null;
  if (result.ok) toast('Geladen! Jetzt den micro:bit ausstecken.', true);
  else toast(FAILURES[result.reason ?? 'laden'] ?? FAILURES.laden, false);
  render();
}

function start(station: string): void {
  byId('join').hidden = true;
  byId('app').hidden = false;
  byId('station').textContent = formatStationId(station);

  const ide = new Ide(byId<HTMLIFrameElement>('ide'), savedFiles(), save, () => {
    byId('veil').hidden = true;
    ready = true;
    render();
  });
  const socket = connect({
    station,
    protocols: ['client', client],
    onDown: () => {
      status = { t: 'status', state: 'offline', name: '', mine: false };
      if (sending !== null) finish({ ok: false, reason: 'offline' });
      render();
    },
    onMessage: data => {
      const message = data as StatusForClient | Result;
      if (message.t === 'status') status = message;
      else if (message.t === 'result' && message.job === sending?.job) return finish(message);
      render();
    },
  });

  nameField.value = localStorage.getItem('name') ?? '';
  nameField.oninput = () => {
    localStorage.setItem('name', nameField.value);
    render();
  };
  button.onclick = async () => {
    const job = crypto.randomUUID();
    sending = { job, timer: window.setTimeout(() => finish({ ok: false, reason: 'laden' }), RESULT_TIMEOUT_MS) };
    render();
    try {
      const files = await ide.read();
      save(files);
      const message: Job = { t: 'job', job, name: cleanName(nameField.value), files };
      if (!socket.send(message)) finish({ ok: false, reason: 'offline' });
    } catch {
      window.clearTimeout(sending?.timer);
      sending = null;
      toast('Der Editor ist noch nicht bereit. Versuche es gleich nochmals.', false);
      render();
    }
  };
  byId('change').onclick = () => {
    localStorage.removeItem('station');
    location.href = '/';
  };
  render();
}

function join(): void {
  byId('join').hidden = false;
  byId<HTMLFormElement>('join').onsubmit = event => {
    event.preventDefault();
    const id = normalizeStationId(byId<HTMLInputElement>('stationCode').value);
    byId('joinError').hidden = id !== null;
    if (id === null) return;
    localStorage.setItem('station', id);
    start(id);
  };
}

const fromLink = normalizeStationId(new URLSearchParams(location.search).get('s') ?? '');
if (fromLink !== null) {
  localStorage.setItem('station', fromLink);
  // Zum Home-Bildschirm hinzugefügt soll die Seite sich die Station merken.
  history.replaceState(null, '', '/');
}
const station = fromLink ?? localStorage.getItem('station');
if (station === null) join();
else start(station);
