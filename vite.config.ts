import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const basePath =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.VITE_BASE_PATH || '/tech-assess/';

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss()],
  define: {
    'process.env': '{}',
  },
  optimizeDeps: {
    include: ['monaco-editor', '@monaco-editor/react', 'zustand', 'idb'],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 2500,
  },
});
