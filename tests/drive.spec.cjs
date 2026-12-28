const { test, expect } = require('@playwright/test')

const drive = 'https://worker.example.test/https://api-drive.mypikpak.com/drive/v1/'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.pikpakLogin = JSON.stringify({ access_token: 'mock' })
  })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1') return route.continue()
    if (url.hostname !== 'worker.example.test') return route.abort()
    return route.fulfill({ json: { files: [], tasks: [], name: 'Test user' } })
  })
})

test('file, task and trash filters are sent as a single JSON query parameter', async ({ page }) => {
  async function filters(endpoint) {
    const request = await page.waitForRequest(req => req.url().startsWith(drive + endpoint + '?'))
    const params = new URL(request.url()).searchParams
    expect(params.getAll('filters')).toHaveLength(1)
    return JSON.parse(params.get('filters'))
  }

  const files = filters('files')
  const tasks = filters('tasks')
  await page.goto('./#/video')
  expect(await files).toEqual({
    phase: { eq: 'PHASE_TYPE_COMPLETE' }, trashed: { eq: false }, mime_type: { prefix: 'video/' }
  })
  expect(await tasks).toEqual({ phase: { eq: 'PHASE_TYPE_RUNNING' } })

  const trash = filters('files')
  await page.goto('./#/trash')
  expect(await trash).toEqual({ phase: { eq: 'PHASE_TYPE_COMPLETE' }, trashed: { eq: true } })
})

test('upload sends the expected GCID for a file with a partial last block', async ({ page }) => {
  await page.goto('./#/t/folder')
  const upload = page.waitForRequest(req => req.method() === 'POST' && req.url() === drive + 'files')
  const buffer = Buffer.alloc(256 * 1024 + 1, 0x31)
  await page.locator('input[type=file]').setInputFiles({ name: 'test.bin', mimeType: 'application/octet-stream', buffer })
  expect((await upload).postDataJSON()).toMatchObject({
    parent_id: 'folder', name: 'test.bin', size: buffer.length, hash: '19573B63D99114D01875692B0214C04C9AC1ABB4'
  })
})

test('resumable uploads send the selected file to OSS', async ({ page }) => {
  const endpoint = 'https://oss.example.test'
  await page.route(drive + 'files', route => route.fulfill({ json: {
    upload_type: 'UPLOAD_TYPE_RESUMABLE',
    resumable: { params: {
      access_key_id: 'mock-key', access_key_secret: 'mock-secret', security_token: 'mock-token',
      bucket: 'mock-bucket', endpoint, key: 'upload.txt'
    } }
  } }))
  await page.route(endpoint + '/**', route => route.fulfill({ status: 200, headers: { etag: 'test' } }))
  await page.goto('./#/t')
  const put = page.waitForRequest(req => req.method() === 'PUT' && req.url() === endpoint + '/upload.txt')
  await page.locator('input[type=file]').setInputFiles({
    name: 'upload.txt', mimeType: 'text/plain', buffer: Buffer.from('sample')
  })
  expect((await put).postData()).toBe('sample')
})

test('media preview keeps the available video resolutions', async ({ page }) => {
  const file = { id: 'clip', kind: 'drive#file', name: 'clip.webm', mime_type: 'video/webm' }
  await page.route(drive + 'files?*', route => route.fulfill({ json: { files: [file] } }))
  await page.goto('./#/list')
  const medias = await page.evaluate(() => ['1080P', '720P'].map(resolution_name => ({
    resolution_name, link: { url: URL.createObjectURL(new MediaSource()) }
  })))
  await page.route(drive + 'files/clip?*', route => route.fulfill({
    json: { ...file, medias, web_content_link: medias[0].link.url }
  }))
  await page.getByRole('button', { name: file.name }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('video')).toBeVisible()
  for (const resolution of [1080, 720]) {
    await expect(dialog.locator(`[data-plyr="quality"][value="${resolution}"]`)).toHaveCount(1)
  }
  const icon = dialog.locator('[data-plyr="settings"] use').first()
  await expect.poll(() => icon.evaluate(el => el.getBBox().width)).toBeGreaterThan(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})
