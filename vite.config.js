import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: process.env.DESKTOP_BUILD === '1' ? './' : '/texas-county-map-studio/',
  server: { port: 3000, open: true },
  build: { outDir: 'dist', sourcemap: false },
});
