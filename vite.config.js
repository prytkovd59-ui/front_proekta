import { defineConfig } from 'vite'

// Vite отправляет запросы с префиксом /api на локальный PostgREST.
const proxy = {
  '/api': {
    target: 'http://127.0.0.1:3100',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
}

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy,
    watch: { ignored: ['**/.local/**'] },
    fs: { deny: ['.env', '.env.*', '**/.local/**', '**/*.{crt,pem}', '**/.git/**'] },
  },
  preview: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
})
