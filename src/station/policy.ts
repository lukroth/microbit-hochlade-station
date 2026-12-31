/**
 * Die Freigabe als Registry-Datei: Chrome und Edge geben dieser Seite jeden
 * micro:bit ohne Auswahldialog. `WebUsbAllowDevicesForUrls`,
 * https://chromeenterprise.google/policies/#WebUsbAllowDevicesForUrls
 */
const KEYS = ['Google\\Chrome', 'Microsoft\\Edge'];
const NAME = 'WebUsbAllowDevicesForUrls';

export const policyValue = (origin: string) => [{ devices: [{ vendor_id: 0x0d28, product_id: 0x0204 }], urls: [origin] }];

const file = (value: string) =>
  ['Windows Registry Editor Version 5.00', ...KEYS.flatMap(key => ['', `[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\${key}]`, `"${NAME}"=${value}`]), ''].join('\r\n');

export const allowFile = (origin: string): string => file(`"${JSON.stringify(policyValue(origin)).replace(/["\\]/g, '\\$&')}"`);

/** Ein Minus statt eines Werts löscht den Eintrag. */
export const removeFile = (): string => file('-');
