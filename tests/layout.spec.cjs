const { test, expect } = require('@playwright/test')

const files = [
  { id: 'f1', kind: 'drive#folder', name: '文件夹'.repeat(30) },
  { id: 'f2', kind: 'drive#file', mime_type: 'image/png', name: '照片'.repeat(25) + '.png', size: 1000000 }
].map(file => ({ ...file, modified_time: '2026-01-01T01:37:00Z' }))

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.pikpakLogin = JSON.stringify({ access_token: 'mock' })
  })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1') return route.continue()
    if (url.hostname !== 'worker.example.test') return route.abort()
    const data = {
      name: '示例用户', files, tasks: [], quota: { usage: 0, limit: 100 },
      share_status: url.searchParams.get('share_id') === 'locked' ? 'PASS_CODE_EMPTY' : 'OK',
      expiration_left: '-1', restore_count_left: '-1',
      code: '123456', data: [], results: [{
        id: '1', properties: {
          名称: { type: 'title', title: [{ plain_text: files[1].name }] },
          链接: { type: 'rich_text', rich_text: [{ plain_text: 'PikPak://example' }] }
        }
      }]
    }
    if (url.pathname.endsWith('/files/f2')) return route.fulfill({ json: { web_content_link: 'https://example.test/file' } })
    return route.fulfill({ json: data })
  })
})

async function expectFit(page) {
  const overflow = await page.locator('html, main, .table-scroll, .n-modal, .n-card__content').evaluateAll(nodes =>
    nodes.filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className || node.tagName)
  )
  expect(overflow).toEqual([])
}

// Measure interactive areas, including the vertical gap when a group wraps.
async function expectGaps(group, minimum = 6) {
  await expect(group.first()).toBeVisible()
  const gaps = await group.evaluateAll(groups => groups.flatMap(container => {
    const rects = [...container.children].filter(el => el.getClientRects().length).map(el => el.getBoundingClientRect())
    return rects.slice(1).map((rect, i) => Math.max(rect.left - rects[i].right, rect.top - rects[i].bottom))
  }))
  expect(gaps.length).toBeGreaterThan(0)
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(minimum - 0.5)
}

test('form fields and associated buttons remain separate on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/login')
  await expectGaps(page.locator('.auth-extras'))
  await expectFit(page)
  await page.getByRole('link', { name: '手机登录' }).click()
  for (const [path, content] of [['sms', '手机登录'], ['register', '邮箱注册'], ['s/locked', '请输入提取码'], ['invited', '邀请链接']]) {
    if (path !== 'sms') await page.goto('./#/' + path)
    await expect(page.getByText(content, { exact: true }).first()).toBeVisible()
    await expectGaps(page.locator('.field-action'), 8)
    await expectFit(page)
  }
  await page.goto('./#/setting')
  await expect(page.getByRole('button', { name: '恢复默认' })).toBeVisible()
  await expectGaps(page.locator('.settings .control-row').first(), 10)
  await expectFit(page)
})

test('file actions, selection and navigation stay usable after resizing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('./#/list')
  await expect(page.getByText('修改时间')).toBeVisible()
  await expectGaps(page.locator('.row-actions').last())
  await page.locator('td .n-checkbox').first().click()
  for (const width of [1024, 801, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 640 })
    await expect(page.getByText('修改时间')).toHaveCount(width > 640 ? 1 : 0)
    await expectGaps(page.locator('.selection-bar'))
    await expectGaps(page.locator('.page-actions'))
    await expectFit(page)
  }
  const open = page.getByRole('button', { name: '打开导航' })
  await open.press('Enter')
  await expect(page.getByRole('navigation')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  const add = page.locator('.page-actions').getByRole('button', { name: '添加', exact: true })
  await add.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('button', { name: '关闭', exact: true }).first()).toBeFocused()
  await expectFit(page)
  await page.keyboard.press('Escape')
  await expect(add).toBeFocused()
  await page.locator('.more-actions').last().click()
  await page.getByText('复制下载链接').click()
  await expect(page.getByRole('dialog')).toHaveCSS('transform', 'none')
  await expectGaps(page.locator('.field-action'), 8)
  await expectFit(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByText('修改时间')).toBeVisible()
  await expect(page.getByText('已选 1 项')).toBeVisible()
})

test('mobile tables keep file names and actions within reach', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/share')
  await expect(page.getByRole('button', { name: '保存' })).toBeInViewport()
  await page.locator('.resource-details summary').click()
  await expect(page.getByText('PikPak://example')).toBeVisible()
  await expectFit(page)
  await page.goto('./#/trash')
  await expectGaps(page.locator('.row-actions'))
  await expectFit(page)
  await page.goto('./#/s/demo')
  await expect(page.getByText('转存全部')).toBeInViewport()
  await expect(page.locator('.file-title').first()).toBeInViewport()
  await expectFit(page)
})

test('short screens keep the file menu and its last action on screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 })
  await page.goto('./#/list')
  await page.locator('.more-actions').first().click()
  const menu = page.locator('.n-dropdown-menu')
  await expect(menu).toHaveCSS('transform', 'none')
  await expect(menu).toBeInViewport({ ratio: 1 })
  await menu.evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect(menu.getByText('直接分享')).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await page.getByRole('button', { name: '添加自定义菜单' }).click()
  await expect(page.getByRole('dialog')).toHaveCSS('transform', 'none')
  await expectGaps(page.locator('.n-modal .control-row').last(), 8)
  await expectFit(page)
})
