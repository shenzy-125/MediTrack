import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://[::1]:3002',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (error) => {
            console.error(`MediTrack API proxy failed: ${error.code || error.message}`)
          })
        },
      },
    },
  },
})
