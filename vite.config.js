import {defineConfig} from 'vite';

export default defineConfig({
  base: './',
  define: {'import.meta.env.VITE_PACKAGED_SCHOOL': JSON.stringify('1')},
  worker: {format: 'es'},
  build: {
    outDir: 'docs',
    emptyOutDir: false,
    copyPublicDir: false,
    rollupOptions: {
      input: {explore: 'index.html', legacy: 'legacy.html', fireEscape: 'fire-escape.html'},
    },
  },
});
