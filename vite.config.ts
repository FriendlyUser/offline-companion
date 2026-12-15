import { defineConfig } from 'vite';

// Relative base so the built renderer loads from file:// inside Electron
// and from any static path in a plain browser.
export default defineConfig({
  base: './',
  build: { outDir: 'dist' },
  server: { host: '127.0.0.1', port: 5173 },
});