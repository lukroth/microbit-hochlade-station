import qrcode from 'qrcode-generator';
import { device } from '#device';
import micropythonV1 from '../../vendor/webtigerpython/microbit-micropython-v1.hex?raw';
import micropythonV2 from '../../vendor/webtigerpython/microbit-micropython-v2.hex?raw';
import { CLOSE_REPLACED, parseJob, type FailReason, type JobForStation, type ResultFromStation, type StatusFromStation } from '../../shared/protocol.ts';
import { formatStationId, newStationKey, STATION_KEY, stationIdFor } from '../../shared/stationId.ts';
import { byId, download } from '../dom.ts';
import { connect } from '../socket.ts';
import { Station } from './machine.ts';
import { allowCommands, allowFile, removeCommands, removeFile } from './policy.ts';
import { buildProgram, ProgramError } from './program.ts';
import '../style.css';

const KEY = 'station-key';
const station = new Station();

const TITLES: Record<StatusFromStation['state'], (name: string) => [title: string, hint: string]> = {
  leer: () => ['micro:bit einstecken', 'Danach auf deinem Gerät «Laden» drücken.'],
  mehrere: () => ['Nur einen micro:bit einstecken', 'Es stecken gerade mehrere.'],
  bereit: () => ['Bereit', 'Jetzt auf deinem Gerät «Laden» drücken.'],
  laedt: name => [name, 'wird geladen – nicht ausstecken.'],
  fertig: name => [`${name} ✓`, 'Geladen. Bitte ausstecken.'],
  fehler: name => [name, 'Das hat nicht geklappt. Auf deinem Gerät nochmals «Laden» drücken oder neu einstecken.'],
};

async function main(): Promise<void> {
  let key = localStorage.getItem(KEY) ?? '';
  if (!STATION_KEY.test(key)) localStorage.setItem(KEY, (key = newStationKey()));
  const id = await stationIdFor(key);
  showCode(id);
  showSetup();

  const overlay = byId('overlay');
  if (!device.supported) {
    overlay.textContent = 'Diese Station braucht Chrome oder Edge auf einem PC.';
    overlay.hidden = false;
    return;
  }

  const socket = connect({
    station: id,
    protocols: ['station', key],
    onOpen: () => {
      byId('net').hidden = true;
      report();
    },
    onDown: () => (byId('net').hidden = false),
    onMessage: data => void load(data as JobForStation),
    finalCode: CLOSE_REPLACED,
    onFinal: () => {
      overlay.textContent = 'Die Station läuft in einem anderen Fenster. Zum Übernehmen diese Seite neu laden.';
      overlay.hidden = false;
    },
  });

  function report(): void {
    const view = station.view;
    socket.send({ t: 'status', ...view } satisfies StatusFromStation);
    const [title, hint] = TITLES[view.state](view.name);
    document.body.dataset.state = view.state;
    byId('title').textContent = title;
    byId('hint').textContent = hint;
    byId('bar').hidden = view.state !== 'laedt';
  }

  async function load(raw: JobForStation): Promise<void> {
    const job = parseJob(raw);
    if (job === null || typeof raw.client !== 'string') return;
    const { client } = raw;
    const answer = (reason?: FailReason) =>
      socket.send({ t: 'result', client, job: job.job, ok: reason === undefined, ...(reason && { reason }) } satisfies ResultFromStation);

    // Erst prüfen, ob das Programm überhaupt passt: Sonst gehörte der micro:bit
    // schon jemandem, für den es nichts zu laden gibt.
    let program;
    try {
      program = buildProgram(job.files, { v1: micropythonV1, v2: micropythonV2 });
    } catch (error) {
      return void answer(error instanceof ProgramError ? error.reason : 'zu-gross');
    }
    const refused = station.start(client, job.name);
    if (refused !== null) return void answer(refused);

    const bar = byId<HTMLProgressElement>('bar');
    bar.value = 0;
    report();
    let ok = false;
    try {
      await device.flash(program, fraction => (bar.value = fraction));
      ok = true;
    } catch (error) {
      console.warn('Laden gescheitert', error);
    }
    station.finish(ok);
    report();
    answer(ok ? undefined : 'laden');
  }

  device.watch({
    onChange: serials => {
      station.setDevices(serials);
      report();
    },
    onUnplugged: serial => {
      station.unplugged(serial);
      report();
    },
  });
  byId('ask').onclick = () => void device.askForAccess();
  report();
  keepAwake();
}

function showCode(id: string): void {
  const url = `${location.origin}/?s=${id}`;
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  byId('qr').innerHTML = qr.createSvgTag({ scalable: true, margin: 8 });
  byId('code').textContent = formatStationId(id);
  byId('host').textContent = location.host;
}

function showSetup(): void {
  byId('allow').onclick = () => download('microbit-freigabe-ein.reg', allowFile(location.origin));
  byId('revoke').onclick = () => download('microbit-freigabe-aus.reg', removeFile());
  showCommands('allowCommands', allowCommands(location.origin));
  showCommands('revokeCommands', removeCommands());
}

function showCommands(id: string, commands: string): void {
  const box = byId(id);
  const button = box.querySelector('button')!;
  box.querySelector('pre')!.textContent = commands;
  button.onclick = async () => {
    // Mit Zeilenende, damit nach dem Einfügen auch der letzte Befehl läuft.
    await navigator.clipboard.writeText(`${commands}\r\n`);
    button.textContent = 'Kopiert ✓';
    setTimeout(() => (button.textContent = 'Befehle kopieren'), 2000);
  };
}

/** Hält den Bildschirm wach, solange das Fenster sichtbar ist. */
function keepAwake(): void {
  const request = () => {
    if (document.visibilityState === 'visible') void navigator.wakeLock?.request('screen').catch(() => {});
  };
  document.addEventListener('visibilitychange', request);
  request();
}

void main();
