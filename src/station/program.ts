import { MicropythonFsHex, microbitBoardId } from '@microbit/microbit-fs';
import { getLibrary, listLibraries } from '@tigerpython/robotics-libraries';
import type { FailReason, Files } from '../../shared/protocol.ts';
import robotContext from '../../vendor/webtigerpython/robotContext.py?raw';
import { replaceTPloops } from '../../vendor/webtigerpython/TigerPythonUtils.ts';

/**
 * Aus den Dateien im Editor wird, was auf den micro:bit kommt — gleich wie in
 * WebTigerPython (`src/devices/microbit/microbit.ts`, ETH, MPL 2.0): `repeat`
 * übersetzt, vier Leerzeichen als Tab, dazu die verwendeten Roboterbibliotheken.
 */
const FS_SIZE = 20 * 1024;
const WITH_ROBOT_CONTEXT = new Set(['mbrobot', 'mbrobot_plus', 'mbrobot_plusV2', 'mbrobot_plusV3']);

export class ProgramError extends Error {
  constructor(readonly reason: Extract<FailReason, 'zu-gross' | 'kein-code'>) {
    super(reason);
  }
}

export function boardFiles(files: Files): Files {
  const main = files['main.py'] ?? '';
  if (main.trim() === '') throw new ProgramError('kein-code');
  // Leere Dateien nimmt das Dateisystem des micro:bit nicht an.
  const result: Files = Object.fromEntries(Object.entries(files).filter(([, data]) => data !== ''));
  const sources = Object.values(files).join('\n');
  for (const name of listLibraries('microbit')) {
    if (!sources.includes(name)) continue;
    const library = getLibrary('microbit', name);
    result[`${name}.py`] = WITH_ROBOT_CONTEXT.has(name) ? `${library}\n\n${robotContext}` : library;
  }
  result['main.py'] = replaceTPloops(main).replace(/ {4}/g, '\t');
  return result;
}

/** MicroPython samt Programm, bereit zum Laden. */
export function buildProgram(files: Files, micropython: { v1: string; v2: string }) {
  const fs = new MicropythonFsHex(
    [
      { hex: micropython.v1, boardId: microbitBoardId.V1 },
      { hex: micropython.v2, boardId: microbitBoardId.V2 },
    ],
    { maxFsSize: FS_SIZE },
  );
  for (const [name, data] of Object.entries(boardFiles(files))) fs.write(name, data);
  if (fs.getStorageRemaining() < 0) throw new ProgramError('zu-gross');
  return { hexFor: (board: 'V1' | 'V2') => fs.getIntelHex(microbitBoardId[board]) };
}

export type Program = ReturnType<typeof buildProgram>;
