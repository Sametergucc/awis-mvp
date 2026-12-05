import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/') || id.includes('/node_modules/scheduler/')) {
            return 'vendor-react';
          }
          if (
            id.includes('/node_modules/viem/') ||
            id.includes('/node_modules/abitype/') ||
            id.includes('/node_modules/@noble/') ||
            id.includes('/node_modules/@scure/') ||
            id.includes('/node_modules/ox/')
          ) {
            return 'vendor-web3';
          }
        },
      },
    },
  },
});
