// Cloudflare Workers (Service Worker syntax). ALLOWED_ORIGIN is the Pages origin, without a path.
addEventListener('fetch', event => event.respondWith(handleRequest(event.request)))

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
const headers = ['Accept', 'Authorization', 'Content-Type', 'X-Client-Id', 'X-Device-Id', 'X-Captcha-Token']
const origins = ['https://user.mypikpak.com', 'https://api-drive.mypikpak.com']
const notionQuery = 'https://api.notion.com/v1/databases/f90e8e28b55e423185f44c89c53c573c/query'

async function handleRequest(request) {
  const origin = request.headers.get('Origin')
  if (typeof ALLOWED_ORIGIN !== 'undefined' && ALLOWED_ORIGIN && origin !== ALLOWED_ORIGIN) {
    return new Response('Forbidden', { status: 403 })
  }

  const cors = new Headers({
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': methods.join(', '),
    'Access-Control-Allow-Headers': headers.join(', '),
    'Vary': 'Origin',
    'Cache-Control': 'no-store'
  })
  const error = (status, message) => Response.json({ error_description: message }, { status, headers: cors })

  let target
  try {
    // Keep encoded query values intact, even if the edge normalized https:// to https:/.
    const { pathname, search } = new URL(request.url)
    target = new URL(pathname.slice(1).replace(/^https:\/+/, 'https://') + search)
  } catch {
    return error(400, '无效的代理地址')
  }
  const isNotion = target.href === notionQuery
  if ((!origins.includes(target.origin) && !isNotion) || target.username || target.password) {
    return error(403, '不支持该代理目标')
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (!methods.includes(request.method) || (isNotion && request.method !== 'POST')) {
    return error(405, '不支持该请求方法')
  }

  const upstream = new Headers()
  for (const key of headers) {
    if (request.headers.has(key)) upstream.set(key, request.headers.get(key))
  }
  if (isNotion) {
    if (typeof NOTION_TOKEN === 'undefined' || !NOTION_TOKEN) return error(503, '未配置资源库')
    upstream.set('Authorization', 'Bearer ' + NOTION_TOKEN)
    upstream.set('Notion-Version', '2021-08-16')
  }

  try {
    const response = await fetch(target.href, {
      method: request.method, headers: upstream, body: request.body, redirect: 'manual'
    })
    if (response.status >= 300 && response.status < 400) return error(502, '上游返回了重定向')
    const contentType = response.headers.get('Content-Type')
    if (contentType) cors.set('Content-Type', contentType)
    return new Response(response.body, { status: response.status, headers: cors })
  } catch {
    return error(502, '无法连接上游服务')
  }
}
