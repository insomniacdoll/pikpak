const vite = require('vite')

async function preview() {
  const config = { build: { outDir: 'node_modules/.test-dist' }, logLevel: 'error' }
  await vite.build(config)
  const resolved = await vite.resolveConfig(config, 'serve', 'production')
  await vite.preview(resolved, { host: '127.0.0.1', port: 4173 })
}

preview()
