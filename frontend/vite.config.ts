import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Backend target for the dev proxy. Override via VITE_API_PROXY when the
// frontend runs inside Docker (where localhost is the container itself).
const apiProxy = process.env.VITE_API_PROXY || 'http://localhost:3000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': apiProxy, '/socket.io': { target: apiProxy, ws: true } } }
})
