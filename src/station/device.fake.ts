import type { Device, DeviceEvents } from './device.ts';

/** Attrappe für den E2E-Test (`vite build --mode test`), nie im echten Build. */
let events: DeviceEvents | null = null;
let serials: string[] = [];
const loaded: { serial: string; bytes: number }[] = [];
const fake = {
  loaded,
  fail: false,
  delay: 300,
  plug(serial: string) {
    serials = [...serials, serial];
    events?.onChange(serials);
  },
  unplug(serial: string) {
    serials = serials.filter(s => s !== serial);
    events?.onUnplugged(serial);
    events?.onChange(serials);
  },
};
(window as unknown as { fake: typeof fake }).fake = fake;

export const device: Device = {
  supported: true,
  watch: handlers => void (events = handlers),
  askForAccess: async () => {},
  async flash(program, onProgress) {
    const serial = serials[0]!;
    const hex = program.hexFor('V2');
    onProgress(0.5);
    await new Promise(resolve => setTimeout(resolve, fake.delay));
    if (fake.fail || !serials.includes(serial)) throw new Error('Attrappe: gescheitert');
    loaded.push({ serial, bytes: hex.length });
  },
};
