<template>
  <n-modal :show="!!url" :mask-closable="false" @esc="cancel">
    <n-card title="请完成 PikPak 安全验证" style="width: min(440px, 96vw)" closable @close="cancel">
      <iframe v-if="url && !local" :src="url" title="PikPak 安全验证" referrerpolicy="no-referrer"
        style="border: 0; width: 100%; height: min(500px, 70vh)"></iframe>
      <p><a :href="url" target="_blank" rel="noopener noreferrer" style="color: #306eff">在新窗口验证</a></p>
      <n-button block @click="cancel">取消验证</n-button>
    </n-card>
  </n-modal>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { NButton, NCard, NModal } from 'naive-ui'
import { authPost } from '../utils/axios'
import { deviceId, randomId } from '../utils/session'

const url = ref('')
const callback = new URL('captcha.html', location.href)
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
let finish: ((token?: string) => void) | undefined
let disposed = false

async function verify(action: string, username: string, previous = ''): Promise<string> {
  const data = await authPost<{ url?: string, captcha_token?: string, expires_in?: number }>('shield/captcha/init', {
    action: 'POST:/v1/auth/' + action,
    captcha_token: previous,
    device_id: deviceId(),
    meta: username.includes('@') ? { email: username } : { phone_number: username },
    redirect_uri: callback.href
  })
  if (disposed) throw new Error('验证已取消')
  if (!data?.url) {
    if (!data?.captcha_token) throw new Error('无法获取验证码，请重试')
    return data.captcha_token
  }

  const challenge = new URL(data.url)
  if (challenge.origin !== 'https://user.mypikpak.com') throw new Error('无法识别 PikPak 验证地址')
  const state = randomId()
  challenge.searchParams.set('redirect_uri', callback.href)
  challenge.searchParams.set('state', state)
  const channel = new BroadcastChannel('pikpak-captcha-' + state)
  url.value = challenge.href
  return new Promise((resolve, reject) => {
    channel.onmessage = event => finish?.(event.data)
    const timer = window.setTimeout(cancel, (data.expires_in || 600) * 1000)
    finish = token => {
      channel.close()
      clearTimeout(timer)
      url.value = ''
      finish = undefined
      if (token) resolve(token)
      else reject(new Error('验证已取消或过期，请重试'))
    }
  })
}

function cancel() {
  finish?.()
}

onUnmounted(() => {
  disposed = true
  cancel()
})
defineExpose({ verify })
</script>
