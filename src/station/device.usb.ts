import { createUSBConnection, DeviceSelectionMode } from '@microbit/microbit-connection/usb';
import type { Device, DeviceEvents } from './device.ts';

/** Alle micro:bits melden sich mit derselben Hersteller- und Produktnummer. */
const FILTER = { vendorId: 0x0d28, productId: 0x0204 };
const FLASH_TIMEOUT_MS = 90_000;

const isMicrobit = (d: USBDevice) => d.vendorId === FILTER.vendorId && d.productId === FILTER.productId;
const serialOf = (d: USBDevice) => d.serialNumber ?? '';

async function plugged(): Promise<string[]> {
  return (await navigator.usb.getDevices()).filter(isMicrobit).map(serialOf);
}

// `pauseOnHidden: false`: Die Station lädt auch, wenn ein anderes Fenster davor liegt.
const usb = createUSBConnection({ deviceSelectionMode: DeviceSelectionMode.UseAnyAllowed, pauseOnHidden: false });
let events: DeviceEvents | null = null;
const refresh = async () => events?.onChange(await plugged());

export const device: Device = {
  supported: 'usb' in navigator,

  watch(handlers) {
    events = handlers;
    navigator.usb.addEventListener('connect', () => void refresh());
    navigator.usb.addEventListener('disconnect', event => {
      if (isMicrobit(event.device)) events?.onUnplugged(serialOf(event.device));
      void refresh();
    });
    void refresh();
  },

  async askForAccess() {
    try {
      await navigator.usb.requestDevice({ filters: [FILTER] });
    } catch {
      // Dialog ohne Auswahl geschlossen.
    }
    await refresh();
  },

  async flash(program, onProgress) {
    let timer: number | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error('Zeit überschritten')), FLASH_TIMEOUT_MS);
    });
    try {
      const flashing = usb.flash(async board => program.hexFor(board), {
        partial: true,
        progress: (_stage, fraction) => onProgress(fraction ?? 0),
      });
      await Promise.race([flashing, timeout]);
    } finally {
      window.clearTimeout(timer);
      // Beim nächsten Mal steckt ein anderer micro:bit: nichts merken.
      await Promise.race([Promise.resolve(usb.clearDevice()).catch(() => {}), new Promise(resolve => setTimeout(resolve, 3000))]);
    }
  },
};
