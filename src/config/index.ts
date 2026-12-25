export const proxy = __CF_DOMAIN__ && __CF_DOMAIN__ !== 'DIRECT' ? [__CF_DOMAIN__] : []
export const inviteCode = __INVITE_CODE__
export const inviteWorker = __CF_INVITE__
export const clientId = 'YNxT9w7GMdWvEOKa'
export const userApi = 'https://user.mypikpak.com/v1/'

export function normalizeProxy(value: string) {
  const url = new URL(value.trim())
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      /^api\.1[3-8]pikpak\.cf$/.test(url.hostname)) {
    throw new Error('请填写自己部署的 HTTPS Worker 地址')
  }
  return url.href.replace(/\/+$/, '')
}

export function getProxies(): string[] {
  if (localStorage.getItem('isSettingProxy')) {
    try {
      return JSON.parse(localStorage.getItem('proxy') || '[]').map(normalizeProxy)
    } catch {
      localStorage.removeItem('isSettingProxy')
    }
  }
  return proxy
}

// Keep verification, sign-in and refresh on the same worker during a page visit.
const choice = Math.random()
export function proxyUrl(url: string) {
  const proxies = getProxies()
  if (proxies.length) return proxies[Math.floor(choice * proxies.length)] + '/' + url
  const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  if ((import.meta.env.DEV || localhost) && !__CF_DOMAIN__ && !localStorage.getItem('isSettingProxy')) {
    return '/api/' + url.slice('https://'.length)
  }
  return url
}
