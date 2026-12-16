import { defineConfig } from 'vite';

// Pure client-side canvas game: no backend, no runtime dependencies, no bitmap
// assets. The whole thing is code, so the build is a couple of small ES modules.
export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // Arena preview proxies the dev server through *.e2b.app hosts.
    allowedHosts: true,
    hmr: { overlay: false },
  },
  preview: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  build: {
    target: 'es2020',
    outDir: 'dist',
    chunkSizeWarningLimit: 600,
  },
});
