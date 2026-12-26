import { defineConfig } from 'vite';

// During `npm run dev`, API calls are proxied to `wrangler pages dev` (port 8788)
// so the Pages Functions + local D1 database work alongside Vite hot reload.
export default defineConfig({
  server: {
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:8788' },
  },
  build: { target: 'es2020', sourcemap: true },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
} as never);
