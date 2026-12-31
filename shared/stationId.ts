/**
 * Der Code einer Station ist aus einem geheimen Schlüssel abgeleitet, den nur
 * der PC kennt. Wer den Code vom QR-Code hat, kann also senden, sich aber nicht
 * als Station ausgeben — ohne dass der Server etwas speichern muss.
 */
const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';
export const STATION_ID = /^[0-9a-hjkmnp-tv-z]{8}$/;
export const STATION_KEY = /^[0-9a-f]{32}$/;

export function newStationKey(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function stationIdFor(key: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
  return [...hash.slice(0, 8)].map(b => ALPHABET[b % 32]).join('');
}

/** Von Hand getippt: Gross/klein, Bindestrich und die üblichen Verwechslungen. */
export function normalizeStationId(input: string): string | null {
  const id = input.toLowerCase().replace(/[\s-]/g, '').replace(/o/g, '0').replace(/[il]/g, '1');
  return STATION_ID.test(id) ? id : null;
}

export const formatStationId = (id: string): string => `${id.slice(0, 4)}-${id.slice(4)}`.toUpperCase();
