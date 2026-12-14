import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

/**
 * Sigurnosni CSP: produkcijski HTML ostaje strog (`connect-src 'self'`).
 * Vite HMR websocket dopušta se isključivo tijekom `vite` razvojnog poslužitelja
 * (apply: 'serve'), nikad u buildanom paketu.
 */
function devCspPlugin(): Plugin {
  return {
    name: 'qpass-dev-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(
        "connect-src 'self';",
        "connect-src 'self' ws://localhost:5173 ws://127.0.0.1:5173;",
      );
    },
  };
}

export default defineConfig({
  root: 'src/renderer',
  base: './',
  plugins: [react(), devCspPlugin()],
  build: {
    outDir: '../../dist/renderer',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(here, 'src/renderer/index.html'),
        quickpick: resolve(here, 'src/renderer/quickpick.html'),
      },
    },
  },
  server: { port: 5173, strictPort: true },
});

export const preloadConfig = defineConfig({
  build: {
    outDir: '../../dist/preload',
    emptyOutDir: false,
    lib: {
      entry: resolve(here, 'src/preload/index.ts'),
      formats: ['cjs'],
      fileName: () => 'preload.cjs',
    },
    rollupOptions: {
      external: ['electron'],
    },
  },
});
