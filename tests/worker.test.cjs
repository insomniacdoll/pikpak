const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

const origin = 'https://example.github.io'
const worker = 'https://example.workers.dev/'
const signin = 'https://user.mypikpak.com/v1/auth/signin'

function dispatch(request, fetch, allowedOrigin = origin) {
  let listener, response
  vm.runInNewContext(fs.readFileSync('cf-worker/index.js', 'utf8'), {
    URL, Headers, Response, fetch, ALLOWED_ORIGIN: allowedOrigin,
    addEventListener: (_, handler) => { listener = handler }
  })
  listener({ request, passThroughOnException() {}, respondWith(value) { response = value } })
  return response
}

test('preflight permits the Pages site to send login headers without calling PikPak', async () => {
  const res = await dispatch(new Request(worker + signin, {
    method: 'OPTIONS',
    headers: {
      Origin: origin, 'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-client-id,x-device-id,x-captcha-token'
    }
  }))
  assert.equal(res.status, 204)
  assert.equal(res.headers.get('access-control-allow-origin'), origin)
  for (const header of ['content-type', 'x-client-id', 'x-device-id', 'x-captcha-token']) {
    assert.ok(res.headers.get('access-control-allow-headers').toLowerCase().includes(header))
  }
})

test('preserves encoded queries, auth headers, body, status and the Pages CORS origin', async () => {
  const target = 'https://api-drive.mypikpak.com/drive/v1/files?name=A%26B%2BC'
  let upstream
  const res = await dispatch(new Request(worker + target, {
    method: 'POST', body: '{"name":"A&B+C"}',
    headers: { Origin: origin, Authorization: 'Bearer test', Cookie: 'omit=me', 'Content-Type': 'application/json' }
  }), async (url, init) => {
    upstream = new Request(url, { ...init, duplex: 'half' })
    return Response.json({ error: 'expired' }, {
      status: 401, headers: { 'Access-Control-Allow-Origin': 'https://mypikpak.com', 'Set-Cookie': 'omit=me' }
    })
  })
  assert.equal(upstream.url, target)
  assert.equal(upstream.headers.get('authorization'), 'Bearer test')
  assert.equal(upstream.headers.has('cookie'), false)
  assert.deepEqual(await upstream.json(), {name:'A&B+C'})
  assert.equal(res.status, 401)
  assert.equal(res.headers.get('access-control-allow-origin'), origin)
  assert.equal(res.headers.has('set-cookie'), false)
  assert.equal((await res.json()).error, 'expired')
})

test('rejects unauthorized origins and non-PikPak hosts before forwarding', async () => {
  let calls = 0
  for (const [url, source] of [[signin, 'https://other.example'], ['https://user.mypikpak.com.evil.example/', origin]]) {
    const res = await dispatch(new Request(worker + url, {headers: {Origin:source}}), () => calls++)
    assert.equal(res.status, 403)
  }
  assert.equal(calls, 0)
})

test('upstream network failures are HTTP errors, not a successful sign-in response', async () => {
  const res = await dispatch(new Request(worker + signin, {headers:{Origin:origin}}), () => { throw Error('offline') })
  assert.equal(res.status, 502)
  assert.equal(res.headers.get('access-control-allow-origin'), origin)
})
