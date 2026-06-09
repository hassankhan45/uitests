import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 5173 clashes locally — run dev and preview on 3000 instead.
  // (Vite auto-bumps to 3001+ if 3000 is also taken.)
  server: { port: 3000 },
  preview: { port: 3000 },
});
