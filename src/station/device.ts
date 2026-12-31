import type { Program } from './program.ts';

export interface DeviceEvents {
  onChange: (serials: string[]) => void;
  onUnplugged: (serial: string) => void;
}

export interface Device {
  supported: boolean;
  watch(events: DeviceEvents): void;
  /** Chromes eigener Auswahldialog, für PCs ohne eingerichtete Freigabe. */
  askForAccess(): Promise<void>;
  flash(program: Program, onProgress: (fraction: number) => void): Promise<void>;
}
