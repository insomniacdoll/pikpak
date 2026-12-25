const { test, expect } = require('@playwright/test')

const worker = 'https://worker.example.test/https://'
const user = worker + 'user.mypikpak.com/v1/'
const login = { access_token: 'test-access', refresh_token: 'test-refresh', token_type: 'Bearer', sub: '123' }

async function openLogin(page, handler, path = './') {
  await page.context().route('**/*', async route => {
    const req = route.request()
    if (req.url().startsWith('http://127.0.0.1:4173/')) return route.continue()
    if (req.url().startsWith('https://example.github.io/pikpak/')) {
      const file = new URL(req.url()).pathname
      return route.fulfill({response: await page.request.get('http://127.0.0.1:4173' + file)})
    }
    const response = await handler(req)
    if (response === false) return route.abort()
    if (response) return route.fulfill(response)
    if (req.url().startsWith(worker)) {
      return route.fulfill({ json: { files: [], tasks: [], quota: { usage: 0, limit: 100 }, name: 'Test user' } })
    }
    return route.abort()
  })
  await page.goto(new URL(path, 'https://example.github.io/pikpak/').href)
}

function challengePage(req) {
  const params = new URL(req.url()).searchParams
  const callback = new URL(params.get('redirect_uri'))
  callback.searchParams.set('captcha_token', 'completed')
  callback.searchParams.set('state', params.get('state'))
  return {contentType:'text/html',body:`<a href="${callback}">Confirm</a>`}
}

async function submit(page) {
  await page.getByPlaceholder('请输入邮箱').fill('test@example.invalid')
  await page.getByPlaceholder('请输入密码').fill('test-password')
  await page.locator('.login-form button.block').click()
}

test('email sign-in waits for the official challenge and uses the returned captcha token', async ({page}) => {
  const requests = []
  await openLogin(page, req => {
    if (req.method() === 'POST') requests.push(req)
    if (req.url().startsWith(user + 'shield/captcha/init')) {
      const challenge = new URL('https://user.mypikpak.com/captcha/v2/txCaptcha.html')
      challenge.searchParams.set('redirect_uri', req.postDataJSON().redirect_uri)
      return { json: { captcha_token: 'pending', url: challenge.href } }
    }
    if (req.url().startsWith('https://user.mypikpak.com/captcha/')) {
      return challengePage(req)
    }
    if (req.url().startsWith(user + 'auth/signin')) return {json: login}
  })
  await submit(page)
  await expect.poll(() => requests.length).toBe(1)
  const init = requests[0]
  expect(init.url()).toContain(user + 'shield/captcha/init')
  expect(init.postDataJSON()).toMatchObject({action:'POST:/v1/auth/signin', meta:{email:'test@example.invalid'}})
  expect(init.postDataJSON().redirect_uri).toBe('https://example.github.io/pikpak/captcha.html')
  expect(init.postDataJSON()).not.toHaveProperty('password')
  await page.frameLocator('iframe').getByText('Confirm').click()
  await expect(page).toHaveURL(/#\/list/)
  const signin = requests[1]
  expect(signin.postDataJSON()).toMatchObject({username:'test@example.invalid',password:'test-password',captcha_token:'completed'})
  expect(signin.headers()['x-captcha-token']).toBe('completed')
  expect(signin.headers()['x-device-id']).toBe(init.postDataJSON().device_id)
  expect(await page.evaluate(() => sessionStorage.pikpakLogin)).toContain('test-access')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('test-password')
})

test('network failure, rejected credentials and malformed success release the login button', async ({page}) => {
  let attempts = 0
  await openLogin(page, req => {
    if (req.url().startsWith(user + 'shield/captcha/init')) {
      if (++attempts === 1) return false
      return {json:{captcha_token:'ready'}}
    }
    if (req.url().startsWith(user + 'auth/signin')) {
      if (attempts === 2) return {status:401,json:{error_description:'Wrong password'}}
      return {json:{}}
    }
  })
  await submit(page)
  await expect(page.getByText(/连接失败/)).toBeVisible()
  await submit(page)
  await expect(page.getByText('Wrong password')).toBeVisible()
  await submit(page)
  await expect(page.getByText(/未返回.*令牌/)).toBeVisible()
  await expect(page.locator('.login-form button.block')).toBeEnabled()
  expect(attempts).toBe(3)
  expect(await page.evaluate(() => localStorage.pikpakLogin || sessionStorage.pikpakLogin)).toBeFalsy()
})

test('parallel 401s use one refresh token grant and retry with the rotated token', async ({page}) => {
  await page.addInitScript(session => {
    localStorage.pikpakLogin = JSON.stringify(session)
    localStorage.pikpakLoginData = JSON.stringify({username:'obsolete',password:'obsolete'})
  }, login)
  const refreshes = []
  const retries = []
  await openLogin(page, req => {
    if (req.url().startsWith(user + 'auth/token')) {
      refreshes.push(req)
      return {json:{access_token:'updated',refresh_token:'rotated'}}
    }
    if (req.headers().authorization === 'Bearer test-access') return {status:401,json:{error:'unauthenticated'}}
    if (req.headers().authorization === 'Bearer updated') retries.push(req.url())
  })
  await expect(page.getByText('Test user')).toBeVisible()
  expect(refreshes).toHaveLength(1)
  expect(refreshes[0].postDataJSON()).toMatchObject({grant_type:'refresh_token',refresh_token:'test-refresh'})
  expect(refreshes[0].headers().authorization).toBeUndefined()
  expect(retries).toContain(user + 'user/me')
  expect(await page.evaluate(() => localStorage.pikpakLogin)).toContain('rotated')
  expect(await page.evaluate(() => localStorage.pikpakLoginData)).toBeUndefined()
})

test('local verification can return in a new tab and remember a session without saving a password', async ({page}) => {
  await openLogin(page, req => {
    if (req.url().startsWith(user + 'shield/captcha/init')) {
      return {json:{url:'https://user.mypikpak.com/captcha/v2/txCaptcha.html'}}
    }
    if (req.url().startsWith('https://user.mypikpak.com/captcha/')) {
      return challengePage(req)
    }
    if (req.url().startsWith(user + 'auth/signin') && req.postDataJSON().captcha_token === 'completed') return {json: login}
  }, 'http://127.0.0.1:4173/pikpak/')
  await page.getByText('记住登录').click()
  await submit(page)
  const popup = page.context().waitForEvent('page')
  await page.getByText('在新窗口验证').click()
  await (await popup).getByText('Confirm').click()
  await expect(page).toHaveURL(/#\/list/)
  expect(await page.evaluate(() => localStorage.pikpakLogin)).toContain('test-refresh')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('test-password')
})

test('SMS sign-in verifies the code and does not forward the session to an invite service', async ({page}) => {
  const actions = []
  const leaked = []
  await openLogin(page, req => {
    if (!req.url().startsWith(worker) && req.headers().authorization) leaked.push(req.url())
    if (req.url().startsWith(user + 'shield/captcha/init')) {
      actions.push(req.postDataJSON().action)
      return {json:{captcha_token:'ready'}}
    }
    if (req.url().startsWith(user + 'auth/verification/verify')) return {json:{verification_token:'verified'}}
    if (req.url().startsWith(user + 'auth/verification')) return {json:{verification_id:'code',is_user:true}}
    if (req.url().startsWith(user + 'auth/signin') && req.postDataJSON().verification_token === 'verified') return {json:login}
  }, '#/sms')
  await page.getByPlaceholder(/请输入区号/).fill('+12025550123')
  await page.getByText('发送验证码').click()
  await expect(page.getByText(/重新发送/)).toBeVisible()
  await page.getByPlaceholder('请输入验证码').fill('123456')
  await page.locator('.login-form button.block').click()
  await expect(page).toHaveURL(/#\/list/)
  expect(actions).toEqual(['POST:/v1/auth/verification', 'POST:/v1/auth/signin'])
  expect(leaked).toEqual([])
})

test('an expired refresh token clears the session without a retry loop', async ({page}) => {
  await page.addInitScript(session => { localStorage.pikpakLogin = JSON.stringify(session) }, login)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  let refreshes = 0
  await openLogin(page, req => {
    if (req.url().startsWith(user + 'auth/token')) refreshes++
    if (req.url().startsWith(worker)) return {status:401,json:{error:'unauthenticated'}}
  }, '#/trash')
  await expect(page).toHaveURL(/#\/login\?redirect=\/trash/)
  await expect(page.getByPlaceholder('请输入邮箱')).toBeVisible()
  expect(errors).toEqual([])
  expect(refreshes).toBe(1)
  expect(await page.evaluate(() => localStorage.pikpakLogin)).toBeUndefined()
})

test('a stale proxy can be reset before login and the next request uses the configured worker', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.proxy = '["https://api.14pikpak.cf"]'
    localStorage.isSettingProxy = 'true'
  })
  const calls = []
  await openLogin(page, req => {
    if (req.method() === 'POST') calls.push(req.url())
    if (req.url().startsWith(user + 'shield/captcha/init')) return {json:{url:'https://user.mypikpak.com/captcha/v2/txCaptcha.html'}}
  })
  await page.getByText('代理设置').click()
  await expect(page.locator('textarea')).toHaveValue('https://worker.example.test')
  await page.getByText('返回登录').click()
  await submit(page)
  await page.getByText('取消验证').click()
  await expect(page.locator('.login-form button.block')).toBeEnabled()
  expect(calls).toEqual([user + 'shield/captcha/init'])
})
