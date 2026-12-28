async function preview() {
  const vite = await import('vite')
  const config = { build: { outDir: 'node_modules/.test-dist' }, logLevel: 'error' }
  await vite.build(config)
  await vite.preview({ ...config, preview: { host: '127.0.0.1', port: 4173, strictPort: true } })
}

preview()
