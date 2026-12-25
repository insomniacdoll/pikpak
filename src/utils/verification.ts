import { onUnmounted, ref } from 'vue'
import { useMessage } from 'naive-ui'
import { authPost, errorMessage } from './axios'

interface Verification {
  verification_id: string
  is_user?: boolean
}

// Bind the code and both CAPTCHA actions to the same address and device.
export function useVerification(field: 'email' | 'phone_number') {
  const message = useMessage()
  const captcha = ref()
  const codeLoading = ref(false)
  const time = ref(60)
  let sentTo = ''
  let verification: Verification | undefined
  let previous = ''
  let timer: number

  async function requestCode(username: string) {
    if (codeLoading.value || time.value < 60) return
    codeLoading.value = true
    try {
      previous = await captcha.value.verify('verification', username)
      const result = await authPost<Verification>('auth/verification', {
        captcha_token: previous, [field]: username, locale: 'zh-cn', target: 'ANY'
      })
      if (!result?.verification_id) throw new Error('发送验证码失败，请重试')
      verification = result
      sentTo = username
      time.value = 59
      timer = window.setInterval(() => {
        if (--time.value <= 0) {
          clearInterval(timer)
          time.value = 60
        }
      }, 1000)
    } catch (error) {
      message.error(errorMessage(error))
    } finally {
      codeLoading.value = false
    }
  }

  async function verifyCode(username: string, code: string) {
    if (!verification || sentTo !== username) throw new Error('请先向当前账号发送验证码')
    const { verification_token } = await authPost<{ verification_token: string }>('auth/verification/verify', {
      verification_id: verification.verification_id, verification_code: code
    })
    if (!verification_token) throw new Error('验证码无效，请重试')
    const action = field === 'phone_number' && verification.is_user !== false ? 'signin' : 'signup'
    const captcha_token = await captcha.value.verify(action, username, previous)
    return { action, verification_token, captcha_token }
  }

  onUnmounted(() => clearInterval(timer))
  return { captcha, time, codeLoading, requestCode, verifyCode }
}
