import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
<<<<<<< HEAD

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
=======
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
>>>>>>> a2f36f43b88ae8c26c8ff6d6222277cc5353714d
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
<<<<<<< HEAD
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
=======
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
      },
    },
  },
>>>>>>> a2f36f43b88ae8c26c8ff6d6222277cc5353714d
});
