import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the same build works on GitHub Pages project sites and any static host
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'docs', sourcemap: false },
});
