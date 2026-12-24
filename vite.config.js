import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    sourcemap: false,
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/highlight.js')) {
            return 'hljs';
          }
          if (id.includes('node_modules/marked') || id.includes('node_modules/dompurify')) {
            return 'markdown';
          }
        },
      },
    },
  },
});
