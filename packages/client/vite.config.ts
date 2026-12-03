import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server proxies /ws to the game server (packages/server, port 8080).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/ws': { target: 'ws://localhost:8080', ws: true }, '/api': 'http://localhost:8080' } },
});
