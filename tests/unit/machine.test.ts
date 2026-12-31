import { beforeEach, describe, expect, it } from 'vitest';
import { Station } from '../../src/station/machine.ts';

let s: Station;
beforeEach(() => (s = new Station()));

describe('Station', () => {
  it('lädt nur mit genau einem micro:bit', () => {
    expect(s.start('mia', 'Mia')).toBe('leer');
    s.setDevices(['a', 'b']);
    expect(s.start('mia', 'Mia')).toBe('mehrere');
    s.setDevices(['a']);
    expect(s.start('mia', 'Mia')).toBeNull();
    expect(s.view).toEqual({ state: 'laedt', name: 'Mia', owner: 'mia' });
    expect(s.start('noah', 'Noah')).toBe('beschaeftigt');
  });

  it('gibt den geladenen micro:bit erst nach dem Ausstecken frei', () => {
    s.setDevices(['a']);
    s.start('mia', 'Mia');
    s.finish(true);
    expect(s.view.state).toBe('fertig');
    expect(s.start('noah', 'Noah')).toBe('belegt');
    expect(s.start('mia', 'Mia')).toBeNull();
    s.finish(true);
    s.unplugged('a');
    expect(s.view.state).toBe('leer');
    s.setDevices(['a']);
    expect(s.start('noah', 'Noah')).toBeNull();
  });

  it('schützt den micro:bit auch nach einem gescheiterten Versuch', () => {
    s.setDevices(['a']);
    s.start('mia', 'Mia');
    s.finish(false);
    expect(s.view.state).toBe('fehler');
    expect(s.start('noah', 'Noah')).toBe('belegt');
  });

  it('gibt bei einem Ausstecken mitten im Laden erst nach dessen Ende frei', () => {
    s.setDevices(['a']);
    s.start('mia', 'Mia');
    s.unplugged('a');
    s.setDevices(['b']);
    expect(s.start('noah', 'Noah')).toBe('beschaeftigt');
    s.finish(false);
    expect(s.view.state).toBe('bereit');
    expect(s.start('noah', 'Noah')).toBeNull();
    s.finish(true);
    expect(s.view).toEqual({ state: 'fertig', name: 'Noah', owner: 'noah' });
  });
});
