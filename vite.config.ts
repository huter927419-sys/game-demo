import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createApiMiddleware } from './server/api/router.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of Object.keys(env)) {
    if (!(key in process.env)) {
      process.env[key] = env[key]
    }
  }

  return {
    plugins: [
      react(),
      {
        name: 'immortal-arms-api',
        configureServer(server) {
          server.middlewares.use(createApiMiddleware())
        },
        configurePreviewServer(server) {
          server.middlewares.use(createApiMiddleware())
        },
      },
    ],
  }
})
