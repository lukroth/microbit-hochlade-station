import type { Files } from '../../shared/protocol.ts';

/**
 * WebTigerPython der ETH im Iframe, unverändert.
 * Protokoll: https://docs.webtigerpython.ethz.ch/iframe.html
 */
export const IDE_ORIGIN = 'https://webtigerpython.ethz.ch';
const READ_TIMEOUT_MS = 4000;
const CONFIRM_ATTEMPTS = 8;
const SAVE_DELAY_MS = 800;
/** Auf dem Telefon Editor, Simulator und Konsole untereinander statt nebeneinander. */
const NARROW_PX = 700;
const STACKED = [[{ type: 'Editor', size: 38 }, { type: 'Canvas', size: 47 }, { type: 'Console', size: 15 }]];

/** Die Antwort auf `get_files` kommt je nach Version als Map oder als Liste. */
export function readFiles(data: unknown): Files | null {
  if (typeof data !== 'object' || data === null) return null;
  const entries: [string, unknown][] = Array.isArray(data)
    ? data.map((f: { name?: unknown; data?: unknown } | null) => [String(f?.name), f?.data])
    : Object.entries(data).map(([name, f]) => [name, (f as { data?: unknown } | null)?.data]);
  const files = Object.fromEntries(entries.filter((e): e is [string, string] => typeof e[1] === 'string'));
  return 'main.py' in files ? files : null;
}

export class Ide {
  private started = false;
  private confirmed = false;
  private attempts = 0;
  private waiting: ((files: Files) => void)[] = [];
  private saveTimer: number | undefined;

  constructor(
    private readonly frame: HTMLIFrameElement,
    private readonly initial: Files,
    private readonly onSave: (files: Files) => void,
    /** Ab hier darf getippt werden; vorher könnte ein Nachschicken es überschreiben. */
    private readonly onReady: () => void,
  ) {
    window.addEventListener('message', event => {
      if (event.origin === IDE_ORIGIN && event.source === frame.contentWindow) this.receive(event.data);
    });
    // Ohne die Leiste der IDE: Deren USB-Knopf kann auf Tablet und Telefon nichts, und
    // den Simulator startet sein eigener Knopf.
    frame.src = `${IDE_ORIGIN}/?hide_topbar=true`;
  }

  /** Was gerade im Editor steht. */
  read(): Promise<Files> {
    return new Promise((resolve, reject) => {
      const done = (files: Files) => {
        window.clearTimeout(timer);
        resolve(files);
      };
      const timer = window.setTimeout(() => {
        this.waiting = this.waiting.filter(w => w !== done);
        reject(new Error('Der Editor antwortet nicht'));
      }, READ_TIMEOUT_MS);
      this.waiting.push(done);
      this.post('get_files');
    });
  }

  private receive(message: { type?: unknown; data?: unknown } | null): void {
    if (!this.started) {
      this.started = true;
      this.post('settings', { device: 'micro:bit', ...(window.innerWidth < NARROW_PX && { layout: STACKED }) });
      this.load();
    }
    if (message?.type === 'files_changed' && this.confirmed) this.saveSoon();
    if (message?.type !== 'files') return;
    const files = readFiles(message.data);
    if (!this.confirmed) return this.confirm(files);
    if (files === null) return;
    for (const done of this.waiting.splice(0)) done(files);
  }

  /** Antwortet die IDE gerade nicht, etwa weil Python noch lädt: später nochmals. */
  private saveSoon(): void {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => void this.read().then(this.onSave, () => this.saveSoon()), SAVE_DELAY_MS);
  }

  private load(): void {
    this.post('files', Object.entries(this.initial).map(([name, data]) => ({ name, data })));
    this.post('get_files');
  }

  /**
   * Beim Hochfahren meldet sich die IDE, bevor ihr Dateisystem steht, und
   * verwirft dann, was schon geschickt wurde. Darum zurücklesen und nochmals
   * schicken, bis das Programm wirklich im Editor steht.
   */
  private confirm(files: Files | null): void {
    if (files?.['main.py'] === this.initial['main.py'] || ++this.attempts >= CONFIRM_ATTEMPTS) {
      this.confirmed = true;
      this.onReady();
      if (this.waiting.length > 0) this.post('get_files');
      return;
    }
    window.setTimeout(() => this.load(), 500);
  }

  private post(type: string, data?: unknown): void {
    this.frame.contentWindow?.postMessage(data === undefined ? { type } : { type, data }, IDE_ORIGIN);
  }
}
