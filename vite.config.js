import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Dev-only Device Preview Studio (http://localhost:5173/__preview)
 * ทำงานเฉพาะตอนรัน vite dev (apply: 'serve') และไม่ถูกรวมเข้าไปในไฟล์ Production build
 */
function devicePreviewPlugin() {
  return {
    name: 'puatc-device-preview',
    apply: 'serve',
    configureServer(server) {
      const previewPath = path.resolve('scripts/device-preview.html');
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        if (pathname === '/__preview' || pathname === '/__preview/') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(fs.readFileSync(previewPath, 'utf-8'));
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devicePreviewPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'query-vendor': ['@tanstack/react-query'],
          'icons-vendor': ['lucide-react'],
        },
      },
    },
  },
});
