import { describe, expect, it } from 'vitest';
import { parseJob } from '../../shared/protocol.ts';
import { formatStationId, newStationKey, normalizeStationId, STATION_ID, STATION_KEY, stationIdFor } from '../../shared/stationId.ts';
import { readFiles } from '../../src/client/ide.ts';
import { allowCommands, allowFile, policyValue, removeCommands, removeFile } from '../../src/station/policy.ts';

describe('Code der Station', () => {
  it('folgt aus dem Schlüssel und übersteht das Abtippen', async () => {
    for (let i = 0; i < 200; i++) {
      const key = newStationKey();
      expect(key).toMatch(STATION_KEY);
      const id = await stationIdFor(key);
      expect(id).toMatch(STATION_ID);
      expect(normalizeStationId(` ${formatStationId(id)} `)).toBe(id);
    }
    expect(normalizeStationId('OIL0-abcd')).toBe('0110abcd');
    expect(normalizeStationId('zu kurz')).toBeNull();
  });
});

describe('Auftrag', () => {
  const job = { t: 'job', job: 'a-1', name: ' Mia  M ', files: { 'main.py': 'x' } };
  it('wird geprüft', () => {
    expect(parseJob(job)?.name).toBe('Mia M');
    for (const bad of [null, [], { ...job, name: ' ' }, { ...job, files: {} }, { ...job, files: { 'a/b.py': '' } }, { ...job, files: { 'main.py': 1 } }, { ...job, job: '<x>' }]) {
      expect(parseJob(bad)).toBeNull();
    }
  });
});

describe('Dateien aus WebTigerPython', () => {
  it('kommen als Map oder als Liste, ohne Binärdateien', () => {
    expect(readFiles({ 'main.py': { data: 'x' }, 'b.png': { data: new ArrayBuffer(1) } })).toEqual({ 'main.py': 'x' });
    expect(readFiles([{ name: 'main.py', data: 'x' }])).toEqual({ 'main.py': 'x' });
    expect(readFiles({})).toBeNull();
    expect(readFiles(undefined)).toBeNull();
  });
});

describe('Freigabe für Chrome und Edge', () => {
  it('trägt gültiges JSON in die Registry ein und nimmt es wieder heraus', () => {
    const text = allowFile('https://station.example');
    const values = [...text.matchAll(/^"WebUsbAllowDevicesForUrls"="(.*)"\r$/gm)].map(m => JSON.parse(m[1]!.replace(/\\(.)/g, '$1')));
    expect(values).toEqual([policyValue('https://station.example'), policyValue('https://station.example')]);
    expect(policyValue('x')[0]!.devices).toEqual([{ vendor_id: 3368, product_id: 516 }]);
    const typed = allowCommands('https://station.example').split('\r\n');
    expect(typed.map(c => c.match(/^reg add "(.*?)"/)![1])).toEqual(['HKLM\\SOFTWARE\\Policies\\Google\\Chrome', 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge']);
    for (const c of typed) expect(JSON.parse(c.match(/\/d "(.*)" \/f$/)![1]!.replace(/\\"/g, '"'))).toEqual(policyValue('https://station.example'));
    expect(removeCommands().split('\r\n')).toHaveLength(2);
    expect(removeFile()).toContain('"WebUsbAllowDevicesForUrls"=-');
  });
});
