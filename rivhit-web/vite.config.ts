import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The browser only ever talks to the Vite dev server (same origin).
// Vite forwards /api to the ASP.NET Core API, so the Identity and antiforgery
// cookies stay first-party and no CORS configuration is needed.
const apiTarget = process.env.RIVHIT_API_URL ?? 'https://localhost:7131';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        secure: false, // the local ASP.NET Core development certificate is self-signed
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
