import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// `--mode test` tauscht nur das Gerät: Statt über USB lädt die Station in eine
// Attrappe, die der E2E-Test steuert. Der ausgelieferte Build enthält sie nicht.
export default defineConfig(({ mode }) => ({
  resolve: {
    alias: { '#device': path(mode === 'test' && !process.env.VITEST ? './src/station/device.fake.ts' : './src/station/device.usb.ts') },
  },
  build: {
    target: 'es2022',
    // MicroPython für V1 und V2 ist rund 1,9 MB Text und lädt nur die Station.
    chunkSizeWarningLimit: 2500,
    rolldownOptions: { input: { index: path('./index.html'), station: path('./station.html') } },
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
}));
