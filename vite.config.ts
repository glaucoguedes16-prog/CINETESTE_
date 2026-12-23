import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const token = env.TMDB_TOKEN ?? ''
  const backendUrl = env.BACKEND_PROXY_TARGET || 'http://localhost:3001'
  const isV3Key = token.length > 0 && token.length < 40
  const rawBase = env.VITE_BASE_PATH || (command === 'build' ? '/CINETESTE/' : '/')
  const base = rawBase === '/' ? '/' : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`

  const tmdbProxy: ProxyOptions = {
    target: 'https://api.themoviedb.org',
    changeOrigin: true,
    rewrite: (path) => {
      const p = path.replace(/^\/api\/tmdb/, '/3')
      return isV3Key ? `${p}${p.includes('?') ? '&' : '?'}api_key=${token}` : p
    },
    headers: token && !isV3Key ? { Authorization: `Bearer ${token}` } : {},
  }

  const imgProxy: ProxyOptions = {
    target: 'https://image.tmdb.org',
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/tmdb-img/, ''),
  }

  const apiProxy: ProxyOptions = {
    target: backendUrl,
    changeOrigin: true,
  }

  return {
    base,
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api/tmdb': tmdbProxy,
        '/tmdb-img': imgProxy,
        '/api/auth': apiProxy,
        '/api/catalog': apiProxy,
        '/api/bookings': apiProxy,
        '/api/admin': apiProxy,
        '/api/health': apiProxy,
      },
    },
    preview: {
      proxy: {
        '/api/tmdb': tmdbProxy,
        '/tmdb-img': imgProxy,
        '/api/auth': apiProxy,
        '/api/catalog': apiProxy,
        '/api/bookings': apiProxy,
        '/api/admin': apiProxy,
        '/api/health': apiProxy,
      },
    },
    build: { chunkSizeWarningLimit: 1200 },
  }
})
