import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

function workerOrigin(value = '') {
  const domain = value.trim()
  if (!domain || domain === 'DIRECT') return domain
  const url = new URL(domain.includes('://') ? domain : 'https://' + domain)
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Worker 地址必须是 HTTPS 域名，不含路径、用户名或参数')
  }
  return url.origin
}

function devProxy(host: string) {
  return {
    target: 'https://' + host,
    changeOrigin: true,
    rewrite: (path: string) => path.slice(('/api/' + host).length)
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const repo = env.REPO_NAME || 'pikpak'
  const root = env.CNAME_DOMAIN || repo.endsWith('.github.io')
  const path = (env.BASE_PATH || (root ? '/' : repo)).trim().replace(/^\/+|\/+$/g, '')
  return {
    base: mode === 'development' || !path ? '/' : '/' + path + '/',
    plugins: [vue()],
    resolve: {
      // Plyr ships its sprite next to its entry point without a package export.
      alias: { 'plyr-icons.svg': fileURLToPath(new URL('plyr.svg', import.meta.resolve('plyr'))) }
    },
    optimizeDeps: {
      // Vite's initial scan misses the lazy OSS client and the upload worker.
      include: ['ali-oss', '@noble/hashes/legacy.js', '@noble/hashes/utils.js']
    },
    define: {
      __CF_DOMAIN__: JSON.stringify(workerOrigin(env.CF_DOMAIN)),
      __INVITE_CODE__: JSON.stringify(env.INVITE_CODE || '225815'),
      __CF_INVITE__: JSON.stringify(workerOrigin(env.CF_INVITE))
    },
    server: {
      host: '127.0.0.1',
      cors: false,
      proxy: {
        '/api/user.mypikpak.com/': devProxy('user.mypikpak.com'),
        '/api/api-drive.mypikpak.com/': devProxy('api-drive.mypikpak.com')
      }
    }
  }
})
