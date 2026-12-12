import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// BASE_PATH lets the same build serve from a sub-path (GitHub Pages, e.g. "/loadlens-3d/")
// or from the root (Cloudflare Pages, Vercel). Defaults to "/".
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Bind to IPv4 explicitly: on some Windows setups "localhost" resolves to 127.0.0.1 in the
  // browser while Node listens only on ::1, so the page never loads. Open the browser on start.
  server: { host: '127.0.0.1', port: 5173, open: true, proxy: { '/api/abap': 'http://127.0.0.1:8787' } },
  preview: { host: '127.0.0.1', port: 4173, open: true },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: false,
    // three.js + drei is one ~1 MB lazy chunk loaded only on 3D routes.
    chunkSizeWarningLimit: 1100,
  },
});
