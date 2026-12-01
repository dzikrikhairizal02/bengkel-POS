import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/bengkel-POS/' : '/',
  plugins: [react()],
  server: {
    port: 3000,
  },
});
