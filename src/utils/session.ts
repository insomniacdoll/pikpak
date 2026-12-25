export interface Session {
  access_token: string
  refresh_token?: string
  token_type?: string
  sub?: string
}

const key = 'pikpakLogin'

export function getSession(): Session | null {
  for (const storage of [sessionStorage, localStorage]) {
    const raw = storage.getItem(key)
    if (!raw) continue
    try {
      const session = JSON.parse(raw)
      if (typeof session?.access_token === 'string' && session.access_token) return session
    } catch {
      // Discard corrupted sessions left by an earlier build.
    }
    storage.removeItem(key)
  }
  return null
}

export function clearSession() {
  sessionStorage.removeItem(key)
  localStorage.removeItem(key)
  localStorage.removeItem('pikpakLoginData')
  localStorage.removeItem('pikpakUser')
}

export function isRemembered() {
  return !!localStorage.getItem(key) && !sessionStorage.getItem(key)
}

export function saveSession(data: Session, remember: boolean) {
  if (typeof data?.access_token !== 'string' || !data.access_token) {
    throw new Error('PikPak 未返回有效的登录令牌，请重新登录')
  }
  const { access_token, refresh_token, token_type, sub } = data
  clearSession()
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(key, JSON.stringify({ access_token, refresh_token, token_type, sub }))
}

export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
}

export function deviceId() {
  let id = localStorage.getItem('pikpakDeviceId')
  if (!id || !/^[a-f0-9]{32}$/.test(id)) {
    id = randomId()
    localStorage.setItem('pikpakDeviceId', id)
  }
  return id
}
