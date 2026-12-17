/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { seo } from './scripts/seo.ts';

// GitHub Pages serves the site at the root of its own domain, https://dinoverse.adrianeyre.co.uk
// (public/CNAME, PRD §12.3, ADR 0006).
export const BASE_PATH = '/';

/** The local port for `npm run dev`, `npm run preview` and the end-to-end tests. */
export const PORT = 3225;

/** The version in package.json, shown in the footer, which opens the changelog. */
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

export default defineConfig({
  base: BASE_PATH,
  plugins: [react(), seo()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  // The read-aloud voice worker (ADR 0007) is a module, so it can split out ONNX Runtime and
  // eSpeak NG. Pre-bundling would move ONNX Runtime's WebAssembly away from where the worker asks.
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web', 'phonemizer'] },
  server: { port: PORT, strictPort: true },
  preview: { port: PORT, strictPort: true },
  build: {
    outDir: 'dist',
    sourcemap: false,
    // three.js is reached only through the lazy import('./Scene') in the viewer, so it lands in
    // its own chunk and never loads on the home page (PRD §10.4).
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
