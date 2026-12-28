import axios, { type InternalAxiosRequestConfig } from 'axios'
import router from '../router/index'
import { clientId, proxyUrl, userApi } from '../config'
import { clearSession, deviceId, getSession, isRemembered, saveSession, Session } from './session'

const instance = axios.create({ timeout: 30000 })

function clientHeaders() {
  return { 'X-Client-Id': clientId, 'X-Device-Id': deviceId() }
}

// The response interceptor already notifies the user for failed API requests.
// Preserve exceptions from the view's own success handler.
export function handleApiFailure(error: unknown) {
  if (!axios.isAxiosError(error)) throw error
}

export function errorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) return error instanceof Error ? error.message : '请求失败，请重试'
  if (!error.response) return '连接失败，请检查网络和代理设置'
  const data = error.response.data as { error_description?: string, error?: string }
  return data?.error_description || data?.error || '请求失败，请重试'
}

// Sign-in and refresh must never send an expired bearer token or trigger another refresh.
export async function authPost<T = Session>(path: string, params: Record<string, unknown>) {
  const headers: Record<string, string> = clientHeaders()
  if (typeof params.captcha_token === 'string' && params.captcha_token) headers['X-Captcha-Token'] = params.captcha_token
  const { data } = await axios.post<T>(proxyUrl(userApi + path), {
    client_id: clientId,
    ...params
  }, { headers, timeout: 30000 })
  return data
}

interface ApiRequest extends InternalAxiosRequestConfig {
  retried?: boolean
  account?: string
}

instance.interceptors.request.use((request: ApiRequest) => {
  const session = getSession()
  request.headers.set(clientHeaders())
  if (session) {
    request.account = session.sub
    request.headers.setAuthorization((session.token_type || 'Bearer') + ' ' + session.access_token)
  }
  if (request.url && !request.retried) request.url = proxyUrl(request.url)
  return request
})

let refreshing: Promise<void> | undefined

async function refresh(session: Session) {
  const data = await authPost('auth/token', {
    grant_type: 'refresh_token',
    refresh_token: session.refresh_token!
  })
  if (getSession()?.access_token !== session.access_token) return
  saveSession({
    ...session, access_token: data?.access_token,
    refresh_token: data?.refresh_token || session.refresh_token,
    token_type: data?.token_type || session.token_type
  }, isRemembered())
}

function expireSession() {
  clearSession()
  const route = router.currentRoute.value
  if (route.name !== 'login') {
    window.$message?.error('登录已过期，请重新登录')
    router.replace({ name: 'login', query: { redirect: route.fullPath } })
  }
}

instance.interceptors.response.use(response => response, async error => {
  const config: ApiRequest = error.config
  const session = getSession()
  const authorization = config?.headers?.get('Authorization')
  if (error.response?.status !== 401 || !session || !authorization) {
    if (error.response?.status !== 401) window.$message?.error(errorMessage(error))
    throw error
  }

  if (session.sub !== config.account) throw error
  const current = authorization === (session.token_type || 'Bearer') + ' ' + session.access_token
  if (config.retried || !session.refresh_token) {
    if (current) expireSession()
    throw error
  }
  // Other requests may have completed the same refresh before this 401 arrived.
  if (current) {
    if (!refreshing) {
      refreshing = refresh(session).catch(err => {
        if (getSession()?.access_token === session.access_token) {
          if (axios.isAxiosError(err) && (!err.response || err.response.status >= 500)) {
            window.$message?.error(errorMessage(err))
          } else {
            expireSession()
          }
        }
        throw error
      }).finally(() => { refreshing = undefined })
    }
    await refreshing
  }
  const updated = getSession()
  if (!updated || updated.sub !== config.account) throw error
  config.retried = true
  return instance(config)
})

export const notionHttp = axios.create({ timeout: 30000 })
notionHttp.interceptors.request.use(request => {
  if (request.url) request.url = proxyUrl(request.url)
  return request
})

export default instance
