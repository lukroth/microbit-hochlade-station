import { readFileSync } from 'node:fs';
import { MicropythonFsHex } from '@microbit/microbit-fs';
import { describe, expect, it } from 'vitest';
import { boardFiles, buildProgram } from '../../src/station/program.ts';

const hex = (v: string) => readFileSync(new URL(`../../vendor/webtigerpython/microbit-micropython-${v}.hex`, import.meta.url), 'utf8');
const micropython = { v1: hex('v1'), v2: hex('v2') };

describe('Programm für den micro:bit', () => {
  it('übersetzt repeat und legt die Roboterbibliothek dazu', () => {
    const files = boardFiles({ 'main.py': 'from mbrobot import *\nrepeat 3:\n    forward()\n' });
    expect(files['main.py']).toBe('from mbrobot import *\nfor _ in range(int(3)):\n\tforward()\n');
    expect(files['mbrobot.py']).toContain('def forward');
    expect(files['mbrobot.py']).toContain('class RobotContext');
    expect(Object.keys(boardFiles({ 'main.py': 'from microbit import *' }))).toEqual(['main.py']);
  });

  it.each(['V1', 'V2'] as const)('ergibt eine Hex-Datei für %s, die das Programm enthält', board => {
    const program = buildProgram({ 'main.py': 'from mbrobot import *\nforward()\n', 'helfer.py': 'x = 1\n', 'leer.py': '' }, micropython);
    const onBoard = new MicropythonFsHex(micropython[board === 'V1' ? 'v1' : 'v2']);
    onBoard.importFilesFromIntelHex(program.hexFor(board));
    expect(onBoard.ls().sort()).toEqual(['helfer.py', 'main.py', 'mbrobot.py']);
    expect(onBoard.read('main.py')).toBe('from mbrobot import *\nforward()\n');
  });

  it('fasst jede mitgelieferte Roboterbibliothek', async () => {
    const { listLibraries } = await import('@tigerpython/robotics-libraries');
    for (const name of listLibraries('microbit')) {
      expect(() => buildProgram({ 'main.py': `import ${name}\n` }, micropython), name).not.toThrow();
    }
  }, 30_000);

  it('meldet leere und zu grosse Programme', () => {
    expect(() => buildProgram({ 'main.py': '  \n' }, micropython)).toThrow('kein-code');
    expect(() => buildProgram({ 'main.py': `x = "${'a'.repeat(30_000)}"` }, micropython)).toThrow();
  });
});
