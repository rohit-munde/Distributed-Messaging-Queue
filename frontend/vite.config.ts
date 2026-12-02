import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const targets = { order: env.ORDER_PROXY_TARGET || 'http://127.0.0.1:8081', broker: env.BROKER_PROXY_TARGET || 'http://127.0.0.1:8080', inventory: env.INVENTORY_PROXY_TARGET || 'http://127.0.0.1:8082' }
  const proxy = Object.fromEntries(Object.entries(targets).map(([service, target]) => [
    `/backend/${service}`, { target, changeOrigin: true, rewrite: (path: string) => path.slice(`/backend/${service}`.length) },
  ]))
  return { plugins: [react(), tailwind()], server: { port: 4200, strictPort: true, proxy }, preview: { port: 4200, strictPort: true, proxy } }
})
