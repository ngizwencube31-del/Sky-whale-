import { defineConfig } from 'vite';

// The game is a pure client-side canvas app. No backend, no external assets:
// every model, texture, sound and track is generated from code at runtime,
// so it also works offline from the Ventoy USB stick via the static build.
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
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // three never changes between deploys; keep it cacheable and separate
        // from game code.
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
});
