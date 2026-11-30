import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5215, strictPort: true, open: false },
  preview: { port: 5216, strictPort: true },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
  worker: { format: 'es' },
});
