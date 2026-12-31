import type { FailReason, StationState } from '../../shared/protocol.ts';

/**
 * Wem gehört der eingesteckte micro:bit? Der ganze Zustand der Station, ohne
 * USB und ohne Netz.
 *
 * Die Regel: Wer als Erstes lädt, dem gehört der eingesteckte micro:bit bis zum
 * Ausstecken. So landet kein fremdes Programm auf dem Gerät, das noch steckt —
 * auch nicht nach einem gescheiterten Versuch.
 */
export interface Owner {
  client: string;
  name: string;
  serial: string;
}

export class Station {
  private serials: string[] = [];
  private owner: Owner | null = null;
  private phase: 'frei' | 'laedt' | 'fertig' | 'fehler' = 'frei';

  private pulled = false;

  /** Die Seriennummern der eingesteckten micro:bits. */
  setDevices(serials: string[]): void {
    this.serials = serials;
    if (this.owner === null || serials.includes(this.owner.serial)) return;
    // Mitten im Laden ausgesteckt: Erst `finish` gibt frei, sonst begänne der
    // nächste Auftrag, während der alte noch am Scheitern ist.
    if (this.phase === 'laedt') this.pulled = true;
    else this.release();
  }

  /** Ausgesteckt — auch wenn derselbe gleich wieder eingesteckt wird. */
  unplugged(serial: string): void {
    this.setDevices(this.serials.filter(s => s !== serial));
  }

  /** Beginnt zu laden oder sagt, warum nicht. */
  start(client: string, name: string): FailReason | null {
    if (this.phase === 'laedt') return 'beschaeftigt';
    const [serial, ...others] = this.serials;
    if (serial === undefined) return 'leer';
    if (others.length > 0) return 'mehrere';
    if (this.owner !== null && this.owner.client !== client) return 'belegt';
    this.owner = { client, name, serial };
    this.phase = 'laedt';
    return null;
  }

  finish(ok: boolean): void {
    if (this.pulled) this.release();
    else this.phase = ok ? 'fertig' : 'fehler';
  }

  private release(): void {
    this.owner = null;
    this.phase = 'frei';
    this.pulled = false;
  }

  get view(): { state: Exclude<StationState, 'offline'>; name: string; owner: string | null } {
    const owner = this.owner;
    if (this.phase === 'laedt') return { state: 'laedt', name: owner!.name, owner: owner!.client };
    if (this.serials.length === 0) return { state: 'leer', name: '', owner: null };
    if (this.serials.length > 1) return { state: 'mehrere', name: '', owner: owner?.client ?? null };
    if (owner === null) return { state: 'bereit', name: '', owner: null };
    return { state: this.phase === 'fehler' ? 'fehler' : 'fertig', name: owner.name, owner: owner.client };
  }
}
